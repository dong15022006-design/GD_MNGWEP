
import http from 'node:http'
import fs from 'node:fs'
import { randomBytes, timingSafeEqual, scryptSync } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'
import seed from './seed.mjs'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))

// ===============================
// 1. SERVER CONFIGURATION
// ===============================

const cloud = Boolean(process.env.RENDER_EXTERNAL_URL)

const host = cloud ? '0.0.0.0' : '127.0.0.1'
const port = Number(process.env.PORT) || 4178

const origin = cloud
  ? new URL(process.env.RENDER_EXTERNAL_URL).origin
  : 'http://127.0.0.1:4178'

// ===============================
// 2. SUPABASE POSTGRESQL
// ===============================

if (!process.env.DATABASE_URL) {
  throw new Error('Missing DATABASE_URL environment variable')
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
})

// Khởi tạo database và nạp seed nếu bảng chưa có dữ liệu
async function initializeDatabase() {
  // Đọc dữ liệu cũ nếu có
  const localFile = '.private/data.json'

  const initialData = fs.existsSync(localFile)
    ? JSON.parse(fs.readFileSync(localFile, 'utf8'))
    : seed

  // Khởi tạo dữ liệu trên Supabase nếu chưa có
  await pool.query(`
    INSERT INTO public.folio_data (id, data, updated_at)
    VALUES (1, $1::jsonb, NOW())
    ON CONFLICT (id) DO NOTHING
  `, [JSON.stringify(initialData)])

  const result = await pool.query(
    'SELECT data FROM public.folio_data WHERE id = 1'
  )

  if (!result.rows.length) {
    throw new Error('Cannot initialize FOLIO database')
  }

  console.log('Supabase PostgreSQL connected')
  return result.rows[0].data
}

// ===============================
// 3. ADMIN PASSWORD
// ===============================

fs.mkdirSync('.private', {
  recursive: true,
  mode: 0o700
})

const secret = '.private/admin.txt'

if (!cloud && !fs.existsSync(secret)) {
  fs.writeFileSync(
    secret,
    randomBytes(18).toString('base64url'),
    { mode: 0o600 }
  )
}

const password = cloud
  ? (process.env.ADMIN_PASSWORD || '').trim()
  : fs.readFileSync(secret, 'utf8').trim()

if (password.length < 12) {
  throw new Error('ADMIN_PASSWORD must contain at least 12 characters')
}

const salt = randomBytes(16)
const hash = p => scryptSync(p, salt, 32)
const expected = hash(password)

// ===============================
// 4. SESSION MANAGEMENT
// ===============================

const sessions = new Map()

setInterval(() => {
  for (const [id, session] of sessions) {
    if (session.until < Date.now()) {
      sessions.delete(id)
    }
  }
}, 60000).unref()

let attempts = []

// ===============================
// 5. DATA VALIDATION
// ===============================

function valid(row, n) {
  if (
    !Array.isArray(row) ||
    row.length !== n ||
    !row.every((x, i) =>
      typeof x === 'string' &&
      x.length <= 5000 &&
      (i === 3 || x.trim())
    )
  ) {
    return false
  }

  return !row[3] ||
    (
      /^https?:\/\//i.test(row[3]) &&
      URL.canParse(row[3]) &&
      ['http:', 'https:'].includes(new URL(row[3]).protocol)
    )
}

// ===============================
// 6. STATIC FILES
// ===============================

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']]
])

// ===============================
// 7. HTTP SERVER
// ===============================

