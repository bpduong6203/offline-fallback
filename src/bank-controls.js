export const controls=String.raw`
const labels={reserve:'Dự phòng',ceiling:'Trần dư nợ',term:'Kỳ hạn (ngày)',grace:'Số ngày quá hạn',burn:'Thu hồi lãi (%)',early:'Điểm trả sớm',onTime:'Điểm đúng hạn',monthly:'Giới hạn điểm tất toán',clean:'Điểm 30 ngày',week:'Điểm 7 ngày',late:'Trừ mỗi ngày',defaultPenalty:'Trừ khi nợ xấu',minSend:'Chuyển tối thiểu',maxSend:'Chuyển tối đa',daily:'Trần ngày',fee:'Phí (%)'};
function ledger({owner,page,rows,list}){
 const name=list.find(a=>a.id===owner)?.name;
 const title=owner==='fund'?'Sổ quỹ':'Sổ ví · '+(name?safe(name)+' · ':'')+safe(owner);
 return '<h2 tabindex="-1">'+title+'</h2>'+btn('Sổ quỹ','owner:fund')+history(rows)+'<div class="actions">'+btn('Trước','adminPrev',!page)+btn('Sau','adminNext',rows.length<30)+'</div>';
}
async function cms(owner='fund',page=0,ledgerOnly=false){
 const data=await api('admin?owner='+encodeURIComponent(owner)+'&offset='+page);
 if(ledgerOnly){
  adminData.owner=owner;
  adminData.page=page;
  const section=$('#ledger');
  section.innerHTML=ledger({...data,owner,page});
  section.querySelector('h2').focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
  return;
 }
 adminData={...data,owner,page};
 const {fund:f,list,permissions:roles}=data,p=f.policy;
 view.innerHTML='<h1>Quản trị Mebi Bank</h1><p>'+safe(data.actor)+' · Chính sách v'+p.version+'</p><div class="grid"><article class="cash">Quỹ hiện có<div class="amount">'+fmt(f.cash)+'</div>'+line('Dư nợ gốc',fmt(f.outstanding))+line('Gốc chờ chuyển',fmt(f.pending||0))+line('Lãi chưa thu',fmt(data.unpaid))+'</article><article>'+line('Lãi đã thu',fmt(f.collected))+line('Đã thu hồi',fmt(f.burned))+line('Phí chuyển',fmt(f.fees))+line('Giải ngân',f.open?'Mở':'Đóng')+'</article></div>'+
 '<section><h2>Chính sách và đối soát</h2><label>Lý do thay đổi<input id="reason" maxlength="300"></label>'+
 (roles.includes('fund')?'<label>Điều chỉnh quỹ (+/−)<input id="adjust" type="number"></label>'+btn('Điều chỉnh quỹ','fund'):'')+
 (roles.includes('policy')?'<details><summary>Chính sách hợp đồng mới</summary><label>Gốc cũ chưa chuyển đã kiểm kê<input id="pending" type="number" min="0" value="'+(f.pending||0)+'"></label><div class="grid">'+p.tiers.map(([floor,cap,label],i)=>'<label>'+label+' · từ '+floor+' điểm<input type="number" min="0" max="10000" step="100" id="limit'+i+'" value="'+cap+'"></label>').join('')+Object.keys(labels).map(k=>'<label>'+labels[k]+'<input id="p-'+k+'" type="number" min="0" value="'+p[k]+'"></label>').join('')+'</div>'+
 [['open','Cho phép giải ngân',f.open],['scoring','Áp dụng điểm tín dụng',p.scoring],['transfers','Cho phép chuyển khoản',p.transfers]].map(([k,label,v])=>'<label><input type="checkbox" id="p-'+k+'" '+(v?'checked':'')+'> '+label+'</label>').join('')+primary('Lưu chính sách','policy')+'</details>':'')+
 '<h2>Ví và hợp đồng</h2>'+list.map(a=>'<details><summary>'+safe(a.name)+' · '+a.id+' · '+states[a.state]+' · '+fmt(a.debt)+'</summary>'+line('Tín dụng',a.score)+line('Hợp đồng',a.contract||'—')+line('Hạn trả',time(a.due))+a.parts.map(x=>line('Giải ngân '+time(x.at),fmt(x.original)+' · Gốc '+fmt(x.principal)+' · Lãi '+fmt(x.interest))).join('')+btn('Xem sổ','owner:'+a.id)+(roles.includes('waive')&&a.debt?'<label>Số miễn giảm<input type="number" id="w'+a.id+'"></label>'+btn('Miễn giảm','waive:'+a.id):'')+'</details>').join('')+
 '<div id="ledger">'+ledger(adminData)+'</div></section>';
}
async function changeAdmin(kind,id){
 const body={key:crypto.randomUUID(),reason:$('#reason').value.trim()};
 if(body.reason.length<5)throw Error('Hãy nhập lý do thay đổi ở đầu biểu mẫu.');
 if(kind==='policy'){
  body.limits=adminData.fund.policy.tiers.map((_,i)=>Number($('#limit'+i).value));
  body.pending=Number($('#pending').value);
  for(const k of Object.keys(labels))body[k]=Number($('#p-'+k).value);
  for(const k of ['scoring','open','transfers'])body[k]=$('#p-'+k).checked;
 }else if(kind==='fund')body.amount=Number($('#adjust').value);
 else{body.owner=id;body.contract=adminData.list.find(a=>a.id===id).contract;body.amount=Number($('#w'+id).value);}
 popup('<h2>Xác nhận điều chỉnh</h2><pre>'+safe(JSON.stringify(body,null,2))+'</pre>','Xác nhận',async()=>{
  await api('admin/'+kind,body,kind==='policy'?'PUT':'POST');modal.close();await cms();
 });
}
async function run(fn){
 if(busy)return;
 busy=true;message('Đang xử lý…');view.setAttribute('aria-busy','true');
 try{await fn();$('#message').textContent='';if($('#alert'))$('#alert').textContent='';}
 catch(e){message(e.name==='TypeError'||e.name==='TimeoutError'?'Chưa xác nhận giao dịch. Thử lại trong cửa sổ này hoặc kiểm tra lịch sử.':e.message);}
 finally{busy=false;view.removeAttribute('aria-busy');}
}
async function load(k){
 const fresh=await api('overview');
 s=fresh;tab=k;offset=0;render();
 if($('#rows'))await list();
}
modal.oncancel=e=>{if(busy)e.preventDefault()};
document.addEventListener('click',e=>{
 const target=e.target.closest('button[data-act]');if(!target||busy)return;
 const [k,v]=target.dataset.act.split(':');
 run(async()=>{
  if(Object.hasOwn(tabs,k))return load(k);
  if(k==='close')modal.close();
  if(k==='confirm')await confirmAction();
  if(k==='preview')await preview();
  if(k==='search')await search();
  if(k==='amount'){$('#amount').value=v;if($('#slider'))$('#slider').value=v;}
  if(['next','prev','filter'].includes(k)){offset=k==='filter'?0:Math.max(0,offset+(k==='next'?30:-30));await list();}
  if(k==='rate'||k==='name'){
   const body=k==='rate'?{rate:Number($('#rate').value)}:{name:$('#name').value};
   await api(k==='rate'?'auto-repayment':'name',{...body,key:crypto.randomUUID()},'PUT');
   await load('overview');
  }
  if(k==='qr'){
   popup('<h2>QR nhận Công Đức</h2><p>'+safe(s.name)+' · '+s.id+'</p><div id="qr"></div><p>Chỉ chứa ID ví. Người gửi phải xác nhận trước khi chuyển.</p>');
   $('#qr').append(qr(s.id));
  }
  if(k==='download'){
   const a=document.createElement('a');a.download='MebiBank-'+receipt.ref+'.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  if(k==='access'){token=$('#token').value;await cms();}
  if(k==='owner')await cms(v,0,true);
  if(k==='adminNext'||k==='adminPrev')await cms(adminData.owner,adminData.page+(k==='adminNext'?30:-30),true);
  if(['policy','fund','waive'].includes(k))await changeAdmin(k,v);
 });
});
if(admin)view.innerHTML='<section><h1>Quản trị Mebi Bank</h1><label>Khóa quản trị<input type="password" autocomplete="off" id="token"></label>'+primary('Truy cập','access')+'</section>';
else{
 view.innerHTML='<section><h1>Mebi Bank</h1>'+primary('Tải lại ví','overview')+'</section>';
 run(()=>load('overview'));
}
`;
