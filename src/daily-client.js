import {dailyView} from './daily-view.js';

export const dailyClient='(()=>{const markup='+JSON.stringify(dailyView)+';'+String.raw`
if(window.top!==window.self)return;
const library=document.querySelector('#homeLibrary');
const home=library && !library.hidden && !new URLSearchParams(location.search).has('game');

const host=document.createElement('div');
const root=host.attachShadow({mode:'open'});
root.innerHTML=markup;
if(home)library.querySelector('.library-heading').append(host);
const $=selector=>root.querySelector(selector);
const dialog=$('dialog'),entry=$('#entry'),claim=$('#claim'),note=$('#note');
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
let counter,clock;
let state,busy=false,deadline=0,timer,closed='',generation=0;
const key=()=>state && 'daily.closed.'+state.userId;
function show(){
 if(dialog.open || !home)return;
 dialog.showModal();
 clock=setInterval(countdown,1000);
 if(motion())[...$('#cards').children].forEach((card,i)=>card.animate(
  [{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
  {duration:200,delay:45*i,fill:'backwards'}));
}
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>{
 clearInterval(clock);
 cancelAnimationFrame(counter);
 if(state)$('#wallet').textContent='🪷 '+state.balance.toLocaleString('vi-VN');
 if(state){
  closed=state.businessDate+state.userId;
  try{localStorage.setItem(key(),state.businessDate);}catch{}
 }
 root.querySelectorAll('*').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
};
root.addEventListener('keydown',e=>e.stopPropagation());
async function api(action){
 const response=await fetch('/api/daily-login/'+action,{method:action==='status'?'GET':'POST',
  cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000),
  headers:home?{}:{'X-Daily-Background':'1'}});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(data.error),{code:data.code||'API'});
 return data;
}
function render(s){
 const n=s.rewards.length,day=s.currentCycleDay;
 $('#content').hidden=$('details').hidden=false;
 $('#login').hidden=true;
 entry.classList.toggle('ready',s.canClaim);
 $('#wallet').textContent='🪷 '+s.balance.toLocaleString('vi-VN');
 $('#subtitle').textContent='Đăng nhập '+n+' ngày liên tiếp để nhận đến '+s.cycleTotalReward+' Công Đức!';
 $('#stats').innerHTML='<span>🔥 Chuỗi hiện tại: '+s.currentStreak+' ngày</span><span>🏆 Kỷ lục: '+s.longestStreak+' ngày</span>';
 $('#track span').textContent=day+'/'+n+' ngày 🎁';
 $('#track span').classList.toggle('active',s.bonusUnlocked);
 $('#fill').style.width=100*day/n+'%';
 const labels={CLAIMED:'✓ Đã nhận',AVAILABLE:'Hôm nay',LOCKED:'🔒 Chưa mở',MISSED:'Đã bỏ lỡ'};
 $('#cards').replaceChildren(...s.rewards.map(r=>{
  const card=document.createElement('button');
  card.className=r.status;
  card.disabled=busy||r.status!=='AVAILABLE';
  card.innerHTML='Ngày '+r.day+'<i>'+(r.day===n?'🎁':'🪷')+'</i><strong>+'+r.amount+'</strong><small>'+labels[r.status]+'</small>';
  card.onclick=collect;
  return card;
 }));
 $('#bonus em').textContent=s.bonusClaimed?'🎉':'🎁';
 $('#bonus').classList.toggle('active',s.bonusUnlocked);
 $('#bonus b').textContent='Quà chuỗi '+n+' ngày · +'+s.streakBonus+' Công Đức';
 $('#bonus span').textContent=s.bonusClaimed?'Đã nhận thưởng chuỗi '+n+' ngày!':s.bonusUnlocked?'Chúc mừng! Bạn đã hoàn thành chuỗi '+n+' ngày.':'Còn '+(n-day)+' ngày nữa để mở khóa phần thưởng!';
 claim.disabled=busy||!s.canClaim;
 claim.textContent=busy?'Đang nhận thưởng…':s.claimedToday?'Đã nhận thưởng hôm nay':(s.bonusUnlocked?'Nhận tất cả · ':'Nhận ')+s.totalClaimable+' Công Đức';
 $('#rules').textContent='Đăng nhập mỗi ngày để giữ chuỗi. Nhận quà một lần mỗi ngày, thêm '+s.streakBonus+' Công Đức khi nhận ngày '+n+'. Quà hết hạn lúc 00:00 giờ Việt Nam. Quên nhận vẫn giữ chuỗi. Bỏ một ngày đăng nhập hoặc qua ngày '+n+' sẽ bắt đầu lại từ ngày 1. Quà được cộng vào ví trên thiết bị nhận.';
 note.textContent=s.interrupted&&!s.claimedToday?'Chuỗi điểm danh đã gián đoạn. Cùng bắt đầu hành trình mới nhé!':'';
 countdown();
}
function countdown(){
 if(!state || !home)return;
 const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
 $('#time').textContent=state.claimedToday?'Phần thưởng tiếp theo sau '+new Date(left*1000).toISOString().slice(11,19):'';
}
function clearState(login){
 cancelAnimationFrame(counter);
 state=null;
 clearTimeout(timer);
 entry.classList.remove('ready');
 $('#wallet').textContent='';
 $('#content').hidden=$('details').hidden=true;
 $('#login').hidden=!login;
 note.textContent='';
}
async function sync(action='check-in',manual=false){
 if(busy)return;
 const version=++generation;
 try{
  const data=await api(action);
  if(version!==generation)return;
  if(!data.currentCycleDay)return sync();
  state=data;
  const delay=Date.parse(data.nextResetAt)-Date.parse(data.serverTime);
  deadline=performance.now()+delay;
  clearTimeout(timer);
  timer=setTimeout(()=>{if(!document.hidden)sync();},delay+250);
  if(!home)return;
  render(data);
  let dismissed=closed===data.businessDate+data.userId;
  try{dismissed ||= localStorage.getItem(key())===data.businessDate;}catch{}
  if(manual || (data.canClaim&&!dismissed&&!document.hidden&&!document.querySelector('dialog[open]')))show();
 }catch(e){
  if(version!==generation)return;
  clearState(e.code==='UNAUTHORIZED');
  if(e.code!=='UNAUTHORIZED')note.textContent=e.code?e.message:'Không thể kết nối. Vui lòng thử lại.';
  if(manual)show();
  if(e.code!=='UNAUTHORIZED')timer=setTimeout(()=>{if(!document.hidden)sync();},60000);
 }
}
function celebrate(data){
 note.textContent=(data.cycleCompleted?data.message+'\n+'+data.dailyReward+' điểm danh · +'+data.streakBonus+' thưởng chuỗi\n':'')+'+'+data.totalReward+' Công Đức';
 if(!motion()||!dialog.open)return;
 const start=performance.now();
 function count(now){
  const progress=Math.min(1,Math.max(0,(now-start)/700));
  $('#wallet').textContent='🪷 '+Math.round(data.balanceBefore+progress*data.totalReward).toLocaleString('vi-VN');
  if(progress<1)counter=requestAnimationFrame(count);
 }
 counter=requestAnimationFrame(count);
 if(data.cycleCompleted){
  $('#bonus em').textContent='🎉';
  $('#bonus').animate([{boxShadow:'0 0 0 #ffd78c'},{boxShadow:'0 0 32px #ffb84e'},{boxShadow:'none'}],1700);
 }
 const icon=$('#cards').children[data.cycleDay-1].querySelector('i');
 icon.animate([{transform:'scale(1)'},{transform:'scale(1.45)'},{transform:'scale(1)'}],550);
 note.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],450);
 const from=icon.getBoundingClientRect(),to=$('#wallet').getBoundingClientRect();
 for(let i=0;i<(data.cycleCompleted?12:3);i++){
  const petal=document.createElement('span');
  petal.textContent=i%2?'🪷':'✨';
  petal.style.cssText='position:absolute;pointer-events:none;left:50%;top:45%;font-size:22px';
  dialog.append(petal);
  const bounds=dialog.getBoundingClientRect();
  petal.style.left=from.x-bounds.x+'px';
  petal.style.top=from.y-bounds.y+dialog.scrollTop+'px';
  const x=to.x-from.x,y=to.y-from.y;
  const end=data.cycleCompleted?'translate('+(Math.random()*80-40)+'vw,45vh) rotate(210deg)':'translate('+x+'px,'+y+'px)';
  const a=petal.animate([{opacity:1},{transform:end,opacity:0}],{duration:data.cycleCompleted?1450:750,delay:i*32,fill:'backwards'});
  a.onfinish=a.oncancel=()=>petal.remove();
 }
}
async function collect(){
 if(busy||!state?.canClaim)return;
 if(performance.now()>=deadline)return sync();
 generation++;
 busy=true;
 render(state);
 let data,error;
 try{data=await api('claim');}catch(e){error=e;}
 busy=false;
 if(data){
  $('#wallet').textContent='🪷 '+data.balanceAfter.toLocaleString('vi-VN');
  window.dispatchEvent(new CustomEvent('mebi-merit-change',{detail:data.balanceAfter}));
  try{localStorage.setItem('daily.changed',crypto.randomUUID());}catch{}
 }
 await sync('status');
 if(data && state?.claimedToday)celebrate(data);
 else if(data)note.textContent=data.message+' Số dư sau khi nhận: '+data.balanceAfter+' Công Đức.';
 else if(error && !state?.claimedToday)note.textContent=error.code?error.message:'Không thể kết nối. Vui lòng thử lại.';
}
claim.onclick=collect;
entry.onclick=()=>sync('check-in',true);
$('#login').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget;
 try{
  const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
  if(!r.ok){note.textContent=(await r.json()).error;return;}
  form.reset();
  window.dispatchEvent(new CustomEvent('mebi-auth-change',{detail:{authenticated:true}}));
 }catch{note.textContent='Không thể kết nối. Vui lòng thử lại.';}
};
window.addEventListener('mebi-auth-change',e=>{
 generation++;
 if(e.detail?.authenticated)sync();
 else{clearState(true);dialog.close();}
});
window.addEventListener('storage',e=>{if(e.key==='daily.changed'&&home)sync('status');});
window.addEventListener('focus',()=>sync());
window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});

sync();
})();`;
