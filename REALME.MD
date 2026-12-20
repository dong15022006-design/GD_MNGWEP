# GD_MNGWEP — Chạy trên Windows, đưa lên GitHub và triển khai trên Render

Nếu chỉ muốn mở website trên máy này, làm mục 1. Để chia sẻ đường dẫn công khai, làm tiếp mục 2–5 theo thứ tự.

> **Trước khi triển khai** — Bản hiện tại chỉ chạy ở địa chỉ nội bộ. Các thay đổi trong mục 2 chưa được áp dụng. Không tải thư mục `.private` lên GitHub. Thư mục này chứa mật khẩu, dữ liệu riêng và bản Node.js trên máy.

## 1. Chạy trên Windows

1. Mở `D:\CT_PRJ\GD_MNGWEP` và nhấp đúp `start.cmd`. Giữ cửa sổ CMD mở trong lúc sử dụng.
2. Mở [http://127.0.0.1:4178/](http://127.0.0.1:4178/). Nếu thấy thông báo “Folio dang chay”, máy chủ đã chạy sẵn.
3. Chọn **Tiếp tục với tư cách khách** để xem hoặc đăng nhập bằng tên `admin` và mật khẩu trong `.private\admin.txt`. Máy chủ tạo tệp này khi chạy lần đầu.
4. Để dừng, nhấn **Ctrl+C** trong cửa sổ đang chạy máy chủ. Sau khi sửa `server.mjs`, dừng rồi chạy lại.

Có thể chạy bằng PowerShell như sau.

```powershell
Set-Location D:\CT_PRJ\GD_MNGWEP
.\start.cmd
```

Nếu tải mã nguồn từ GitHub sang máy mới, hãy cài [Node.js 24 LTS](https://nodejs.org/) rồi mở lại PowerShell. Bản Node.js riêng trên máy hiện tại không đi kèm kho Git. Dự án dùng thư viện tích hợp của Node.js nên không cần chạy `npm install`. Mở trực tiếp `index.html` sẽ không chạy được chức năng đăng nhập.

## 2. Chuẩn bị máy chủ cho Render

Mở `server.mjs` trong trình soạn thảo. Thực hiện bốn thay đổi dưới đây rồi lưu. Các đoạn mã giữ nguyên cách đăng nhập trên Windows.

### 2.1. Địa chỉ, mật khẩu và thư mục dữ liệu

Thay toàn bộ đoạn từ dòng bắt đầu bằng `const host=` đến hết dòng bắt đầu bằng `const password=` bằng đoạn sau. Giữ lại dòng kiểm tra `if(password.length<12)` bên dưới.

```js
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
```

### 2.2. Kiểm tra địa chỉ truy cập

Thay dòng `if(req.headers.host!==host+':'+port)return send(403)` bằng hai dòng sau.

```js
if (path === '/health' && req.method === 'GET') return send(200)
if (req.headers.host !== new URL(origin).host) return send(403)
```

### 2.3. Cho phép đăng nhập qua HTTPS

Thay cả dòng bắt đầu bằng `if(req.headers.origin!==` bằng dòng sau. Giữ nguyên khối kiểm tra phương thức HTTP bao quanh dòng này.

```js
if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403)
```

### 2.4. Cookie đăng nhập

Thay cả dòng bắt đầu bằng `const cookie=` bằng đoạn sau.

```js
const cookie = (token, age) => res.setHeader('Set-Cookie',
  'folioSession=' + token + '; HttpOnly; SameSite=Strict; Path=/; Max-Age='
  + age + (cloud ? '; Secure' : ''))
```

Chạy lại `start.cmd`. Mở [trang kiểm tra](http://127.0.0.1:4178/health). Nếu thấy `{}`, thử đăng nhập admin và khách ở trang chính trước khi tiếp tục.

## 3. Đưa mã nguồn lên GitHub

Kho hiện tại đã có Git và đã kết nối với [dong15022006-design/GD_MNGWEP](https://github.com/dong15022006-design/GD_MNGWEP). Không cần tạo kho mới.

**Lưu ý về lỗi 403 đã gặp trên máy này** — Git từng dùng tài khoản `nduong07-xdcode` và bị từ chối quyền ghi. Hãy đăng nhập bằng tài khoản chủ kho hoặc nhờ chủ kho vào **Settings → Collaborators → Add people** để mời tài khoản cần dùng và chấp nhận lời mời. Nếu dùng Git Credential Manager, có thể thêm tài khoản chủ kho bằng `git credential-manager github login --username dong15022006-design`.

Mở PowerShell và chạy từng lệnh.

```powershell
Set-Location D:\CT_PRJ\GD_MNGWEP
git remote -v
git status --short
git check-ignore .private/admin.txt .private/data.json .private/node.exe
git ls-files .private
```

Kiểm tra `origin` là `https://github.com/dong15022006-design/GD_MNGWEP.git`. Lệnh `git check-ignore` phải in ra cả ba đường dẫn. Lệnh `git ls-files .private` phải không có kết quả. Nếu có tệp riêng đang được Git theo dõi, dừng trước khi đẩy mã.

```powershell
git add .gitignore index.html app.js style.css server.mjs seed.mjs start.cmd REALME.MD
git diff --cached --stat
git commit -m "Prepare Folio for Render and add setup guide"
git push -u origin main
```

Nếu Git vẫn chọn sai tài khoản, chỉ định tài khoản cho lần đẩy này.

```powershell
git -c credential.username=dong15022006-design push -u origin main
```

Mở lại kho GitHub, chọn nhánh `main` và kiểm tra đã có `server.mjs` mới. Nếu Git báo `non-fast-forward`, kiểm tra thay đổi trên GitHub trước khi hợp nhất. Tránh dùng `push --force`.

## 4. Kết nối GitHub với Render

1. Đăng nhập [Render Dashboard](https://dashboard.render.com/), chọn **New → Web Service**. Website cần chạy Node.js để xác thực và lưu dữ liệu.
2. Chọn **Git Provider → GitHub**. Khi GitHub yêu cầu cấp quyền, chọn **Only select repositories** và chỉ chọn `GD_MNGWEP`.
3. Chọn **Connect** tại kho `dong15022006-design/GD_MNGWEP`.
4. Điền các thông số sau.

| Trường | Giá trị |
|---|---|
| Name | `gd-mngwep` hoặc tên còn trống |
| Branch | `main` |
| Root Directory | Để trống |
| Language / Runtime | Node |
| Build Command | `node --check server.mjs && node --check app.js` |
| Start Command | `node server.mjs` |
| Health Check Path | `/health` |
| Auto-Deploy | On Commit nếu muốn tự triển khai sau mỗi lần push |

Trong **Environment**, thêm các biến sau.

| Biến | Giá trị |
|---|---|
| `NODE_VERSION` | `24.22.3` để khớp phiên bản trên máy hiện tại |
| `ADMIN_PASSWORD` | Tự tạo mật khẩu riêng, ngẫu nhiên, ít nhất 16 ký tự. Lưu trong trình quản lý mật khẩu |
| `DATA_DIR` | Chỉ đặt thành `/var/data` khi đã gắn ổ đĩa tại đường dẫn này |

Render cung cấp `PORT` và `RENDER_EXTERNAL_URL`. Không cần nhập hai biến này. Dùng đúng URL HTTPS do Render cấp. Cấu hình trên chỉ chấp nhận tên miền mặc định của dịch vụ.

### Chọn cách lưu dữ liệu trước khi triển khai

- **Chạy thử** — Có thể chọn Free nếu tài khoản hỗ trợ. Dữ liệu chỉnh sửa trên máy chủ có thể mất khi dịch vụ ngủ, khởi động lại hoặc triển khai lại.
- **Dùng lâu dài** — Chọn gói hỗ trợ Persistent Disk, thêm **Disk** và đặt **Mount Path** là `/var/data`. Đặt `DATA_DIR=/var/data` như bảng trên. Ổ đĩa có phí. Chỉ đặt biến môi trường sẽ không tạo ổ đĩa.

Lần đầu chạy, Render đọc hồ sơ và dự án từ `seed.mjs`. Dữ liệu đã sửa trên Windows không tự đồng bộ. Muốn chuyển nội dung, đăng nhập admin trên Render và nhập lại thông tin cùng URL dự án. Khi đã có `data.json` trên ổ đĩa, máy chủ ưu tiên dữ liệu đã lưu.

## 5. Triển khai và kiểm tra

1. Chọn **Deploy Web Service** hoặc **Create Web Service**. Theo dõi **Logs** đến khi trạng thái là **Live**.
2. Mở URL HTTPS ở đầu trang dịch vụ. Không dùng địa chỉ `0.0.0.0` trong log để truy cập.
3. Đăng nhập bằng `admin` và giá trị `ADMIN_PASSWORD` đã đặt trên Render. Thử lưu URL một dự án và tải lại trang.
4. Mở cửa sổ ẩn danh, chọn chế độ khách. Kiểm tra khách mở được liên kết và không thấy nút chỉnh sửa.
5. Các lần cập nhật sau, dùng `git add` với đúng tệp đã sửa, `git commit` rồi `git push`. Nếu tắt Auto-Deploy, chọn **Manual Deploy → Deploy latest commit** trên Render.

Mỗi lần máy chủ khởi động lại, các phiên đăng nhập cũ hết hiệu lực. Nếu quên mật khẩu trên Render, đổi `ADMIN_PASSWORD` trong **Environment** rồi triển khai lại.

## Xử lý lỗi nhanh

| Hiện tượng | Cách kiểm tra |
|---|---|
| Không tìm thấy Node.js | Chạy đúng `start.cmd` hoặc cài Node.js 24 LTS rồi mở lại cửa sổ dòng lệnh |
| GitHub báo 403 | Kiểm tra tài khoản và quyền ghi ở mục 3 |
| Render không thấy kho | Kiểm tra quyền của ứng dụng Render trên GitHub đối với riêng kho này |
| Render báo không tìm thấy cổng | Kiểm tra mục 2.1 đã được đẩy lên nhánh `main` và Start Command đúng |
| Trang mở được nhưng đăng nhập báo 403 | Dùng URL HTTPS mặc định của Render và kiểm tra mục 2.2–2.3 |
| Dịch vụ dừng vì mật khẩu | Kiểm tra tên biến `ADMIN_PASSWORD` và độ dài sau khi bỏ khoảng trắng hai đầu |
| Dự án mất sau khi triển khai lại | Kiểm tra Disk đã gắn đúng `/var/data` và giá trị `DATA_DIR` trùng khớp |

Tham khảo [kết nối GitHub](https://render.com/docs/github), [Web Services](https://render.com/docs/web-services), [biến môi trường mặc định](https://render.com/docs/environment-variables), [phiên bản Node.js](https://render.com/docs/node-version) và [ổ đĩa lưu trữ](https://render.com/docs/disks).
