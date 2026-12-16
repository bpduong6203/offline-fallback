import {createTeaRequest} from './api.js';
import {RECIPES,INGREDIENTS,UPGRADES,DECOR,DAYS,PEOPLE,MINI} from './data.js';
import {capacity,costOf,isServiceActionBlocked,INGREDIENTS_PER_MERIT} from './engine.js';
import {cupSvg,drawShop} from './art.js';
import {launchMini} from './minigames.js';
import {GUIDE_SECTIONS,guideHtml} from './guide.js';
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,balance=0,tab='counter',busy=false,modalPaused=false,miniCleanup=null,toastTimer,muted=true,volume=.18,audio,bgm,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,pinned=true,lastArchive=null,pendingRequest=Promise.resolve(),lastWorkspaceKey='';
try{const p=JSON.parse(localStorage.getItem('tea-settings')||'{}');muted=p.muted??true;volume=p.volume??.18;reduce=p.reduce??reduce;}catch{}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),4500);}
function tone(freq=500,duration=.12){if(muted)return;try{audio||=new AudioContext();if(audio.state==='suspended')audio.resume();const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='sine';oscillator.frequency.value=freq;gain.gain.setValueAtTime(volume*.25,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+duration);}catch{}}
function soundSettings(){localStorage.setItem('tea-settings',JSON.stringify({muted,volume,reduce}));clearInterval(bgm);if(!muted){tone(523,.6);let n=0;bgm=setInterval(()=>tone([261,329,392,329,293,349,440,349][n++%8],1.3),2000);}}
document.addEventListener('pointerdown',()=>{if(!muted&&!bgm)soundSettings();},{once:true});
const requestTea=createTeaRequest(()=>{
 const message='Vui l?ng ??ng nh?p l?i. ?ang tr? v? s?nh?';
 $('saveStatus').textContent=message;
 toast(message);
 setTimeout(()=>window.location.replace('/'),1200);
});
async function load(){
 const response=await requestTea();
 if(!response)return null;
 const {ok,data}=response;
 if(!ok)throw Error(data.error||'Không tải được game.');state=data.state;balance=data.balance;render();return data;}
