const $=s=>document.querySelector(s)
const db=JSON.parse(localStorage.folio1||'null')||{
 profile:['Đông','Lập trình web & Machine Learning','Mình xây dựng các ứng dụng web để khám phá dữ liệu, từ phân loại hoa Iris đến gợi ý bộ phim cho tối nay.'],
 items:[
 ['Iris','Phân loại hoa Iris dựa trên kích thước đài và cánh hoa.'],
 ['Breast Cancer SVM','Khám phá cách mô hình SVM phân loại dữ liệu khối u vú.'],
 ['Air Quality Forecast','Theo dõi và dự báo chất lượng không khí theo thời gian.'],
 ['MovieMatch','Tìm phim phù hợp với thể loại bạn yêu thích.']
 ].map(([title,desc],i)=>['DA'+(i+1),title,desc,''])
}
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
 card.querySelector('button').onclick=()=>edit(i)
 const action=document.createElement(url?'a':'button')
 if(url){
 action.href=url
 action.target='_blank'
 action.rel='noopener noreferrer'
 action.textContent='Mở ứng dụng ↗'
 }else{
 action.textContent='＋ Thêm URL'
 action.onclick=()=>{edit(i);$('form input:last-of-type');$('form label:last-child input').focus()}
 }
 card.lastChild.append(action)
 cards.append(card)
 })
 $('span').textContent=cards.childElementCount
 if(!cards.children.length)cards.textContent='Không có dự án phù hợp.'
}
function save(){
 localStorage.folio1=JSON.stringify(db)
 $('dialog').close()
 $('#projects input').value=''
 render()
}
function edit(i){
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
 $('#del').onclick=()=>{if(confirm('Xóa dự án này?')){db.items.splice(i,1);save()}}
 $('form').onsubmit=e=>{
 e.preventDefault()
 const row=inputs.map(el=>el.value.trim())
 if(row.slice(0,3).includes(''))return alert('Vui lòng nhập đầy đủ thông tin.')
 for(const link of row.slice(3)){
 if(!link)continue
 if(!URL.canParse(link)||!/^https?:\/\//i.test(link))return alert('Hãy nhập URL bắt đầu bằng https:// hoặc http://')
 }
 if(profile)db.profile=row
 else if(add)db.items.push(row)
 else db.items[i]=row
 save()
 }
 $('dialog').showModal()
}
$('#projects input').oninput=render
render()

