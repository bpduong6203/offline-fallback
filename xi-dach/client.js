import {formatMerit,RULES} from './rules.js';
const $=id=>document.getElementById(id), avatars=['🐯','🐼','🦊','🐸','🐱','🐻','🐰','🐧'];
const esc=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actionId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
const storage={get(key){try{return localStorage.getItem(key);}catch{return null;}},set(key,value){try{localStorage.setItem(key,value);}catch{}}};
let avatar=Number(storage.get('xidach.avatar')||0),ws,state,selfId,room='',reconnectTimer,toastTimer,retry=0,connected=false,offset=0,sound=storage.get('xidach.sound')==='on',audio,lastPhase='';
let reduce=storage.get('xidach.reduce')==='on'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const seenCards=new Map();let shownRound=-1,shownResult='';
let meritLoaded=false,meritRefreshing=false,meritRefreshAgain=false,lastWalletState='';
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,5000);}
function renderMerit(balance){
  if(!Number.isSafeInteger(balance)||balance<0)return;
  $('meritBalance').textContent=`Công đức: ${balance.toLocaleString('vi-VN')}`;

  if(state)render();
}
window.addEventListener('mebi-merit-change',event=>renderMerit(event.detail));
async function initMerit(){
  try{
    if(!window.MebiMerit)throw new Error('Merit API unavailable');
    await window.MebiMerit.ready;
    meritLoaded=true;
    renderMerit(window.MebiMerit.get());
  }catch{
    $('meritBalance').textContent='Công đức: Không tải được';
    toast('Không tải được công đức. Vui lòng tải lại trang để thử lại.');
  }
}
initMerit();
async function refreshMerit(){
  if(!meritLoaded)return;
  if(meritRefreshing){meritRefreshAgain=true;return;}
  meritRefreshing=true;
  try{await window.MebiMerit.change(0);}
  catch{toast('Không tải được số dư công đức mới nhất. Vui lòng tải lại trang.');}
  finally{meritRefreshing=false;if(meritRefreshAgain){meritRefreshAgain=false;refreshMerit();}}
}
window.addEventListener('focus',refreshMerit);
function beep(){if(!sound)return;try{audio ||=new AudioContext();const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.frequency.value=520;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);o.start();o.stop(audio.currentTime+.12);}catch{}}
function preferences(){$('sound').textContent=`Âm thanh: ${sound?'Bật':'Tắt'}`;$('sound').setAttribute('aria-pressed',String(sound));$('motion').textContent=`Giảm chuyển động: ${reduce?'Bật':'Tắt'}`;$('motion').setAttribute('aria-pressed',String(reduce));document.body.classList.toggle('reduce',reduce);}
$('sound').onclick=()=>{sound=!sound;storage.set('xidach.sound',sound?'on':'off');preferences();beep();};$('motion').onclick=()=>{reduce=!reduce;storage.set('xidach.reduce',reduce?'on':'off');preferences();};preferences();
$('rulesButton').onclick=()=>$('rules').showModal();$('closeRules').onclick=()=>$('rules').close();
function renderAvatars(){$('avatars').innerHTML=avatars.map((a,i)=>`<button type="button" data-avatar="${i}" class="${i===avatar?'selected':''}" aria-label="Avatar ${a}" aria-pressed="${i===avatar}">${a}</button>`).join('');}
$('avatars').onclick=e=>{const b=e.target.closest('[data-avatar]');if(b){avatar=Number(b.dataset.avatar);storage.set('xidach.avatar',avatar);renderAvatars();}};renderAvatars();
$('name').value=storage.get('xidach.name')||'';
const linkedRoom=storage.get('xidach.merit.room');
function tokenFor(code){return storage.get('xidach.merit.token.'+code);}
function connect(code,create=false){
  clearTimeout(reconnectTimer);room=code;connected=false;$('connection').textContent='Đang kết nối…';$('entryError').textContent='';
  $('joinButton').disabled=true;
  ws=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/__game/xi-dach/ws?room=${code}`);
  const socket=ws;
  socket.onopen=()=>{if(socket!==ws)return;socket.send(JSON.stringify({type:'hello',name:$('name').value.trim(),avatar,create,token:tokenFor(code)||undefined}));};
  socket.onmessage=event=>{if(socket!==ws)return;let m;try{m=JSON.parse(event.data);}catch{return;}
    if(m.type==='welcome'){selfId=m.id;storage.set('xidach.merit.token.'+code,m.token);storage.set('xidach.name',$('name').value.trim());connected=true;retry=0;$('connection').textContent='● Đã kết nối';$('entry').hidden=true;$('game').hidden=false;history.replaceState(null,'','/xi-dach');}
    if(m.type==='error'&&m.code==='SEAT_EXPIRED'){storage.set('xidach.merit.token.'+code,'');storage.set('xidach.merit.room','');selfId=null;state=null;$('entry').hidden=false;$('game').hidden=true;socket.close();}
    if(m.type==='error'){toast(m.message);refreshMerit();if(!selfId){$('entryError').textContent=m.message;$('joinButton').disabled=false;socket.close();}return;}
    if(m.type==='snapshot'&&selfId){state=m.state;offset=state.serverTime-Date.now();const me=state.players.find(p=>p.id===selfId),key=state.roundId+':'+me?.balance+':'+me?.bet;if(key!==lastWalletState){lastWalletState=key;refreshMerit();}render();if(state.phase!==lastPhase){beep();lastPhase=state.phase;}}
  };
  socket.onclose=()=>{if(socket!==ws)return;connected=false;$('connection').textContent=selfId?'Mất kết nối · Đang thử lại…':'Chưa kết nối';$('joinButton').disabled=false;if(state)render();if(selfId){reconnectTimer=setTimeout(()=>connect(code),Math.min(5000,700*++retry));}else if(!$('entryError').textContent)$('entryError').textContent='Không thể kết nối phòng. Vui lòng thử lại.';};
  socket.onerror=()=>{};
}
function validName(){if(!$('name').reportValidity())return false;return !!$('name').value.trim();}
$('entryForm').onsubmit=async e=>{
  e.preventDefault();if(!validName())return;$('joinButton').disabled=true;
  try{await window.MebiMerit.ready;const response=await fetch('/__game/xi-dach/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('name').value.trim(),avatar})});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'Không thể vào bàn.');
    storage.set('xidach.merit.room',result.room);storage.set('xidach.merit.token.'+result.room,result.token);connect(result.room);
  }catch(error){$('entryError').textContent=error.message;$('joinButton').disabled=false;}
};
if(linkedRoom&&tokenFor(linkedRoom)&&window.MebiMerit)window.MebiMerit.ready.then(()=>connect(linkedRoom)).catch(()=>{});
function act(type,extra={}){if(!connected||!state||ws?.readyState!==1){toast('Đang kết nối lại, vui lòng chờ.');return;}ws.send(JSON.stringify({roomId:room,roundId:state.roundId,actionId:actionId(),type,...extra}));}
function cards(player){
  const key=player.id||'dealer',previous=seenCards.get(key)||[],list=player.cards||Array.from({length:player.count},()=>null);
  const seat=key==='dealer'?state.players.length:state.players.findIndex(p=>p.id===key);
  const html=list.map((c,i)=>{
    const value=c?c.rank+c.suit:'back',effect=previous[i]===undefined?'incoming':previous[i]!==value?'flipped':'';
    const animation=`style="animation:none" data-effect="${effect}" data-delay="${state.phase==='DEALING'?(i*9+seat)*40:0}"`;
    return c?`<div class="card ${['♥','♦'].includes(c.suit)?'red':''}" ${animation} aria-label="${({1:'A',11:'J',12:'Q',13:'K'}[c.rank]||c.rank)+' '+c.suit}"><span>${{1:'A',11:'J',12:'Q',13:'K'}[c.rank]||c.rank}</span><small>${c.suit}</small></div>`:`<div class="card back" ${animation} aria-label="Bài úp">♠</div>`;
  }).join('');
  seenCards.set(key,list.map(c=>c?c.rank+c.suit:'back'));return `<div class="cards">${html}</div>`;
}
function animateCards(){
  if(reduce||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const table=document.querySelector('.felt').getBoundingClientRect();
  for(const card of document.querySelectorAll('[data-effect="incoming"]')){
    const rect=card.getBoundingClientRect();
    card.animate([{transform:`translate(${table.left+table.width/2-rect.left-rect.width/2}px,${table.top+table.height/2-rect.top-rect.height/2}px) rotate(-12deg)`,opacity:0},{transform:'none',opacity:1}],{duration:320,delay:Number(card.dataset.delay),fill:'backwards',easing:'ease-out'});
  }
  for(const card of document.querySelectorAll('[data-effect="flipped"]'))card.animate([{transform:'rotateY(90deg)'},{transform:'rotateY(0)'}],{duration:300,easing:'ease-out'});
  const resultKey=state.roundId+':'+state.results.length;
  if(state.results.length&&shownResult!==resultKey){shownResult=resultKey;for(const delta of document.querySelectorAll('#results .delta'))delta.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:400});}
}
function hand(h){return h?`<div class="hand-label ${h.kind>=2?'special':''}">${h.name} · ${h.total} điểm bài</div>`:'';}
function resultText(r){return r.result===1?`Thắng +${formatMerit(r.delta)}`:r.result===-1?`Thua −${formatMerit(-r.delta)}`:'Hòa · Hoàn cược';}
function results(rows,dealer){return rows.length?rows.map(r=>`<div class="result-row"><span class="result-name">${esc(r.name)}</span><small>${r.hand.name} · ${r.hand.total} điểm bài<br>Nhà cái: ${dealer?.name||''} · ${dealer?.total??''} điểm bài<br>Cược ${formatMerit(r.bet)}</small><span class="delta ${r.result===1?'win':r.result===-1?'loss':'tie'}">${resultText(r)}</span></div>`).join(''):'<p class="fine">Kết quả sẽ xuất hiện sau khi so bài.</p>';}
const phases={READY_END:'Tất cả đã xong · So bài sau',LOBBY:'Chờ mở bàn',BETTING:'Mời bạn đặt cược',DEALING:'Đang chia bài',PLAYER_TURNS:'Lượt người chơi',DEALER_TURN:'Nhà cái đang rút bài',SHOWDOWN:'Cùng so bài',SETTLEMENT:'Đang quyết toán',ROUND_END:'Ván đã kết thúc'};
const betInput=$('betAmount');
Object.assign(betInput,{min:RULES.minBet,max:RULES.maxBet,step:RULES.betUnit,value:RULES.minBet});
const quick=document.querySelector('.quick');
for(const n of [10,20,50,100,500]){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.bet=n;
  button.textContent=n;
  button.onclick=()=>{betInput.value=n;updateBet();};
  quick.append(button);
}
function available(){
  return meritLoaded?(window.MebiMerit.getWagerable?.()??window.MebiMerit.get()):0;
}
function updateBet(){
  const me=state?.players.find(p=>p.id===selfId);
  if(!me)return;
  const amount=betInput.valueAsNumber,limit=available()+me.bet;
  for(const b of quick.children){
    const n=Number(b.dataset.bet);
    b.disabled=!connected||n>limit;
    b.classList.toggle('selected',amount===n);
    b.setAttribute('aria-pressed',String(amount===n));
  }
  const same=me.bet>0&&amount===me.bet;
  const label=same?'Đã cược':me.bet?'Đổi cược':'Đặt cược';
  $('confirmBet').textContent=label+(betInput.validity.valid?' '+amount.toLocaleString('vi-VN'):'');
  $('confirmBet').disabled=!connected||!meritLoaded||same;
  $('cancelBet').disabled=!connected||!me.bet;
}
betInput.oninput=updateBet;
$('betForm').onsubmit=e=>{
  e.preventDefault();
  const me=state?.players.find(p=>p.id===selfId);
  if(!me||state.phase!=='BETTING'||$('confirmBet').disabled)return;
  const amount=betInput.valueAsNumber;
  if(amount>available()+me.bet){toast('Không đủ công đức');return;}
  act('bet',{amount});
};
const dock=document.querySelector('.action-dock');
new ResizeObserver(()=>{
  $('game').style.setProperty('--dock-height',dock.offsetHeight+'px');
}).observe(dock);
let lastTurnControls='';
function render(){
  const s=state,me=s.players.find(p=>p.id===selfId);if(!me)return;const host=s.hostId===selfId,myTurn=s.turnId===selfId&&s.phase==='PLAYER_TURNS';
  if(shownRound!==s.roundId){seenCards.clear();shownRound=s.roundId;}
  $('roomLabel').textContent=room;$('playerCount').textContent=`Người chơi: ${s.players.length}/8`;$('roundLabel').textContent=`Ván ${s.roundId||'—'} · ${host?'Bạn là chủ phòng':(s.players.find(p=>p.id===s.hostId)?.name||'')+' là chủ phòng'}`;
  $('fund').textContent=formatMerit(s.fund);$('reserved').textContent=`Đang giữ: ${formatMerit(s.reserved)} từ quỹ bot`;
  $('phaseLabel').textContent=myTurn?'Đến lượt bạn':s.phase==='BETTING'&&me.bet?'Đã đặt cược':phases[s.phase];$('phaseHelp').textContent=s.phase==='PLAYER_TURNS'&&!myTurn?`Đang chờ ${s.players.find(p=>p.id===s.turnId)?.name||'người chơi'}`:s.phase==='BETTING'?(me.bet?'Bạn có thể đổi hoặc hủy trước khi chia bài.':'Chọn mức cược rồi nhấn Đặt cược để tham gia.'):s.phase==='LOBBY'?'Chủ phòng mở đặt cược khi mọi người sẵn sàng.':s.phase==='ROUND_END'?'Ván tiếp theo sẽ mở sau ít giây.':myTurn?(me.hand.total<16?'Dưới 16 điểm, bạn cần rút thêm.':'Rút thêm hoặc dằn để giữ điểm.'):s.phase==='DEALER_TURN'?'Bot rút dưới 17 · Dằn từ 17.':'';
  $('dealer').innerHTML=`<span class="bot-icon" aria-hidden="true">🤖</span><div class="name">Nhà cái · Bot</div>${cards(s.dealer)}${hand(s.dealer.hand)}`;
  const index=s.players.findIndex(p=>p.id===selfId),rotated=[...s.players.slice(index+1),...s.players.slice(0,index)];
  $('opponents').innerHTML=rotated.map(p=>`<div class="seat ${p.id===s.turnId?'active':''}"><div class="avatar">${avatars[p.avatar]}</div><div class="name" title="${esc(p.name)}">${esc(p.name)}${p.id===s.hostId?' ♛':''}</div><div class="muted">${p.online?'Đang ở bàn':'Mất kết nối'} · ${p.count} lá</div>${p.count?cards(p):''}${hand(p.hand)}<div class="money">${p.bet?'Cược '+formatMerit(p.bet):s.phase==='BETTING'?'Chưa cược':p.participating?'Đã quyết toán':'Chờ ván tiếp'}</div></div>`).join('');
  $('self').classList.toggle('active',myTurn);$('self').innerHTML=`<div class="name">${avatars[me.avatar]} ${esc(me.name)} · Bạn${host?' ♛':''}</div>${cards(me)}${hand(me.hand)}${me.hand?.totals.length>1?`<div class="fine">Các tổng A: ${me.hand.totals.join(' / ')}</div>`:''}${!me.participating&&!['LOBBY','BETTING'].includes(s.phase)?'<div class="fine">Bạn sẽ tham gia từ ván tiếp theo.</div>':''}`;
  $('available').textContent=available().toLocaleString('vi-VN');
  $('wager').textContent=me.bet.toLocaleString('vi-VN');
  $('betForm').hidden=s.phase!=='BETTING';
  const result=s.results.find(r=>r.id===selfId);
  let content='';
  if(s.phase==='BETTING')updateBet();
  else if(result)content=`<strong class="delta ${result.result===1?'win':result.result===-1?'loss':'tie'}">${resultText(result)}</strong>`;
  else if(myTurn)content+=`<div class="play-actions"><button data-action="hit" class="primary" ${!connected||!meritLoaded?'disabled':''}>Rút bài</button><button data-action="stand" class="secondary" ${!connected||me.hand.total<16?'disabled':''}>Dằn</button></div>${me.hand.total<16?'<p class="fine">Cần ít nhất 16 điểm bài mới được dằn.</p>':''}`;
  else if(s.phase==='PLAYER_TURNS')content=`<div class="muted">${esc($('phaseHelp').textContent)}</div>`;
  if(lastTurnControls!==content){
    $('turnControls').innerHTML=content;
    lastTurnControls=content;
  }
  $('dockPhase').textContent=$('phaseLabel').textContent;
  $('results').innerHTML=results(s.results,s.dealer.hand);$('history').innerHTML=s.history.length?s.history.map(h=>`<details><summary>Ván ${h.roundId} · ${h.results.length} người chơi</summary>${results(h.results,h.dealer)}</details>`).join(''):'<p>Những ván đầu tiên đang chờ bạn.</p>';
  for(const b of document.querySelectorAll('[data-action]')){if(!connected)b.disabled=true;b.onclick=()=>act(b.dataset.action);}
  countdown();animateCards();

}
function countdown(){if(!state)return;const sec=Math.max(0,Math.ceil((state.deadline-Date.now()-offset)/1000));$('countdown').textContent=state.deadline?`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`:'';$('dockClock').textContent=$('countdown').textContent;$('dockClock').classList.toggle('urgent',!!state.deadline&&sec<=10);}
setInterval(countdown,250);