async function send(action,props={}){
 if(!state)return false;
 if(busy){if(action==='tick')return false;await pendingRequest;return send(action,props);}
 if(isServiceActionBlocked(state,{action,...props})){toast('Quán đang tạm dừng hoặc có minigame đang diễn ra. Hãy tiếp tục chơi trước khi phục vụ.');return false;}
 busy=true;let release;pendingRequest=new Promise(resolve=>release=resolve);
 const locked=action==='tick'?[]:[...document.querySelectorAll('[data-action]')].map(b=>[b,b.disabled]);
 for(const [b]of locked)b.disabled=true;
 if(action!=='tick')$('saveStatus').textContent='Đang lưu…';
 const body=JSON.stringify({action,...props,revision:state.revision,requestId:crypto.randomUUID()});
 try{
  const response=await requestTea(body);
  if(!response)return false;
  const {ok,data}=response;
  if(!ok){if(data.state){state=data.state;balance=data.balance;render();}throw Error(data.error||'Không lưu được thao tác.');}
  state=data.state;balance=data.balance;if(data.archive)lastArchive=data.archive;if(action!=='tick'&&state.message)toast(state.message);if(action==='serve')tone(784,.4);else if(action==='step')tone(300+state.drink?.step*50,.1);render();return true;
 }catch(error){toast(error.message);$('saveStatus').textContent='Chưa xác nhận lưu · Đang tải lại';try{await load();}catch{}return false;}finally{for(const [b,disabled]of locked)if(b.isConnected)b.disabled=disabled;busy=false;release();}
}
const orderOf=()=>state.orders.find(o=>o.id===state.drink?.order),recipeOf=()=>RECIPES.find(r=>r.id===state.drink?.recipe);
const btn=(label,action,props={},cls='',disabled=false)=>`<button class="${cls}" ${disabled||isServiceActionBlocked(state,{action,...props})?'disabled':''} data-action="${action}" data-props="${esc(JSON.stringify(props))}">${esc(label)}</button>`;
function bind(root){root.querySelectorAll('[data-action]').forEach(b=>{b.draggable=!b.disabled;b.ondragstart=e=>e.dataTransfer.setData('text/tea-action',JSON.stringify({action:b.dataset.action,props:JSON.parse(b.dataset.props)}));b.onclick=async()=>{const p=JSON.parse(b.dataset.props);if(b.dataset.action==='start'){if(await send('start',p)){tab='brew';render();}}else if(b.dataset.action==='discard'){if(confirm('Hủy ly đã pha? Nguyên liệu đã dùng không được hoàn lại.'))await send('discard');}else await send(b.dataset.action,p);};});root.querySelectorAll('[data-mini]').forEach(b=>{b.disabled=isServiceActionBlocked(state,{action:'miniStart',kind:b.dataset.mini});b.onclick=()=>startMini(b.dataset.mini);});}
function render(){if(!state)return;document.body.classList.toggle('brewing',!!state.drink);document.querySelectorAll('[data-owner]').forEach(b=>{const selected=b.dataset.owner===(state.ownerGender||'male');b.setAttribute('aria-pressed',String(selected));});$('wallet').textContent=balance.toLocaleString('vi-VN');$('day').textContent='Ngày '+state.day;$('clock').textContent=`${String(8+Math.floor(state.time/60)).padStart(2,'0')}:${String(Math.floor(state.time%60)).padStart(2,'0')}`;$('reputation').textContent=state.reputation+' · Cấp '+(1+Math.floor(state.reputation/20));$('status').textContent=state.open?(state.paused?'TẠM DỪNG · THỞ MỘT NHỊP NHÉ':'ĐANG MỞ CỬA · MỜI BẠN GHÉ CHƠI'):'QUÁN ĐANG ĐÓNG CỬA';$('event').textContent=(DAYS[Math.min(9,state.day-1)]||DAYS[9])+' · '+(state.relaxed?'Nhịp chơi thư giãn':'Nhịp chơi thường');$('cleanliness').textContent='Sạch sẽ '+Math.round(state.clean)+'%';$('count').textContent=state.orders.length+' / '+(2+(state.upgrades.seats||0));$('open').disabled=state.open||state.time>=420;$('pause').disabled=!state.open||!!state.mini;$('pause').textContent=state.paused?'Tiếp tục':'Tạm dừng';$('end').disabled=state.time<360;$('hint').textContent=state.paused?'Quán đang tạm dừng. Nhấn Tiếp tục để nhận đơn, pha và giao món.':state.tutorial<1?state.message:state.drink?'Đang pha: '+recipeOf().name:state.open?'Chạm vào khách hoặc phiếu đơn để bắt đầu pha.':'Chăm vườn và chuẩn bị menu cho một ngày mới.';$('saveStatus').textContent='Đã lưu trên server · #'+state.revision;
 renderOrders();
 const tasksMarkup=`${state.report.served>=3?'✓':'○'} Phục vụ 3 khách (${Math.min(3,state.report.served)}/3)<br>${state.clean>=90?'✓':'○'} Giữ quán sạch trên 90%<br>${Object.keys(state.tasks).length?'✓':'○'} Thử một hoạt động nhỏ`;if($('tasks').innerHTML!==tasksMarkup)$('tasks').innerHTML=tasksMarkup;
 $('nav').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));renderWorkspace();drawShop($('scene'),state,state.drink?.order,reduce);
}
function renderOrders(){
 const root=$('orders');
 if(!state.orders.length){if(!root.querySelector('.empty'))root.innerHTML='<div class="empty">Một chiếc ghế trống,<br>đợi một người bạn ghé qua.</div>';return;}
 root.querySelector('.empty')?.remove();
 const existing=new Map([...root.querySelectorAll('[data-order-id]')].map(el=>[el.dataset.orderId,el]));
 for(const [index,o]of state.orders.entries()){
  const html=orderMarkup(o);let card=existing.get(o.id);
  if(!card||card._markup!==html){const template=document.createElement('template');template.innerHTML=html;const next=template.content.firstElementChild;next._markup=html;if(card)card.replaceWith(next);card=next;bind(card);card.querySelector('[data-goto]')?.addEventListener('click',()=>{tab='brew';render();});}
  if(root.children[index]!==card)root.insertBefore(card,root.children[index]||null);
  existing.delete(o.id);
  const percent=Math.max(0,100*(1-o.wait/o.patience)),bar=card.querySelector('.patience');bar.setAttribute('aria-valuenow',String(Math.round(percent)));bar.firstElementChild.style.width=percent+'%';
 }
 for(const card of existing.values())card.remove();
}
function orderMarkup(o){const p=PEOPLE[o.person],r=RECIPES.find(r=>r.id===o.recipe);return `<article class="order" data-order-id="${esc(o.id)}"><div class="order-head"><span class="portrait" style="background:${p.color}">${p.name[0]}</span><div><strong>${p.name}</strong><small>${p.group} · thân thiết ${state.friends[o.person]||0}</small></div></div><div class="drink-name">${r.name}</div><div class="chips"><span>${o.sugar}% đường</span><span>${['Không đá','Ít đá','Đá thường'][o.ice]}</span><span>${r.price} công đức</span></div><div class="patience" role="progressbar" aria-label="Mức kiên nhẫn" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"><i style="width:100%"></i></div>${state.drink?.order===o.id?'<button data-goto="brew">Đang pha ly này →</button>':btn('Nhận đơn & pha','start',{id:o.id})}</article>`;}
function workspaceKey(){
 if(tab==='brew')return JSON.stringify([tab,state.drink,!!orderOf(),state.practice.brew,state.practice.shake,state.paused,!!state.mini]);
 if(tab==='garden')return JSON.stringify([tab,state.garden.map(p=>p&&[p.seed,p.watered,p.growth>=90])]);
 if(tab==='stock')return JSON.stringify([tab,state.stock,capacity(state),balance,state.tasks[state.day+':rescue']]);
 if(tab==='decorate')return JSON.stringify([tab,state.upgrades,state.decor,state.day]);
 return JSON.stringify([tab,state.day,state.tutorial,state.tasks,state.paused,!!state.mini]);
}
function updateGardenProgress(){
 if(tab!=='garden')return;
 state.garden.forEach((p,i)=>{if(!p)return;const percent=Math.round(p.growth/90*100),label=document.querySelector(`[data-growth-label="${i}"]`),bar=document.querySelector(`[data-growth-bar="${i}"]`);if(label)label.textContent=INGREDIENTS[p.seed]+' · '+percent+'%';if(bar)bar.style.width=percent+'%';});
}
function renderWorkspace(){const w=$('workspace'),key=workspaceKey();if(key===lastWorkspaceKey){updateGardenProgress();return;}if(w.contains(document.activeElement)&&document.activeElement.tagName==='SELECT')return;lastWorkspaceKey=key;const seedValues=Object.fromEntries([...w.querySelectorAll('select[id^=seed-]')].map(e=>[e.id,e.value]));
 if(tab==='counter'){w.innerHTML=`<div class="row" style="justify-content:space-between"><div><h2>Một ngày ở góc nhỏ</h2><p>${esc(state.tutorial<3?['Chuẩn bị menu, rồi mở cửa đón khách.','Chọn một khách để nhận đơn.','Làm theo các bước trên bàn pha chế.','Bạn đã sẵn sàng!'][state.tutorial]:state.message||'Pha một ly trà ngon, lắng nghe một câu chuyện nhỏ.')}</p></div><button id="recipeBook">Sổ công thức & menu</button></div><div class="row mini-options">${Object.entries(MINI).map(([id,name])=>`<button data-mini="${id}">${name}${state.tasks[state.day+':'+id]?' · luyện tập':''}</button>`).join('')}</div><p>Mỗi ngày kéo dài 7 phút, có thể kết ngày từ phút thứ 6. Hoạt động nhỏ tạm dừng thời gian phục vụ.</p>`;$('recipeBook').onclick=showRecipes;}
 if(tab==='brew'){
 const d=state.drink,o=orderOf(),r=recipeOf();if(!d){w.innerHTML='<h2>Bàn pha chế</h2><p>Chọn một đơn hàng từ danh sách khách để lấy ly và chuẩn bị nguyên liệu. Chúng chỉ bị trừ một lần khi nhận pha.</p>';}
 else{const steps=['Chọn ly','Chọn và ủ trà','Thêm sữa','Chọn mức đường','Thêm đá','Thêm thành phần / topping','Lắc hoặc khuấy','Đóng nắp','Giao khách'];let choices='';const choice=(label,kind,value)=>btn(label,'step',{kind,value});
 if(d.step===0)choices=choice('Lấy ly sạch','cup',true);
 if(d.step===1)choices=['black','green','jasmine'].map(id=>choice(INGREDIENTS[id],'tea',id)).join('');
 if(d.step===2)choices=choice('Thêm sữa','milk',true)+choice('Không sữa','milk',false);
 if(d.step===3)choices=[0,30,50,70,100].map(n=>choice(n+'%','sugar',n)).join('');
 if(d.step===4)choices=['Không đá','Ít đá','Bình thường'].map((name,i)=>choice(name,'ice',i)).join('');
 if(d.step===5)choices=[['none','Không thêm'],['pearl','Trân châu'],['syrup','Syrup đào'],['lemon','Chanh']].map(([id,name])=>choice(name,'topping',id)).join('');
 if(d.step===6)choices=choice(r.milk?'Lắc tiêu chuẩn':'Khuấy tiêu chuẩn','mix',true);
 if(d.step===7)choices=choice('Dập nắp và cắm ống hút','lid',true);
 if(d.step===8)choices=btn('Giao món cho khách','serve',{},'primary');
 w.innerHTML=`<div class="brew-layout"><div class="cup-large">${cupSvg(r.id,Math.min(1,d.step/7))}</div><div><span class="step-label">BƯỚC ${Math.min(8,d.step+1)} / 8</span><h2>${steps[d.step]}</h2><div class="progress"><span style="width:${d.step/8*100}%"></span></div><div class="choices">${choices}</div>${d.step===1?'<button data-mini="brew">Thử ủ trà thủ công</button>':''}${d.step===6?'<button data-mini="shake">Lắc theo nhịp</button>':''}<div class="row">${(state.practice.brew||0)>=3&&(state.practice.shake||0)>=3?btn('Pha nhanh tiêu chuẩn','quick'):''}${btn('Hủy ly · mất nguyên liệu','discard',{},'danger')}<button id="pin">${pinned?'Ẩn':'Ghim'} công thức</button></div></div><div class="recipe-pin">${pinned?`<b>${r.name}</b><p>${o?`${PEOPLE[o.person].name} · ${o.sugar}% đường · ${['không đá','ít đá','đá thường'][o.ice]}`:'Khách đã rời quán — hãy hủy ly.'}</p><p>${INGREDIENTS[r.tea]} · ${r.milk?'Có sữa':'Không sữa'} · ${r.topping==='none'?'Không topping':INGREDIENTS[r.topping]}</p><p>${r.steps.join(' → ')}</p><small>Đã lấy nguyên liệu. Không hoàn lại khi hủy ly.</small>`:''}</div></div>`;$('pin').onclick=()=>{pinned=!pinned;lastWorkspaceKey='';renderWorkspace();};}
 }
 if(tab==='garden'){w.innerHTML=`<h2>Mảnh vườn bên cửa sổ</h2><p>Gieo hạt miễn phí, tưới một lần. Cây lớn sau 90 giây trong lúc quán mở; không héo khi bạn rời game. Mỗi lần thu được 4 phần nguyên liệu.</p><div class="cards">${state.garden.map((p,i)=>`<div class="card"><h3>Chậu ${i+1}</h3>${p?`<svg viewBox="0 0 80 90" aria-hidden="true"><path d="M20 57H60L54 86H26Z" fill="#bc947b"/><path d="M40 58V${55-p.growth/3}" stroke="#71865a" stroke-width="3"/><ellipse cx="30" cy="${48-p.growth/4}" rx="13" ry="7" fill="#91a777"/><ellipse cx="49" cy="${44-p.growth/3}" rx="12" ry="7" fill="#a6b887"/></svg><p data-growth-label="${i}">${INGREDIENTS[p.seed]} · ${Math.round(p.growth/90*100)}%</p><div class="progress"><span data-growth-bar="${i}" style="width:${p.growth/90*100}%"></span></div>${!p.watered?btn('Tưới nước','water',{slot:i}):p.growth>=90?btn('Thu hoạch +4','harvest',{slot:i}):'<p>Đã tưới · đang lớn</p>'}`:`<p>Đất mềm đang đợi một mầm xanh.</p><select id="seed-${i}" aria-label="Hạt giống chậu ${i+1}">${['black','green','jasmine','mint','lemon'].map(k=>`<option value="${k}">${INGREDIENTS[k]}</option>`).join('')}</select><button data-plant="${i}">Gieo hạt</button>`}</div>`).join('')}</div>`;w.querySelectorAll('[data-plant]').forEach(b=>b.onclick=()=>send('plant',{slot:Number(b.dataset.plant),seed:$('seed-'+b.dataset.plant).value}));}
 if(tab==='stock'){w.innerHTML=`<h2>Kho nguyên liệu</h2>${balance<4&&['cup','black','milk','sugar'].some(k=>state.stock[k]<1)&&!state.tasks[state.day+':rescue']?btn('Nhận gói hỗ trợ từ hàng xóm','rescue'):''}<p>Sức chứa: ${capacity(state)} phần mỗi loại. Giá 1 công đức = ${INGREDIENTS_PER_MERIT} phần nguyên liệu. Giá vốn được ghi khi pha; mua hàng chỉ ghi dòng tiền, không trừ giá vốn thêm lần nữa.</p><div class="cards">${Object.entries(INGREDIENTS).map(([id,name])=>`<div class="card"><h3>${name}</h3><p class="${state.stock[id]<4?'danger':''}">${state.stock[id]} / ${capacity(state)} phần ${state.stock[id]<4?'· sắp hết':''}</p>${[5,10].map(amount=>btn('Mua '+amount+' · '+amount/INGREDIENTS_PER_MERIT+' công đức','buy',{item:id,amount},'',state.stock[id]+amount>capacity(state)||balance<amount/INGREDIENTS_PER_MERIT)).join('')}</div>`).join('')}</div>`;}
 if(tab==='decorate'){w.innerHTML=`<h2>Sắm sửa cho góc nhỏ</h2><p>Đầu tư bằng ví công đức chung. Tối đa 3 cấp mỗi thiết bị. Đồ đã mua xuất hiện ngay trong quán.</p><div class="cards">${Object.entries(UPGRADES).map(([id,u])=>`<div class="card"><h3>${u.name}</h3><p>Cấp ${state.upgrades[id]||0}/3 · ${({brewer:'Mỗi cấp +3 chất lượng',sealer:'Mỗi cấp rút ngắn thời gian pha',fridge:'Mỗi cấp +20 sức chứa',shelf:'Mỗi cấp +10 sức chứa',seats:'Mỗi cấp +1 chỗ khách',pots:'Mỗi cấp +1 ô trồng'})[id]}</p>${(state.upgrades[id]||0)<3?btn(`Nâng cấp · ${u.cost*(1+(state.upgrades[id]||0))} công đức`,'upgrade',{id}):'<p>Đã nâng tối đa</p>'}</div>`).join('')}${Object.entries(DECOR).map(([id,d])=>`<div class="card"><h3>${d.name}</h3><p>Mở từ ngày ${id==='cat'?5:1} · làm quán ấm cúng hơn</p>${state.decor.includes(id)?'<p class="unlock">Đã bày trong quán</p>':btn(`Mua · ${d.cost} công đức`,'decor',{id})}</div>`).join('')}</div>`;}
 for(const [id,value]of Object.entries(seedValues)){const e=$(id);if(e)e.value=value;}bind(w);const drop=w.querySelector('.cup-large');if(drop){drop.ondragover=e=>e.preventDefault();drop.ondrop=e=>{e.preventDefault();try{const d=JSON.parse(e.dataTransfer.getData('text/tea-action'));if(d.action==='step')send('step',d.props);}catch{}};drop.title='Kéo lựa chọn vào ly hoặc chạm nút để pha';}
}
async function showModal(title,html,hideScrollbar=false){if(!state||$('modal').open)return;modalPaused=state.open&&!state.paused&&!state.mini;if(modalPaused&&!(await send('pause')))return;$('modal').classList.toggle('hide-scrollbar',hideScrollbar);$('modalTitle').textContent=title;$('modalBody').innerHTML=html;$('modal').showModal();return true;}
async function closeModal(){if(miniCleanup){miniCleanup();miniCleanup=null;await send('miniEnd',{cancel:true});}$('modal').close();$('modal').classList.remove('hide-scrollbar');if(modalPaused&&state.paused)await send('pause');modalPaused=false;}
let guideIndex=0;
function renderGuide(){
 $('modalBody').innerHTML=guideHtml(guideIndex);
 $('modalBody').querySelectorAll('[data-guide-tab]').forEach(b=>b.onclick=()=>{guideIndex=Number(b.dataset.guideTab);renderGuide();});
 $('guidePrevious').onclick=()=>{guideIndex=Math.max(0,guideIndex-1);renderGuide();};
 if($('guideNext'))$('guideNext').onclick=()=>{guideIndex=Math.min(GUIDE_SECTIONS.length-1,guideIndex+1);renderGuide();};
 if($('guideDone'))$('guideDone').onclick=closeModal;
 $('modal').scrollTop=0;
}
async function showHelp(){
 if(!state||$('modal').open)return;
 if(!(await showModal('Hướng dẫn chơi Mebi Trà','',true)))return;
 guideIndex=0;renderGuide();
 try{localStorage.setItem('mebi-tea-guide-seen-v1','1');}catch{}
}
$('help').onclick=showHelp;
$('closeModal').onclick=closeModal;$('modal').addEventListener('cancel',e=>{e.preventDefault();closeModal();});
async function showRecipes(){await showModal('Sổ công thức & menu',`<p>Chọn món bán trước khi mở cửa. Mỗi món có giá vốn, thành phần và các bước pha riêng.</p><div class="cards">${RECIPES.map(r=>`<div class="card">${cupSvg(r.id)}<h3>${r.name}</h3><p>${r.price} công đức · giá vốn ${costOf(r).toLocaleString('vi-VN')}</p><p>${Object.entries(r.ingredients).map(([k,n])=>INGREDIENTS[k]+' ×'+n).join(', ')}</p><p>${r.steps.join(' → ')}</p><label><input type="checkbox" name="menu" value="${r.id}" ${state.menu.includes(r.id)?'checked':''} ${r.day>state.day||state.open?'disabled':''}> ${r.day>state.day?'Mở ngày '+r.day:'Có trong menu'}</label></div>`).join('')}</div><p><button id="saveMenu" ${state.open?'disabled':''}>Lưu menu</button></p>`);if($('saveMenu'))$('saveMenu').onclick=async()=>{await send('menu',{menu:[...document.querySelectorAll('input[name=menu]:checked')].map(e=>e.value)});};}
$('report').onclick=()=>showModal('Sổ thu chi & những người bạn',`<p>Ngày ${state.day} · ${state.report.served} ly · ${state.report.lost} khách rời quán</p><table><tr><td>Doanh thu bán hàng</td><td>${state.report.sales} công đức</td></tr><tr><td>Tip</td><td>${state.report.tips}</td></tr><tr><td>Giá vốn đã dùng</td><td>${state.report.cost.toLocaleString('vi-VN')}</td></tr><tr><td>Lợi nhuận bán hàng</td><td>${(Math.round((state.report.sales+state.report.tips-state.report.cost)*INGREDIENTS_PER_MERIT)/INGREDIENTS_PER_MERIT).toLocaleString('vi-VN')}</td></tr><tr><td>Chi mua hàng / đầu tư</td><td>${state.report.purchases}</td></tr><tr><td>Dòng tiền hôm nay</td><td>${state.report.sales+state.report.tips-state.report.purchases}</td></tr></table><h3>Mười ngày của góc nhỏ</h3>${DAYS.map((name,i)=>`<p class="${state.day>i?'unlock':''}">${state.day>i?'✓':'○'} Ngày ${i+1}: ${name}${i===1?' · mở trà sữa lài':i===2?' · mở trà chanh':i===3?' · mở matcha latte':i===4?' · mèo cửa sổ':i===5?' · mở trà đào':''}</p>`).join('')}<h3>Khách quen</h3>${PEOPLE.map((p,i)=>`<article class="customer-entry"><p class="customer-meta"><b>${p.name}</b> · ${p.group} · thân thiết ${state.friends[i]||0}</p><blockquote class="story">${esc((state.friends[i]||0)>=3?p.line+' Cảm ơn bạn đã nhớ món mình thích.':p.line)}</blockquote></article>`).join('')}<h3>Những ngày đã qua</h3><table>${state.history.map(h=>`<tr><td>Ngày ${h.day}</td><td>${h.served} ly</td><td>Lợi nhuận ${h.profit.toLocaleString('vi-VN',{maximumFractionDigits:1})}</td></tr>`).join('')}</table>`,true);
$('settings').onclick=async()=>{await showModal('Nhịp chơi của bạn',`<label class="checkline">Tốc độ <select id="speed">${[.5,1,2].map(n=>`<option value="${n}" ${state.speed===n?'selected':''}>${n}×</option>`).join('')}</select></label><label class="checkline"><input type="checkbox" id="relaxed" ${state.relaxed?'checked':''}> Chế độ thư giãn: khách chờ lâu, vùng nhịp rộng hơn</label><label class="checkline"><input type="checkbox" id="muted" ${muted?'':'checked'}> Nhạc nền & âm thanh</label><label class="checkline">Âm lượng <input id="volume" type="range" min="0" max=".6" step=".01" value="${volume}"></label><label class="checkline"><input id="reduce" type="checkbox" ${reduce?'checked':''}> Giảm chuyển động</label><button id="saveSettings">Áp dụng</button><hr><p>Tiến trình và ví lưu trên server theo cookie công đức. Xuất bản lưu JSON có mã xác nhận server. Có thể khôi phục khi chưa phát sinh thay đổi tiền, nguyên liệu hoặc phần thưởng sau lần xuất; không thể nhập bản của ví khác.</p><div class="row"><button id="export">Xuất JSON</button><label>Nhập JSON <input type="file" id="import" accept="application/json"></label><button id="reset" class="danger">Chơi lại câu chuyện</button></div>`);
 $('saveSettings').onclick=async()=>{muted=!$('muted').checked;volume=Number($('volume').value);reduce=$('reduce').checked;soundSettings();await send('settings',{speed:Number($('speed').value),relaxed:$('relaxed').checked});};
 $('export').onclick=async()=>{if(!(await send('export'))||!lastArchive)return;const blob=new Blob([JSON.stringify(lastArchive,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='mebi-tra-ngay-'+state.day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>200000)throw Error('Tệp quá lớn.');const data=JSON.parse(await file.text());await load();if(data.game!=='goc-tra-nho'||data.version!==1||typeof data.token!=='string')throw Error('Tệp không phải bản lưu Mebi Trà.');if(await send('import',{token:data.token}))toast('Đã khôi phục bản lưu được server xác nhận.');}catch(error){toast(error.message);}};
 $('reset').onclick=async()=>{if(confirm('Bắt đầu lại câu chuyện? Danh tiếng, trang trí và nâng cấp sẽ được đặt lại. Ví và nguyên liệu không được cấp lại.')){await send('reset');modalPaused=false;await closeModal();}};
};
async function startMini(kind){if(state.mini)return;if(!(await send('miniStart',{kind})))return;modalPaused=false;$('modalTitle').textContent=MINI[kind];$('modalBody').innerHTML='<div id="miniContent"></div>';$('modal').showModal();miniCleanup=launchMini(kind,$('miniContent'),{relaxed:state.relaxed,tea:recipeOf()?.tea||'black',onDone:async score=>{if(await send('miniEnd',{score})){miniCleanup?.();miniCleanup=null;$('modalBody').innerHTML=`<h3>${score>=70?'Một mẻ thật đẹp!':'Thêm một chút luyện tập nhé.'}</h3><p>Kết quả ${score}/100. ${esc(state.message)}</p><div class="row"><button id="miniAgain">Chơi lại</button><button id="miniClose">Về quán</button></div>`;$('miniAgain').onclick=async()=>{$('modal').close();await startMini(kind);};$('miniClose').onclick=closeModal;return true;}return false;}});}
document.querySelectorAll('[data-owner]').forEach(b=>b.onclick=()=>send('owner',{gender:b.dataset.owner}));
$('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();$('workspace').scrollTop=0;});$('open').onclick=()=>send('open');$('pause').onclick=()=>send('pause');$('end').onclick=async()=>{if(confirm('Kết ngày và chuyển sang ngày mới? Đơn và ly chưa giao sẽ kết thúc.')){if(await send('end'))$('report').click();}};
$('scene').onclick=e=>{if(!state)return;if(isServiceActionBlocked(state,{action:'start'})){toast('Nhấn Tiếp tục trước khi nhận đơn và pha món.');return;}const r=$('scene').getBoundingClientRect(),x=(e.clientX-r.left)/r.width*1000,y=(e.clientY-r.top)/r.height*580,seats=[[190,366],[359,405],[100,454],[410,475],[240,485]];state?.orders.forEach((o,i)=>{if(Math.abs(x-seats[i][0])<45&&Math.abs(y-seats[i][1])<70){if(state.drink?.order===o.id){tab='brew';render();}else send('start',{id:o.id}).then(ok=>{if(ok){tab='brew';render();}});}});};
let frame=0;function animate(){if(state&&!document.hidden&&++frame%3===0)drawShop($('scene'),state,state.drink?.order,reduce);requestAnimationFrame(animate);}requestAnimationFrame(animate);
setInterval(()=>{if(state&&!busy&&!document.hidden&&state.open&&!state.paused&&!state.mini&&!$('modal').open)send('tick');},2000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)load().catch(error=>toast(error.message));});
load().then(async data=>{
 if(!data)return;
 if(state.mini){await send('miniEnd',{cancel:true});toast('Đã trở về quán. Hoạt động dở dang không nhận thưởng.');return;}
 let seen=false;try{seen=localStorage.getItem('mebi-tea-guide-seen-v1')==='1';}catch{}
 if(!seen&&state.tutorial===0&&!state.open)await showHelp();
}).catch(error=>{toast(error.message);$('saveStatus').textContent='Không kết nối được · Tải lại trang để thử lại';});
