const $=s=>document.querySelector(s)
let db,admin=false
const themes=[
 ['#d6c8ff','#6242ba',Array.from({length:10},(_,i)=>'<ellipse cx="50" cy="29" rx="15" ry="26" fill="currentColor" opacity=".54" transform="rotate('+36*i+' 50 50)"/>').join('')+'<circle cx="50" cy="50" r="10" fill="#ffdf89"/>'],
 ['#ffcdd7','#ce426c','<path fill="currentColor" d="M50 88Q-14 42 14 20Q32 6 50 27Q68 6 86 20Q114 42 50 88"/><path stroke="white" stroke-width="5" fill="none" d="M12 49H35L44 34L55 65L63 49H88"/>'],
 ['#ace6ef','#1489ac','<circle cx="66" cy="33" r="22" fill="#ffca61"/><path fill="white" d="M23 70A17 17 0 0 1 20 36A24 24 0 0 1 67 40A16 16 0 1 1 76 70Z"/><path stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M12 60H54M24 71H68M35 82H56"/>'],
 ['#ffd4a6','#bc542d','<g transform="rotate(-12 50 50)"><rect x="10" y="20" width="80" height="60" rx="10" fill="currentColor"/><path fill="white" d="M41 34V66L67 50Z"/><path stroke="#ffdbab" stroke-width="6" stroke-dasharray="7" d="M19 24V77M81 24V77"/></g>']
]
let filter=0
const filters=document.querySelectorAll('.filters button')
filters.forEach((btn,i)=>btn.onclick=()=>{
 filter=i
 filters.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
 render()
})
function render(){
 db.profile.forEach((v,i)=>$('section '+['h1','b','p'][i]).textContent=v)
 const cards=$('#cards')
 cards.replaceChildren()
 db.items.forEach(([id,title,desc,url],i)=>{
 if((filter===1&&!url)||(filter===2&&url))return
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
 const video=document.createElement('video')
 const clip=['oraciteslArea','facet-glass-hero','stellarmind-hero','thedropthroughArea'][i%4]
 Object.assign(video,{autoplay:true,muted:true,loop:true,playsInline:true,preload:'metadata'})
 video.onplaying=()=>video.classList.add('ready')
 video.onerror=()=>video.remove()
 video.src='https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/aaaf/'+clip+'.mp4'
 card.querySelector('svg').after(video)
 cards.append(card)
 })
 $('span').textContent=String(cards.childElementCount).padStart(2,"0")
 if(!cards.children.length)cards.textContent='Không có dự án phù hợp.'
}
async function save(next){
 try{db=(await api('/data','PUT',next)).data}catch{alert('Không lưu được. Kiểm tra dữ liệu hoặc đăng nhập lại.');return}
 $('dialog').close()
 $('#projects input').value=''
 filters[0].click()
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



// Shared motion layer. RG stores velocity, B stores dye, A stores pressure.
function motion(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))return false
 function program(v,f){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const sim=program(`
 out vec2 uv;
 void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*uv-1.,0.,1.);
 }`,`
 in vec2 uv;
 uniform sampler2D field;
 uniform vec4 stroke;
 uniform float aspect,dt;
 uniform int pass;
 out vec4 result;
 const vec2 X=vec2(1./256.,0.),Y=X.yx;
 vec4 readAt(vec2 p){return texture(field,p);}
 float curl(vec2 p){
  return (readAt(p+X).y-readAt(p-X).y-readAt(p+Y).x+readAt(p-Y).x)*.5;
 }
 void main(){
  vec4 c=readAt(uv),l=readAt(uv-X),r=readAt(uv+X),t=readAt(uv+Y),b=readAt(uv-Y);
  result=c;
  if(pass==0){
   vec2 v=stroke.zw-stroke.xy;
   vec2 q=(uv-stroke.xy)*vec2(aspect,1.);
   vec2 line=v*vec2(aspect,1.);
   vec2 diff=q-line*clamp(dot(q,line)/max(dot(line,line),1e-8),0.,1.);
   float amount=exp(-dot(diff,diff)*125.)*min(1.,length(line)*85.);
   vec2 n=vec2(abs(curl(uv+Y))-abs(curl(uv-Y)),abs(curl(uv-X))-abs(curl(uv+X)));
   result.xy=clamp(c.xy+n/(length(n)+.0001)*curl(uv)*.35*dt+v*amount*125.,-9.,9.);
   result.z=min(1.,c.z+amount);
   result.a*=.95;
  }else if(pass==1){
   result.a=(l.a+r.a+t.a+b.a-.5*(r.x-l.x+t.y-b.y))*.25;
  }else if(pass==2){
   result.xy-=.5*vec2(r.a-l.a,t.a-b.a);
  }else{
   result.xyz=readAt(uv-c.xy*dt/256.).xyz*pow(vec3(.98,.98,.97),vec3(dt));
  }
 }`)
 const points=program(`
 uniform sampler2D field;
 uniform float clock,formation,dpr,brightness;
 uniform vec2 gaze,center,scale;
 out vec3 tint;
 float rnd(inout uint seed){
  seed=1664525u*seed+1013904223u;
  uint v=seed;
  v=(v^(v>>16))*2246822519u;
  v=(v^(v>>13))*3266489917u;
  return float(v^(v>>16))/4294967295.;
 }
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  uint seed=uint(gl_VertexID)+1u;
  float u=rnd(seed)*6.283185+clock*.036;
  float v=rnd(seed)*6.283185+clock*.11;
  float depth=rnd(seed),light=rnd(seed),spark=rnd(seed),dust=rnd(seed);
  float phase=3.*u+.25*sin(clock*.3);
  float tube=(.31+.085*sin(phase)+.045*cos(2.*u))*(.99-.55*pow(depth,5.)+.06*sin(v*7.+4.*u));
  float ring=.65+.08*cos(phase)+tube*cos(v);
  vec3 p=vec3(ring*cos(u),ring*sin(u),tube*sin(v)+.29*sin(2.*u+.7));
  p.yz=rot(-.52+gaze.y*.34)*p.yz;
  p.xz=rot(.32+gaze.x*.33)*p.xz;
  p.xy=rot(.52+.09*sin(clock*.19))*p.xy;
  p*=1.+.76*pow(dust,85.);
  p=mix(vec3(light,depth,spark)*3.-1.5,p,formation);
  vec2 screen=center+scale*p.xy/(1.-.16*p.z);
  vec3 flow=texture(field,screen*.5+.5).xyz;
  screen+=scale*flow.xy*flow.z*(.055+.045*depth);
  gl_Position=vec4(screen,p.z*.2,1.);
  gl_PointSize=dpr*(1.2+1.65*light+.65*p.z+1.4*pow(spark,70.));
  float sparkle=.55+.38*sin(clock*4.+depth*40.);
  tint=mix(vec3(.85,.82,.92),vec3(.55,.28,1.),.18+pow(spark,14.)*.82);
  tint*=brightness*(.045+.19*light+pow(spark,55.)*sparkle*2.)*(.9+.46*p.z);
 }`,`
 in vec3 tint;
 out vec4 color;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=dot(q,q);
  if(r>1.)discard;
  color=vec4(tint*(1.-r)*(.9-.3*q.y),1.);
 }`)
 const targets=[0,1].map(()=>{
  const tex=gl.createTexture(),fb=gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,256,256,0,gl.RGBA,gl.HALF_FLOAT,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
  return {tex,fb}
 })
 const uniforms=p=>Object.fromEntries(Array.from({length:gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)},(_,i)=>{
  const name=gl.getActiveUniform(p,i).name
  return [name,gl.getUniformLocation(p,name)]
 }))
 const s=uniforms(sim),f=uniforms(points)
 let x=.5,y=.5,px=x,py=y,gx=0,gy=0,last=0,start=performance.now(),moved=0
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 window.addEventListener('pointermove',e=>{
  x=e.clientX/innerWidth;y=1-e.clientY/innerHeight
  if(performance.now()-moved>50){px=x;py=y}
  moved=performance.now()
 })
 function frame(now){
  const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio),mobile=w<=760
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const dt=Math.min(2,(now-last)*.06),t=still.matches?4:(now-start)/1000
  last=now
  gl.disable(gl.BLEND)
  gl.useProgram(sim)
  gl.viewport(0,0,256,256)
  gl.uniform4f(s.stroke,px,py,x,y)
  gl.uniform1f(s.aspect,w/h)
  gl.uniform1f(s.dt,dt)
  px=x;py=y
  for(const pass of [0,1,1,1,1,1,2,3]){
   gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1].fb)
   gl.bindTexture(gl.TEXTURE_2D,targets[0].tex)
   gl.uniform1i(s.pass,pass)
   gl.drawArrays(gl.TRIANGLES,0,3)
   targets.reverse()
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.bindTexture(gl.TEXTURE_2D,targets[0].tex)
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  gl.useProgram(points)
  gx+=(x*2-1-gx)*.05;gy+=(y*2-1-gy)*.05
  const login=!$('#gate').hidden
  const radius=Math.min(h*.47,w*(mobile?.45:login?.286:.248))
  gl.uniform2f(f.center,mobile?0:login?-.36:0,mobile?.54:0)
  gl.uniform2f(f.scale,radius*2/w,radius*2/h)
  gl.uniform2f(f.gaze,gx,gy)
  gl.uniform1f(f.dpr,dpr)
  gl.uniform1f(f.clock,t)
  gl.uniform1f(f.formation,1-Math.pow(Math.max(0,1-t/3),4))
  gl.uniform1f(f.brightness,mobile?1.85:Math.min(1.3,radius/425))
  gl.drawArrays(gl.POINTS,0,mobile?16384:262144)
  if(!still.matches)requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
 new MutationObserver(()=>{if(still.matches)frame(performance.now())}).observe($('#gate'),{attributes:true})
 window.addEventListener('resize',()=>{if(still.matches)frame(performance.now())})
 return true
}
try{
 if(!motion($('#bg')))throw Error('WebGL2 unavailable')
}catch(error){
 console.warn(error)
 $('#bg').style.background='radial-gradient(ellipse at 40% 45%,black 15%,#503c7780 29%,transparent 48%)'
}