let data

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Frame-Options', 'DENY')

  const send = (status, value = {}) => {
    return res.writeHead(status, {
      'Content-Type': 'application/json'
    }).end(JSON.stringify(value))
  }

  try {
    const path = new URL(req.url, origin).pathname

    // Health check
    if (path === '/health' && req.method === 'GET') {
      return send(200, { status: 'ok' })
    }

    // Check host
    if (req.headers.host !== new URL(origin).host) {
      return send(403)
    }

    // Static files
    if (req.method === 'GET' && assets.has(path)) {
      const [name, type] = assets.get(path)

      return res.writeHead(200, {
        'Content-Type': type + '; charset=utf-8'
      }).end(fs.readFileSync(name))
    }

    // Session ID
    const id = req.headers.cookie
      ?.match(/(?:^|; *)folioSession=([a-f0-9]+)/)?.[1]

    // Validate requests
    if (req.method !== 'GET') {
      if (
        req.headers.origin !== origin ||
        !/^application\/json(?:\s*;|$)/i.test(
          req.headers['content-type'] || ''
        )
      ) {
        return send(403)
      }
    }

    // Read request body
    let raw = ''

    for await (const chunk of req) {
      if (raw.length + chunk.length > 1000000) {
        return send(413)
      }

      raw += chunk.toString('latin1')
    }

    const body = raw
      ? JSON.parse(Buffer.from(raw, 'latin1').toString())
      : {}

    // Cookie
    const cookie = (token, age) => {
      res.setHeader(
        'Set-Cookie',
        'folioSession=' + token +
        '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
        age + (cloud ? '; Secure' : '')
      )
    }

    // =============================
    // LOGIN
    // =============================

    if (path === '/login' && req.method === 'POST') {
      const role = body.role

      if (role === 'admin') {
        attempts = attempts.filter(
          t => Date.now() - t < 60000
        )

        if (attempts.length >= 6) {
          return send(429)
        }

        if (
          body.username !== 'admin' ||
          typeof body.password !== 'string' ||
          !timingSafeEqual(hash(body.password), expected)
        ) {
          attempts.push(Date.now())
          return send(401)
        }

      } else if (role !== 'guest') {
        return send(400)
      }

      if (id) sessions.delete(id)

      const token = randomBytes(32).toString('hex')

      sessions.set(token, {
        role,
        until: Date.now() + 28800000
      })

      cookie(token, 28800)

      return send(200, {
        role,
        data
      })
    }

    // =============================
    // LOGOUT
    // =============================

    if (path === '/logout' && req.method === 'POST') {
      if (id) sessions.delete(id)

      cookie('', 0)

      return send(200)
    }

    // =============================
    // DATA API
    // =============================

    if (path !== '/data') {
      return send(404)
    }

    const session = sessions.get(id)

    if (!session || session.until <= Date.now()) {
      return send(401)
    }

    // GET DATA FROM SUPABASE
    if (req.method === 'GET') {
      return send(200, {
        role: session.role,
        data
      })
    }

    // ONLY ADMIN CAN UPDATE
    if (req.method !== 'PUT' || session.role !== 'admin') {
      return send(403)
    }

    // Validate data
    if (
      !valid(body.profile, 3) ||
      !Array.isArray(body.items) ||
      !body.items.every(row => valid(row, 4))
    ) {
      return send(400)
    }

    const next = {
      profile: body.profile,
      items: body.items
    }

    // SAVE DIRECTLY TO SUPABASE
    await pool.query(`
      INSERT INTO public.folio_data (id, data, updated_at)
      VALUES (1, $1::jsonb, NOW())
      ON CONFLICT (id)
      DO UPDATE SET
        data = EXCLUDED.data,
        updated_at = NOW()
    `, [JSON.stringify(next)])

    data = next

    return send(200, { data })

  } catch (error) {
    console.error('Server error:', error)

    return send(
      error instanceof SyntaxError ? 400 : 500,
      { error: 'Internal server error' }
    )
  }
})

// ===============================
// 8. START SERVER
// ===============================

async function start() {
  try {
    data = await initializeDatabase()

    server.listen(port, host, () => {
      console.log(`FOLIO running at http://${host}:${port}`)
    })

  } catch (error) {
    console.error('Startup failed:', error)
    await pool.end()
    process.exit(1)
  }
}

start()
