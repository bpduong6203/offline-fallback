import {controls} from './bank-controls.js';
import {qrClient} from './bank-qr.js';
export const bankPage=`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mebi Bank · Công Đức</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#edf3fb;color:#1a3156;font:15px/1.55 system-ui,sans-serif}
main{width:min(1060px,94%);margin:auto;padding:24px 0 60px}header,nav,.row,.actions,.line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header,.line{justify-content:space-between}
header{margin:0 0 26px}header b{font-size:22px;letter-spacing:-.8px}a{color:#225399;text-decoration:none}
h1,h2,h3,p{margin:0 0 12px}h1{font-size:clamp(24px,4vw,34px);letter-spacing:-1px}h2{font-size:19px}
button,select,input,textarea{font:inherit;color:inherit;padding:12px 16px;border:1px solid #cfddef;border-radius:14px;background:#f8fbff;max-width:100%}
button{font-size:14px;font-weight:650;cursor:pointer;box-shadow:0 3px 6px #61749c10}
button:hover:enabled{border-color:#496cc1}button:disabled{opacity:.46;cursor:default}
:focus-visible{outline:3px solid #e59737;outline-offset:2px}
nav{margin:20px 0}nav button{flex:auto;background:transparent;border-color:transparent}
.primary,nav .on{background:#244ba5;color:white;border-color:transparent}
section,article,dialog{padding:24px;border-radius:24px;background:#fff;border:1px solid #ffffffd1;box-shadow:0 12px 32px #6a84ac16;color:inherit;min-width:0;overflow-wrap:anywhere}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px}
.cash{background:radial-gradient(circle at 100% 0,#688ee2,transparent 65%),#254794;color:white}
.debt{background:linear-gradient(130deg,#fff8e6,#ffe7d8);color:#683b22}
.amount{font-size:clamp(32px,5vw,48px);font-weight:750;letter-spacing:-1px;margin-bottom:14px;font-variant-numeric:tabular-nums}
.line{padding:10px 0;border-bottom:1px solid #839cc62b}.actions{margin:15px 0}
small,.hint,time{font-size:13px;opacity:.84}strong{font-variant-numeric:tabular-nums}
.cash button{color:#244783}.debt button{background:#933e21;color:white}
label{display:block;margin:12px 0}input:not([type=checkbox]),textarea{display:block;width:100%;margin-top:5px}
#name{margin-bottom:12px}
details > button[data-act^="owner:"]{margin-top:12px}
#ledger{margin-top:20px;scroll-margin-top:16px}
input[type=range]{accent-color:#244ba5;padding:2px}
#message{position:sticky;bottom:12px;border-radius:14px;background:#233a63;color:white;padding:12px 18px;margin-top:14px;z-index:3}#message:empty{display:none}
dialog{width:min(500px,94vw);max-height:90dvh}dialog::backdrop{background:#14284b80}
details{padding:12px 0;border-bottom:1px solid #dae5f2}summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere}canvas{display:block;max-width:100%;height:auto;margin:auto}footer{margin-top:24px;text-align:center;color:#526585}
@media(max-width:700px){.grid{grid-template-columns:1fr;gap:12px}.debt{order:-1}section,article,dialog{padding:17px;border-radius:18px}nav{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}nav button{padding:10px 3px;font-size:13px}main{padding-top:14px}header{margin-bottom:16px}.line{gap:4px}.actions{gap:6px}}
</style></head><body><main><header><b>🏦 Mebi Bank</b><a href="/">← Sảnh game</a></header>
<nav aria-label="Chức năng ngân hàng"></nav><div id="view" aria-live="polite">Đang tải ví…</div>
<div role="status" id="message"></div><footer>Công Đức chỉ sử dụng trong Mebi Games, không quy đổi thành tiền thật.<br>Ví gắn với cookie trình duyệt. Xóa cookie có thể làm mất quyền truy cập ví.</footer></main>
<dialog aria-label="Chi tiết giao dịch"></dialog><script>`+qrClient+String.raw`
const $=s=>document.querySelector(s),view=$('#view'),modal=$('dialog');
const fmt=n=>Number(n).toLocaleString('vi-VN'),time=n=>n?new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const safe=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const line=(k,v)=>'<div class="line"><span>'+k+'</span><strong>'+v+'</strong></div>';
const btn=(label,act,disabled=false,cls='')=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const primary=(label,act,disabled)=>btn(label,act,disabled,'primary');
const tabs={overview:'Tổng quan',loans:'Vay',repayments:'Trả nợ',transactions:'Lịch sử',score:'Tín dụng',transfers:'Chuyển khoản',settings:'Cài đặt'};
const types={FISHING_CATCH_REWARD:'Thưởng câu cá',FISHING_BAIT_PURCHASE:'Mua mồi',FISHING_SKIN_PURCHASE:'Mua skin cần',FISHING_ROD_UPGRADE:'Nâng cấp cần',MIGRATION:'Đối soát ví',LOAN:'Giải ngân',INTEREST:'Ghi nhận lãi',PAYMENT:'Trả nợ',AUTO:'Tự trả nợ',SCORE:'Điểm tín dụng',SEND:'Chuyển đi',RECEIVE:'Nhận tiền',FEE:'Thu hồi phí',WAIVE:'Miễn giảm',ADJUST:'Điều chỉnh',POLICY:'Chính sách',CAPITAL:'Vốn ban đầu',TEMPLE:'Chùa Mebi',DAILY:'Điểm danh',TEA:'Mebi Trà',GAME:'Thưởng game',REFUND:'Hoàn cược',UNVERIFIED:'Cộng ví',SPEND:'Chi tiêu',IMPORT:'Nhập số dư',BET:'Đặt cược',FORTUNE:'Gieo quẻ',SETTINGS:'Cài đặt'};
const states={NO_LOAN:'Chưa vay',ACTIVE:'Đang vay',DUE_SOON:'Sắp đến hạn',OVERDUE:'Quá hạn',DEFAULTED:'Quá hạn kéo dài',PAID_OFF:'Đã tất toán',REVIEW:'Nợ Xì Dách · Cần đối soát'};
const admin=location.pathname.includes('/admin');
let tab='overview',s,busy=false,token='',offset=0,confirmAction,receipt,adminData;
function message(text){(modal.open?$('#alert'):$('#message')).textContent=text;}
function popup(content,button='',action=null){
 confirmAction=action;
 modal.innerHTML=content+'<p id="alert" role="alert"></p><div class="actions">'+btn('Đóng','close')+(button?primary(button,'confirm'):'')+'</div>';
 if(!modal.open)modal.showModal();
}
async function api(path,body,method=body?'POST':'GET'){
 const res=await fetch('/api/bank/'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'Không thể thực hiện.');
 return data;
}
function history(rows){
 return rows.map(r=>'<details><summary>'+safe(types[r.kind]||r.kind)+' · <strong>'+fmt(r.amount)+'</strong> · <time>'+time(r.at)+'</time></summary>'+
 line('Mã',safe(r.ref))+line('Trước → sau',fmt(r.before)+' → '+fmt(r.after))+
 (r.contract?line('Hợp đồng',safe(r.contract)):'')+(r.reason?line('Lý do',safe(r.reason)):'')+
 (r.memo?line('Nội dung',safe(r.memo)):'')+(r.fee?line('Phí',fmt(r.fee)):'')+
 (admin?'<pre>'+safe(JSON.stringify(r,null,2))+'</pre>':'')+'</details>').join('')||'<p>Chưa có giao dịch.</p>';
}
function card(){
 return '<div class="grid"><article class="cash">Số dư khả dụng · Công Đức<div class="amount">🪷 '+fmt(s.balance)+'</div>'+
 line('Được phép chuyển',fmt(s.transferable))+line('Điểm tín dụng',s.score+' · '+s.rank)+
 '<div class="actions">'+btn('Chuyển khoản','transfers')+btn('QR nhận tiền','qr')+'</div><small>'+safe(s.name||'Ví cá nhân')+' · '+s.id+'</small></article>'+
 '<article class="debt">Tổng nợ · '+states[s.state]+'<div class="amount">'+fmt(s.debt)+'</div>'+
 line('Gốc / Lãi chưa trả',fmt(s.principal)+' / '+fmt(s.interest))+line('Hạn mức còn lại',fmt(s.remaining))+
 (s.due?line('Đến hạn',time(s.due)):'')+'<div class="actions">'+btn('Trả nợ','repayments',!s.debt)+btn('Vay Công Đức','loans')+'</div></article></div>';
}
function form(){
 const loan=tab==='loans',max=loan?s.maxLoan:s.maxPay,min=loan?100:1;
 const options=loan?[500,1000,2000,5000]:[25,50,75];
 return '<section><h2>'+tabs[tab]+' Công Đức</h2>'+line('Tối đa ngay lúc này',fmt(max))+
 '<div class="actions">'+options.map(n=>{const v=loan?n:Math.max(1,Math.floor(n*s.debt/100));return btn(loan?fmt(n):n+'%','amount:'+v,v>max)}).join('')+
 btn('Tối đa','amount:'+max,!max)+(loan?'':btn('Tất toán','amount:'+s.debt,!s.debt||s.debt>max))+'</div>'+
 '<label>Số Công Đức<input id="amount" type="number" min="'+min+'" max="'+max+'" step="'+min+'" value="'+Math.min(max,loan?500:max)+'" required></label>'+
 (loan?'<input aria-label="Chọn mức vay" type="range" id="slider" min="0" step="100" max="'+max+'" value="'+Math.min(max,500)+'"><p>10% mỗi 24 giờ trên gốc còn lại. Không tính lãi kép. Có thể dùng Công Đức vay để cược Xì Dách. Không thể chuyển khoản bằng tiền vay.</p>':'<p>Trả lãi trước, sau đó trả gốc từ khoản cũ nhất.</p>')+
 primary('Xem trước giao dịch','preview',!max)+'</section>';
}
function render(){
 $('nav').innerHTML=Object.keys(tabs).map(k=>btn(tabs[k],k,false,tab===k?'on':'')).join('');
 let html=s.state==='REVIEW'?'<p>Nợ cũ được giữ riêng với lãi 40%, không tính lãi mới. Vui lòng đối soát trước khi vay thêm.</p>':'';
 if(!s.open)html+='<p>Quỹ đang tạm dừng giải ngân. Bạn vẫn có thể trả nợ.</p>';
 if(tab==='overview')html+=card()+'<section><div class="line"><h2>Gần đây</h2>'+btn('Xem tất cả','transactions')+'</div>'+history(s.recent)+'</section>';
 if(['loans','repayments'].includes(tab))html+=form();
 if(tab==='transactions'||tab==='score')html+='<section>'+(tab==='score'?'<h2>'+s.score+' / 1.000 · '+s.rank+'</h2><p>'+(s.scoring?'Điểm đang ảnh hưởng hạn mức.':'Điểm chưa ảnh hưởng hạn mức.')+' Hạn mức '+fmt(s.limit)+'.</p>':
 '<div class="actions"><input aria-label="Ngày giao dịch" type="date" id="date"><select aria-label="Loại giao dịch" id="kind"><option value="">Mọi loại</option>'+Object.entries(types).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select><select aria-label="Trạng thái" id="status"><option value="">Mọi trạng thái</option><option value="SUCCESS">Thành công</option></select>'+btn('Lọc','filter')+'</div>')+'<div id="rows"></div></section>';
 if(tab==='settings')html+='<div class="grid"><section><h2>Tự động trả nợ</h2><p>Chỉ trích từ thu nhập đủ điều kiện. Tự tắt khi hết nợ.</p><select id="rate" aria-label="Tỷ lệ">'+[0,10,25,50,75,100].map(n=>'<option value="'+n+'" '+(s.auto===n?'selected':'')+'>'+(n?n+'%':'Tắt')+'</option>').join('')+'</select> '+primary('Lưu','rate',!s.debt)+'</section><section><h2>Tên nhận tiền</h2><input id="name" aria-label="Tên" maxlength="32" value="'+safe(s.name)+'">'+btn('Lưu tên','name')+'</section></div>';
 if(tab==='transfers')html+='<section><h2>Chuyển Công Đức</h2>'+line('Số được chuyển',fmt(s.transferable))+'<p>Tiền vay và số dư chưa xác minh nguồn không được chuyển.</p>'+(s.transfers?
 '<label>Tên hoặc ID người nhận<input id="target" maxlength="32"></label><div class="actions">'+btn('Tìm người nhận','search')+'<label>Đọc ảnh QR<input id="scan" type="file" accept="image/*"></label></div><div id="results"></div><label>Số tiền<input type="number" id="amount" min="1" required></label><label>Nội dung<textarea id="memo" maxlength="200"></textarea></label>'+primary('Xem trước','preview'):'<p>Quản trị viên chưa bật chuyển khoản.</p>')+'</section>';
 view.innerHTML=html;
 if($('#slider')){$('#slider').oninput=()=>$('#amount').value=$('#slider').value;$('#amount').oninput=()=>$('#slider').value=$('#amount').value;}
 if($('#scan'))$('#scan').onchange=()=>run(async()=>{
  if(!window.BarcodeDetector)throw Error('Trình duyệt chưa hỗ trợ quét QR. Hãy nhập ID.');
  const [code]=await new BarcodeDetector({formats:['qr_code']}).detect(await createImageBitmap($('#scan').files[0]));
  if(!/^[a-f0-9]{32}$/.test(code?.rawValue))throw Error('QR không hợp lệ.');
  $('#target').value=code.rawValue;await search();
 });
}
async function search(){
 const {rows}=await api('recipients?q='+encodeURIComponent($('#target').value));
 $('#results').innerHTML=rows.map(r=>'<label><input type="radio" name="recipient" value="'+r.id+'"> '+safe(r.name)+' · '+r.id+'</label>').join('')||'Không có kết quả.';
}
async function list(){
 const params=new URLSearchParams({offset});
 for(const k of ['kind','date','status'])if($('#'+k))params.set(k,$('#'+k).value);
 const {rows}=await api((tab==='score'?'credit-score':'transactions')+'?'+params);
 $('#rows').innerHTML=history(rows)+'<div class="actions">'+btn('Trước','prev',!offset)+btn('Sau','next',rows.length<30)+'</div>';
}
async function preview(){
 if(!$('#amount').reportValidity())return;
 const amount=Number($('#amount').value),to=$('input[name=recipient]:checked')?.value,memo=$('#memo')?.value||'';
 if(tab==='transfers'&&!to)throw Error('Hãy chọn người nhận.');
 const body={amount,to,memo},info=await api(tab+'/preview',body),d=info.details;
 let html='<h2>'+tabs[tab]+'</h2>'+line('Số tiền',fmt(amount));
 if(tab==='loans')html+=line('Thực nhận',fmt(amount))+line('Tổng gốc sau vay',fmt(s.principal+amount))+line('Lãi chưa trả',fmt(s.interest))+line('Tổng nợ sau vay',fmt(s.debt+amount))+line('Lãi suất','10% / 24 giờ')+line('Kỳ đầu khoản mới',time(d.next))+line('Kỳ gần nhất của hợp đồng',time(Math.min(d.next,...s.parts.filter(x=>x.principal&&x.charged<x.original).map(x=>x.next))))+line(s.due?'Giữ nguyên hạn trả':'Hạn trả',time(d.due))+[1,3,7].map((n,i)=>line('Tổng nợ sau '+n+' ngày',fmt(d.projections[i]))).join('')+line('Trần phải trả',fmt(d.cap))+'<label><input id="accept" type="checkbox"> Tôi đồng ý với điều kiện vay.</label>';
 if(tab==='repayments')html+=line('Trả lãi',fmt(d.interest))+line('Trả gốc',fmt(d.principal))+line('Còn nợ',fmt(d.remaining));
 if(tab==='transfers')html+=line('Nhận',safe(d.name)+' · '+d.to)+line('Nội dung',safe(memo))+line('Phí',fmt(d.fee))+line('Tổng trừ',fmt(d.total));
 html+=line('Ví sau giao dịch',fmt(d.after??s.balance-d.total));
 const request={...body,at:info.at,quote:info.quote,key:crypto.randomUUID()};
 popup(html,'Xác nhận',async()=>{
  if($('#accept')&&!$('#accept').checked)throw Error('Cần xác nhận điều kiện vay.');
  const r=await api(tab,request);
  receipt=r.receipt;s=r.overview;
  popup('<h2>Giao dịch thành công</h2>'+history([receipt])+line('Số dư',fmt(s.balance))+btn('Lưu biên lai','download'));
  tab='overview';render();
 });
}
`+controls+`</script></body></html>`;
