const $=s=>document.querySelector(s)
let db,admin=false
const themes=[
 ['#d6c8ff','#6242ba',Array.from({length:10},(_,i)=>'<ellipse cx="50" cy="29" rx="15" ry="26" fill="currentColor" opacity=".54" transform="rotate('+36*i+' 50 50)"/>').join('')+'<circle cx="50" cy="50" r="10" fill="#ffdf89"/>'],
 ['#ffcdd7','#ce426c','<path fill="currentColor" d="M50 88Q-14 42 14 20Q32 6 50 27Q68 6 86 20Q114 42 50 88"/><path stroke="white" stroke-width="5" fill="none" d="M12 49H35L44 34L55 65L63 49H88"/>'],
 ['#ace6ef','#1489ac','<circle cx="66" cy="33" r="22" fill="#ffca61"/><path fill="white" d="M23 70A17 17 0 0 1 20 36A24 24 0 0 1 67 40A16 16 0 1 1 76 70Z"/><path stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M12 60H54M24 71H68M35 82H56"/>'],
 ['#ffd4a6','#bc542d','<g transform="rotate(-12 50 50)"><rect x="10" y="20" width="80" height="60" rx="10" fill="currentColor"/><path fill="white" d="M41 34V66L67 50Z"/><path stroke="#ffdbab" stroke-width="6" stroke-dasharray="7" d="M19 24V77M81 24V77"/></g>']
]
function render(){
 db.profile.forEach((v,i)=>$('section '+['h1','b','p'][i]).textContent=v)
 const cards=$('#cards')
 cards.replaceChildren()
 db.items.forEach(([id,title,desc,url],i)=>{
 if(![id,title,desc].join(' ').toLowerCase().includes($('#projects input').value.trim().toLowerCase()))return
 const card=document.createElement('article')
 const [bg,ink,art]=themes[i%4]
 card.innerHTML='<figure style="--bg:'+bg+';--ink:'+ink+'"><em></em><svg viewBox="0 0 100 100">'+art+'</svg><button aria-label="Quản lý dự án">•••</button></figure><h3></h3><p></p><aside></aside>'
 ;[id,title,desc].forEach((v,j)=>card.querySelector(['em','h3','p'][j]).textContent=v)
 if(admin)card.querySelector('button').onclick=()=>edit(i);else card.querySelector('button').remove()
 const action=document.createElement(url?'a':'button')
 if(url){
 action.href=url
 action.target='_blank'
 action.rel='noopener noreferrer'
 action.textContent='Mở ứng dụng ↗'
 }else{
 action.textContent='＋ Thêm URL'
 action.onclick=()=>{edit(i);$('form label:last-child input').focus()}
 }
 if(admin||url)card.lastChild.append(action);else card.lastChild.textContent='Chưa có liên kết'
 cards.append(card)
 })
 $('span').textContent=cards.childElementCount
 if(!cards.children.length)cards.textContent='Không có dự án phù hợp.'
}
async function save(next){
 try{db=(await api('/data','PUT',next)).data}catch{alert('Không lưu được. Kiểm tra dữ liệu hoặc đăng nhập lại.');return}
 $('dialog').close()
 $('#projects input').value=''
 render()
}
function edit(i){
 if(!admin)return
 const next=structuredClone(db)
 const profile=i===undefined,add=i===-1
 const values=profile?db.profile:db.items[i]||['','','','']
 const labels=profile?['Tên hiển thị','Vai trò','Giới thiệu']:['Mã dự án','Tên dự án','Mô tả','URL ứng dụng (tùy chọn)']
 $('form h2').textContent=profile?'Chỉnh sửa hồ sơ':add?'Thêm dự án':'Quản lý dự án'
 $('form div').replaceChildren()
 const inputs=labels.map((name,j)=>{
 const label=document.createElement('label'),field=document.createElement(j===2?'textarea':'input')
 label.textContent=name
 field.value=values[j]
 field.required=j<3
 label.append(field)
 $('form div').append(label)
 return field
 })
 $('#del').hidden=profile||add
 $('#del').onclick=()=>{if(confirm('Xóa dự án này?')){next.items.splice(i,1);save(next)}}
 $('form').onsubmit=e=>{
 e.preventDefault()
 const row=inputs.map(el=>el.value.trim())
 if(row.slice(0,3).includes(''))return alert('Vui lòng nhập đầy đủ thông tin.')
 for(const link of row.slice(3)){
 if(!link)continue
 if(!URL.canParse(link)||!/^https?:\/\//i.test(link))return alert('Hãy nhập URL bắt đầu bằng https:// hoặc http://')
 }
 if(profile)next.profile=row
 else if(add)next.items.push(row)
 else next.items[i]=row
 save(next)
 }
 $('dialog').showModal()
}
$('#projects input').oninput=render

async function api(path,method='GET',body){
 const r=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok){
 if(method==='PUT'&&[401,403].includes(r.status))location.reload()
 throw r.status
 }
 return r.json()
}
function enter(session){
 db=session.data
 admin=session.role==='admin'
 $('#gate').hidden=true
 $('header').hidden=$('main').hidden=false
 $('nav button').hidden=$('section button').hidden=!admin
 $('footer').textContent=admin?'Quản trị viên · Thay đổi được lưu trên máy chủ':'Khách · Chỉ xem'
 $('#login').reset()
 render()
}
const message=$('#login p')
async function login(role){
 const fields=new FormData($('#login'))
 try{enter(await api('/login','POST',role==='guest'?{role}:{role,...Object.fromEntries(fields)}))}
 catch(e){message.textContent=e===401?'Sai tài khoản hoặc mật khẩu.':e===429?'Hãy thử lại sau một phút.':'Không thể kết nối máy chủ.'}
}
$('#login').onsubmit=e=>{e.preventDefault();login('admin')}
$('#guest').onclick=()=>login('guest')
$('#out').onclick=async()=>{
 try{await api('/logout','POST',{});location.reload()}
 catch{alert('Chưa đăng xuất được. Vui lòng thử lại.')}
}
if(location.protocol==='file:'){
 message.innerHTML='Hãy chạy start.cmd, sau đó <a href="http://127.0.0.1:4178/">mở trang đăng nhập ↗</a>'
 $('#login').querySelectorAll('button,input').forEach(el=>el.disabled=true)
}else api('/data').then(enter).catch(e=>{if(e!==401)message.textContent='Không thể kết nối máy chủ.'})

const canvas=$('canvas'),ctx=canvas.getContext('2d')
let x=-200,y=-200
$('#gate').onpointermove=e=>{x=e.clientX;y=e.clientY}
function paint(t){
 if($('#gate').hidden)return
 const w=canvas.width=innerWidth,h=canvas.height=innerHeight,r=Math.min(w*.18,h*.29)
 ctx.fillStyle='#aaffea'
 for(let i=0;i<8500;i++){
 const u=i*2.4,v=i*.014
 const a=1+.34*Math.cos(u),b=v+t*.00014
 let px=w*.29+r*(a*Math.cos(b)+.32*Math.sin(u))
 let py=h*.51+r*(a*Math.sin(b)*.78+.4*Math.sin(u)-.3*Math.cos(b))
 const dx=px-x,dy=py-y,d=1500/(800+dx*dx+dy*dy)
 ctx.globalAlpha=.42+.35*Math.sin(u+b)
 ctx.fillRect(px+dx*d,py+dy*d,1.7,1.7)
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(paint)
}
paint(0)
