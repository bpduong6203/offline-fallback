(() => {
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('vi-VN');
  const wallet = window.MebiMerit;
  const gourd = `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 14Q30 4 42 3" fill="none" stroke="#77421a" stroke-width="4"/>
    <path fill="#469531" d="M32 10Q23 0 12 5Q17 17 32 10"/>
    <path fill="#e99e21" stroke="#9f4812" stroke-width="2" d="M32 10C20 10 16 21 23 30C1 42 14 61 32 61S63 42 41 30C48 21 44 10 32 10"/>
    <path fill="#ffdb59" d="M30 12C22 14 20 22 26 30C9 43 17 56 32 58C25 49 24 40 30 30Z"/>
    <path stroke="#b73c1c" stroke-width="5" d="M22 30H42"/>
  </svg>`;
  const faces = [['Nai','🦌'],['Bầu',gourd],['Gà','🐓'],['Cá','🐟'],['Cua','🦀'],['Tôm','🦐']];
  const rotations = [[0,0],[0,180],[0,-90],[0,90],[-90,0],[90,0]];
  const cubes = [0,1,2].map(() => {
    const tilt = document.createElement('div');
    tilt.className = 'tilt';
    tilt.innerHTML = '<div class="cube">' + faces.map(([,icon],i) => {
      const [x,y] = rotations[i];
      return `<i style="transform:rotateY(${-y}deg) rotateX(${-x}deg) translateZ(28px)">${icon}</i>`;
    }).join('') + '</div>';
    $('dice').append(tilt);
    return tilt.firstChild;
  });

  const bets = Array(6).fill(0), moves = [];
  const total = () => bets.reduce((a,b)=>a+b,0);
  let chip=10, table=null, socket, offset=0, connected=false, sending=false, timeout, errorUntil=0;
  const refresh=()=>wallet.change(0).catch(()=>message('Chưa cập nhật được ví.'));
  function message(title, detail='') {
    $('msg').textContent = title;
    $('summary').textContent = detail;
  }
  function guide() {
    if(!connected)return message('Đang kết nối lại…');
    const {phase,bets:mine,dice,totals,count}=table;
    const pool=count+' người chốt · '+fmt(totals.reduce((a,b)=>a+b,0))+' Công đức';
    if(phase==='shake')return message('Cả bàn đang lắc…',pool);
    if(phase==='result'){
      const names=dice.map(i=>faces[i][0]).join(' · ');
      if(!mine)return message(names,'Bạn chưa cược ván này.');
      const payout=mine.reduce((v,n,i)=>{
        const hits=dice.filter(d=>d===i).length;
        return v+(hits?n*(1+hits):0);
      },0);
      const net=payout-total();
      return message(names,(net>0?'+':'')+fmt(net)+' Công đức · Nhận '+fmt(payout));
    }
    if(sending)return message('Đang chốt cược…',pool);
    message(mine?'Đã chốt · Chờ mở bát':total()?'Bấm Chốt cược để tham gia':'Chọn mệnh giá rồi chạm vào ô',
      count ? pool : 'Cược đầu tiên bắt đầu đếm ngược 20 giây.');
  }
  const cells = faces.map(([name,icon],i) => {
    const b = document.createElement('button');
    b.className = 'cell';
    b.innerHTML = `<b aria-hidden="true">${icon}</b>${name}<span></span><small></small><em></em>`;
    b.onclick = () => {
      if (total()+chip > 10000) return message('Tối đa 10.000 Công đức mỗi ván.');
      if (total()+chip > wallet.getWagerable()) return message('Không đủ Công đức cho mức cược này.');
      highlight([]);
      bets[i] += chip;
      moves.push([i,chip]);
      guide();
      draw();
    };
    $('mat').append(b);
    return b;
  });
  function highlight(dice) {
    cells.forEach((cell,i) => {
      const count = dice.filter(n=>n===i).length;
      cell.classList.toggle('win', count>0);
      cell.lastChild.textContent = count ? '×'+count : '';
    });
  }
  const chips = [10,50,100].map(value => {
    const b = document.createElement('button');
    b.textContent = value;
    b.onclick = () => { chip=value; guide(); draw(); };
    $('chips').append(b);
    return b;
  });
  function draw() {
    const locked = !connected || sending || table.phase!=='bet' || !!table.bets ||
      (table.deadline>0 && table.deadline<=Date.now()+offset);
    if(connected)$('money').textContent = fmt(wallet.getWagerable());
    $('total').textContent = fmt(total());
    cells.forEach((cell,i) => {
      cell.disabled = !!locked;
      cell.querySelector('span').textContent = bets[i] ? fmt(bets[i]) : '';
      const shared=table?.totals[i]??0;
      cell.querySelector('small').textContent = 'Bàn '+fmt(shared);
      cell.setAttribute('aria-label',faces[i][0]+', bạn '+fmt(bets[i])+', cả bàn '+fmt(shared));
    });
    chips.forEach(b => {
      b.disabled = locked;
      b.setAttribute('aria-pressed',String(Number(b.textContent)===chip));
    });
    $('clear').disabled = locked || !total();
    $('undo').disabled = locked || !moves.length;
    $('roll').disabled = !!locked || !total();
    $('roll').textContent = !connected?'Đang kết nối':sending?'Đang chốt…':
      table.phase!=='bet'?'Đã đóng cược':table.bets?'Đã chốt':'Chốt cược';
  }
  $('undo').onclick = () => {
    const [i,value] = moves.pop();
    bets[i] -= value;
    guide(); draw();
  };
  function reset() {
    bets.fill(0);
    moves.length=0;
  }
  $('clear').onclick = () => { reset(); guide(); draw(); };
  $('help').onclick = () => $('rules').showModal();
  function clock(){
    if(!connected)return;
    const seconds=Math.max(0,Math.ceil((table.deadline-Date.now()-offset)/1000));
    $('timer').textContent=table.phase==='shake'?'Đang lắc':table.phase==='result'?'Ván mới · '+seconds+'s':
      table.deadline?'Còn '+seconds+'s':'Mở cược';
    if(table.deadline && !seconds)draw();
  }
  setInterval(clock,250);

  function snapshot(next){
    if(next.error){
      sending=false;
      clearTimeout(timeout);
      errorUntil=Date.now()+3000;
      draw();
      refresh();
      message(next.error);
      return;
    }
    const hadTable=!!table;
    const changed=table?.id!==next.id;
    const newPhase=changed||table.phase!==next.phase;
    const firstBet=next.bets && (changed||!table.bets);
    const reconnect=!connected;
    connected=true;
    table=next;
    offset=next.now-Date.now();
    if(newPhase || firstBet)errorUntil=0;
    if(changed || next.phase!=='bet' || next.bets || reconnect){
      sending=false;
      clearTimeout(timeout);
      if(newPhase || firstBet)errorUntil=0;
    if(changed || next.phase!=='bet' || next.bets)reset();
      if(next.bets)bets.splice(0,6,...next.bets);
    }
    if(newPhase){
      $('stage').className='stage'+(next.phase==='shake'?' shake':next.phase==='result'?' open':'');
      highlight(next.dice??[]);
      if(next.dice)cubes.forEach((cube,i)=>{
        const [x,y]=rotations[next.dice[i]];
        cube.style.transform=`rotateX(${x}deg) rotateY(${y}deg)`;
      });
    }
    if((reconnect && hadTable) || firstBet || (newPhase && next.phase==='result'))refresh();
    $('online').textContent='Bàn chung · '+next.online+' người';
    clock(); draw();
    if(Date.now()>=errorUntil)guide();
  }

  function connect(){
    socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/__game/bau-cua/ws');
    socket.onmessage=e=>snapshot(JSON.parse(e.data));
    socket.onclose=()=>{
      connected=false;
      clearTimeout(timeout);
      $('timer').textContent='';
      draw(); guide();
      setTimeout(connect,1500);
    };
  }
  $('roll').onclick=()=>{
    if(!connected || sending || !total() || table.bets || table.phase!=='bet' || socket.readyState!==1)return;
    sending=true;
    draw(); guide();
    socket.send(JSON.stringify({id:table.id,bets}));
    timeout=setTimeout(()=>socket.close(),12000);
  };
  draw();
  window.addEventListener('mebi-merit-change',draw);
  window.addEventListener('focus',()=>{if(connected)refresh();});
  wallet.ready.then(connect).catch(()=>message('Không tải được ví. Hãy tải lại trang.'));
})();
