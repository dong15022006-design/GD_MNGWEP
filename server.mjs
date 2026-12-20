import http from 'node:http'
import fs from 'node:fs'
import {randomBytes,timingSafeEqual,scryptSync} from 'node:crypto'
import seed from './seed.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const cloud = Boolean(process.env.RENDER_EXTERNAL_URL)
const host = cloud ? '0.0.0.0' : '127.0.0.1'
const port = cloud ? Number(process.env.PORT || 10000) : 4178
const origin = cloud
  ? new URL(process.env.RENDER_EXTERNAL_URL).origin
  : 'http://127.0.0.1:4178'
const dir = cloud ? (process.env.DATA_DIR || '.private') : '.private'
fs.mkdirSync(dir, {recursive:true, mode:0o700})
const file = dir + '/data.json'
const secret = '.private/admin.txt'
if (!cloud && !fs.existsSync(secret)) {
  fs.writeFileSync(secret, randomBytes(18).toString('base64url'), {mode:0o600})
}
const password = cloud
  ? (process.env.ADMIN_PASSWORD || '').trim()
  : fs.readFileSync(secret, 'utf8').trim()
if(password.length<12)throw Error('Mật khẩu cần ít nhất 12 ký tự')
const salt=randomBytes(16),hash=p=>scryptSync(p,salt,32),expected=hash(password)
let data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):seed
const sessions=new Map()
setInterval(()=>{for(const [id,s] of sessions)if(s.until<Date.now())sessions.delete(id)},60000).unref()
let attempts=[]
function valid(row,n){
 if(!Array.isArray(row)||row.length!==n||!row.every((x,i)=>typeof x==='string'&&x.length<=5000&&(i===3||x.trim())))return false
 return !row[3]||(/^https?:\/\//i.test(row[3])&&URL.canParse(row[3])&&['http:','https:'].includes(new URL(row[3]).protocol))
}
const assets=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]])
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 const send=(status,value={})=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(value))
 try{
 const path=req.url
 if (path === '/health' && req.method === 'GET') return send(200)
 if (req.headers.host !== new URL(origin).host) return send(403)
 if(req.method==='GET'&&assets.has(path)){
 const [name,type]=assets.get(path)
 return res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(fs.readFileSync(name))
 }
 const id=req.headers.cookie?.match(/(?:^|; *)folioSession=([a-f0-9]+)/)?.[1]
 if(req.method!=='GET'){
 if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403)
}
 let raw=''
 for await(const chunk of req){if(raw.length+chunk.length>1000000)return send(413);raw+=chunk.toString('latin1')}
 const body=raw?JSON.parse(Buffer.from(raw,'latin1').toString()):{}
 const cookie = (token, age) => res.setHeader('Set-Cookie',
  'folioSession=' + token + '; HttpOnly; SameSite=Strict; Path=/; Max-Age='
  + age + (cloud ? '; Secure' : ''))
 if(path==='/login'&&req.method==='POST'){
 const role=body.role
 if(role==='admin'){
 attempts=attempts.filter(t=>Date.now()-t<60000)
 if(attempts.length>=6)return send(429)
 if(body.username!=='admin'||typeof body.password!=='string'||!timingSafeEqual(hash(body.password),expected)){
 attempts.push(Date.now());return send(401)
 }
 }else if(role!=='guest')return send(400)
 sessions.delete(id)
 const token=randomBytes(32).toString('hex')
 sessions.set(token,{role,until:Date.now()+28800000})
 cookie(token,28800)
 return send(200,{role,data})
 }
 if(path==='/logout'&&req.method==='POST'){
 sessions.delete(id);cookie('',0);return send(200)
 }
 if(path!=='/data')return send(404)
 const s=sessions.get(id)
 if(!s||s.until<=Date.now())return send(401)
 if(req.method==='GET')return send(200,{role:s.role,data})
 if(req.method!=='PUT'||s.role!=='admin')return send(403)
 if(!valid(body.profile,3)||!Array.isArray(body.items)||!body.items.every(r=>valid(r,4)))return send(400)
 const next={profile:body.profile,items:body.items}
 fs.writeFileSync(file+'.tmp',JSON.stringify(next))
 fs.renameSync(file+'.tmp',file)
 data=next
 send(200,{data})
 }catch(e){send(e instanceof SyntaxError?400:500)}
}).listen(port,host,()=>console.log('http://'+host+':'+port))