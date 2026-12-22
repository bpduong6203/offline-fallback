import { rodCard } from './rod-art.js';
import {
  config,
  zones,
  fish,
  shines,
  baseShine,
  shinePool,
  shineWeights,
  exhibit,
  species,
  baits,
  rods,
  skins,
  ranks,
  rankOdds,
  maxRank,
  requiredLevel,
  weight,
  total,
  signals,
  fails,
} from './catalog.js';
import { paint, icon, pointAt, releaseCanvases } from './art.js';
import { paintAquarium, setAtlas } from './pond-art.js';
import portraits from './fish-portraits.webp';
import { createLake } from './lake.js';
import { column, drawColumn } from './column.js';
import { syncReel, predictEdge, pendingInputs, invalidateReel } from './reel-client.js';
import { createReelInput } from './reel-input.js';
import { createPeers } from './peers.js';
import { metrics } from './debug.js';
import { mountReelLab } from './reel-lab.js';
import { reelBandHeight, reelConfig } from './reel-config.js';
const lifetime = new AbortController();
const listen = (target, name, handler) => target.addEventListener(name, handler, { signal: lifetime.signal });
const reelInput = createReelInput(press, (active, cancel) => {
  if (cancel) toggled = false;
  if (!active && !toggled && held) control(false);
});
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  modal = $('#modal');
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const peers = createPeers(uid);
const lake = createLake();
let smooth = sessionStorage.fishingSmooth === '1';
let direct = sessionStorage.fishingDirect === '1';
const tab = uid(),
  fmt = (n) => n.toLocaleString('vi-VN'),
  date = (n) => new Date(n).toLocaleDateString('vi-VN');
const btn = (op, label, cls = '', disabled = false) =>
  `<button type="button" class="${cls}" data-op="${op}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const img = (id, shine = 0, cls = '') => `<img alt="" class="${cls}" src="${icon(id, shine)}">`;
const sparkle = (s) => (s ? ' ✦ ' + shines[s].name : '');
const shineRate = (skin) => fmt((baseShine + skin.shineBonus) / 10) + '%';
const skinEffect = (skin) => skin.shineBonus
  ? '✦ Lấp lánh +' + fmt(skin.shineBonus / 10) + '% · Tổng ' + shineRate(skin)
  : '✦ Lấp lánh cơ bản ' + shineRate(skin);
const shineGuide = () => `<details class="shine-guide"><summary>✦ 6 dạng lấp lánh · Thưởng đến ×12</summary>
<p><b>${skins[p.skin].name} · ${skinEffect(skins[p.skin])}</b></p>
<p>Mọi loài đều có thể lấp lánh. Bể ưu tiên dạng hiếm nhất bạn đã bắt.</p>
<div>${shines
  .slice(1)
  .map((s, i) => `<span>${img('F01', i + 1)}<b>${s.name}</b>${fmt(100 * shineWeights[p.skin][i + 1] / shinePool)}% · ×${s.multiplier}</span>`)
  .join('')}</div></details>`;
const select = (id, list, value = 0) =>
  `<select id="${id}">${list.map((x, i) => `<option value="${i}" ${i === value ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
const clock = () => Date.now() + offset;
const seconds = (end) => Math.max(0, Math.ceil((end - clock()) / 1000));
const money = (n) => fmt(n) + ' Công Đức';
const put = (s, html) => {
  const el = $(s);
  if (el && el._html !== html) {
    el.innerHTML = html;
    el._html = html;
  }
};
let p,
  r,
  me,
  balance = 0,
  offset = 0,
  stage = '',
  point = [0.51, 0.6],
  guide = false,
  pinned = false,
  held = false,
  toggled = false,
  inputSeq = 0,
  queued = 0,
  queue = Promise.resolve(),
  lastPoll = 0,
  audio,
  clear,
  previewSkin = 0,
  lastEvent = '',
  roomList = [],
  onlyOpen = true,
  invite,
  choice,
  bookZone = 0,
  tank,
  castBusy = false;
function tell(message) {
  if (modal.open && $('#error')) {
    $('#error').textContent = message;
    return;
  }
  $('#toast').textContent = message;
  clearTimeout(clear);
  clear = setTimeout(() => ($('#toast').textContent = ''), 3500);
}
function beep(freq) {
  if (p.settings.audio && audio) {
    const oscillator = audio.createOscillator(),
      gain = audio.createGain();
    oscillator.frequency.value = freq;
    gain.gain.value = 0.065;
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.23);
  }
  if (p.settings.vibrate && navigator.vibrate && freq >= 700) navigator.vibrate(60);
}
function soundReady() {
  if (window.AudioContext && p?.settings.audio) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
}
function open(title, body, wide = false) {
  modal.classList.toggle('wide', wide);
  modal.innerHTML = `<div class="bar"><h2>${title}</h2>${btn('close', 'Đóng')}</div>${body}<div id="error" role="status"></div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
let latestReelTime = 0;
function send(op, fields = {}) {
  const seat = me?.key;
  const reel = (op === 'poll' || fields.edges) && me?.reelSnapshot;
  const immediate = fields.edges && queued < 3;
  queued++;
  async function execute() {
    if (fields.edges && (fields.cast !== me?.castKey || fields.ready !== me?.reelSnapshot?.ready)) return;
    const net = op === 'poll' && direct && seat && !r.watch && r.capacity > 1
      ? peers.packet(seat) : undefined;
    const body = JSON.stringify({ key: uid(), op, tab, seat, net, ...fields });
    for (let pass = 0; pass < 2; pass++) {
      let result, data;
      const sent = performance.now();
      try {
        result = await fetch('/__game/mebi-fishing/api', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: AbortSignal.timeout(4500),
        });
        data = await result.json();
      } catch {
        if (!pass) continue;
        throw Error('Mất kết nối. Hãy thử lại.');
      }
      // A slow poll can arrive after an input or even after the final result.
      if (reel && (me?.castKey !== reel.castId || me.reelSnapshot?.ready !== reel.ready)) return;
      if (!result.ok) {
        if (result.status >= 500 && !pass) continue;
        if (result.status >= 500 && me?.phase === 'REELING')
          throw Error('Đang đồng bộ kết quả với ví Công Đức…');
        throw Error(
          data.error === 'BAIT_EMPTY'
            ? 'Bạn đã hết mồi. Mua thêm để tiếp tục câu nhé!'
            : data.error || 'Không thể đồng bộ',
        );
      }
      const incoming = data.room?.people.find((x) => x.key === data.room.me);
      if (
        reel &&
        (data.now < latestReelTime ||
          incoming?.reelSnapshot?.ackSeq < me.reelSnapshot.ackSeq ||
          incoming?.reelSnapshot?.tick < me.reelSnapshot.tick)
      )
        return;
      latestReelTime = data.now;
      const previous = me;
      offset = data.now - Date.now();
      p = data.profile;
      r = data.room;
      balance = data.balance;
      me = incoming;
      peers.sync(direct && stage === 'room' ? r : null, data.net);
      if (op === 'signal') peers.send({ signal: fields.value });
      const received = performance.now();
      syncReel(r?.watch ? null : me?.reelSnapshot, data.now, beep, received, received - sent);
      if (me?.reelSnapshot && previous?.reelSnapshot?.ready !== me.reelSnapshot.ready) {
        held = false;
        toggled = false;
        modal.close();
      }
      inputSeq = Math.max(inputSeq, me?.seq || 0);
      if (data.available) roomList = data.available;
      if (reel && me?.reelSnapshot && !r.watch && stage === 'room') {
        // The column is drawn by RAF. The rest of the room is hidden until this cast settles.
        lastPoll = Date.now();
        return data;
      }
      document.body.classList.toggle('reduced', p.settings.reduced);
      $('#wallet').textContent = '● ' + money(balance);
      if (me?.phase !== 'REELING' || r.watch) {
        held = false;
        toggled = false;
      }
      if (stage === 'room') {
        if (!me) {
          stage = 'left';
          modal.close();
          showSummary();
        } else {
          if (previous?.phase !== me.phase) {
            if (me.phase === 'BITE') {
              modal.close();
              beep(970);
            }
            if (me.phase === 'REELING') beep(530);
            if (me.phase === 'WAITING') beep(320);
          }
          if (me.result && me.result.key !== lastEvent) {
            lastEvent = me.result.key;
            beep(me.result.id ? 770 : 180);
            if (guide && !p.guide) {
              guide = false;
              safe(() => send('guide'));
            }
          }
          update();
        }
      }
      lastPoll = Date.now();
      return data;
    }
  }
  // Input packets include unacknowledged edges, so they can safely overtake a poll.
  const job = (immediate ? execute() : queue.then(execute)).finally(() => queued--);
  const settled = job.catch(() => {});
  queue = immediate ? Promise.all([queue, settled]).then(() => {}) : settled;
  return job;
}
async function safe(fn) {
  try {
    await fn();
  } catch (error) {
    tell(error.message);
    if (!p) app.innerHTML = btn('home', 'Kết nối lại');
  }
}
async function home() {
  stage = 'home';
  modal.close();
  await send('home');
  const count = Object.keys(p.book).length;
  app.innerHTML = `<section class="hero"><canvas id="water" aria-label="Bến câu bên hồ sen"></canvas><div>
 <b>HỘI CÂU CÁ　·　MEBI GAMES</b><h1>Mebi Fishing</h1>
 <p>6 ngư trường · ${fish.length} loài cá · Tối đa 4 người</p>
 ${r ? btn('resume', 'Tiếp tục · ' + r.name, 'primary') : btn('solo', 'Câu một mình →', 'primary')}</div></section>
 <nav class="tiles">${[
   ['shop', '🪱', 'Shop mồi', total(p) + ' viên'],
   ['rods', '🎣', 'Xưởng cần', 'Cấp ' + p.level + ' · ' + skins[p.skin].name],
   ['book', '📖', 'Sổ cá', count + ' / ' + fish.length + ' loài'],
   ['tank', '🐠', 'Bể cá', p.tank.length + ' / 6 loài'],
 ]
   .map(([op, i, name, detail]) => btn(op, `<i>${i}</i><span>${name}<small>${detail}</small></span>`))
   .join('')}</nav>
 <div class="layout"><section><h2>Hẹn bạn ra bến</h2><label>Tên cần thủ<input id="name" placeholder="Tên hiển thị" maxlength="24"></label>
 <div class="row"><input id="code" aria-label="Mã phòng" maxlength="6" placeholder="Mã phòng">${btn('preview', 'Vào bằng mã', '', !!r)}</div>
 <nav>${btn('create', '＋ Tạo phòng', 'sea', !!r)}${btn('settings', 'Cài đặt')}</nav>
 ${p.summary ? btn('summary', 'Tổng kết gần nhất') : ''}</section>
 <section><div class="bar"><h2>Phòng công khai</h2>${btn('refresh', 'Làm mới')}</div>
 <label><input id="filter" type="checkbox" ${onlyOpen ? 'checked' : ''}> Chỉ hiện phòng còn chỗ</label><div id="list"></div></section></div>`;
  $('#name').value = localStorage.fishingName || '';
  $('#code').value = new URLSearchParams(location.search).get('room') || '';
  $('#filter').onchange = (e) => {
    onlyOpen = e.target.checked;
    listRooms();
  };
  listRooms();
}
function listRooms() {
  $('#list').innerHTML =
    roomList
      .filter((x) => !onlyOpen || x.size < x.capacity)
      .map(
        (x) =>
          `<hr><div class="bar"><div><b>${x.name}</b><br><small>${zones[x.zone]} · ${x.size}/${x.capacity} ghế</small></div>${btn('see:' + x.code, 'Vào phòng', '', !!r || x.size >= x.capacity)}</div>`,
      )
      .join('') || `<div class="empty">${img('F26')}Chưa có phòng phù hợp. Mời bạn mở bến đầu tiên!</div>`;
}
function showSummary() {
  const s = p.summary;
  app.innerHTML = `<section><small>CHUYẾN CÂU · ${s?.room || ''}</small><h2>Hẹn gặp lại trên bến!</h2>${
    s
      ? `<div class="grid"><article><h3>${s.caught} con · ${s.fresh} loài mới</h3>${s.heavy ? img(s.heavy.id, s.heavy.shine) + species[s.heavy.id].name + sparkle(s.heavy.shine) + ' · ' + weight(s.heavy.grams) : 'Chưa bắt được cá'}</article>
 <article><h3>Thực nhận ${money(s.net)}</h3><p>Thưởng ${s.gross} · Trả nợ ${s.paid}</p><p>Đã chi ${s.spent} · Chờ xử lý 0</p></article></div>`
      : ''
  }<nav>${btn('home', 'Về cảng', 'sea')}</nav></section>`;
}
function lakeButton(op, label, path) {
  return `<button type="button" data-op="${op}" title="${label}" aria-label="${label}">
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none"
      stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
    <span>${label}</span></button>`;
}
function lakeTools() {
  return [
    lakeButton('shop', 'Shop', 'M4 9h16l1 12H3zM8 10V7a4 4 0 0 1 8 0v3'),
    lakeButton('rods', 'Xưởng cần', 'M3 21 8 14Q14 4 21 4v11a3 3 0 1 1-6 0l2 1M7 14l3 2'),
    lakeButton('book', 'Sổ cá', 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15'),
    lakeButton('tank', 'Bể cá', 'M3 12Q12 1 19 12Q12 23 3 12ZM18 12l4-5v10zM8 11h.3'),
    lakeButton('signals', 'Tín hiệu', 'M3 4h18v13H10l-6 4v-4H3zM7 10h.2M12 10h.2M17 10h.2'),
    lakeButton('guide', 'Cách chơi', 'M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'),
  ].join('');
}
async function enter(op, details = {}) {
  const name = $('#name')?.value.trim() || localStorage.fishingName || '';
  localStorage.fishingName = name;
  await send(op, { ...details, name });
  if (!r) {
    await home();
    return tell('Ghế đã hết thời gian giữ');
  }
  modal.close();
  stage = 'room';
  point = [0.51, 0.6];
  guide = !p.guide;
  pinned = false;
  lastEvent = me.result?.key;
  app.innerHTML = `<section class="room lake-room">
    <div class="scene">
      <canvas id="water" aria-label="Chọn điểm thả trong khung nét đứt"></canvas>
      <div id="feedback"></div>
      ${column}<div id="warning" aria-live="polite"></div>
      <div id="meters" hidden>
        <div><b id="tLabel"></b><div class="meter"><div id="tension"></div></div></div>
        <div><b id="pLabel"></b><div class="meter"><div id="progress"></div></div></div>
      </div>
    </div>
    <div class="lake-top">
      <button id="roomTitle" data-op="room" title="Thông tin phòng"></button>
      <details class="crew">
        <summary title="Cần thủ trong phòng" aria-label="Cần thủ trong phòng"><span id="seats"></span></summary>
        <div id="players"></div>
      </details>
      <span id="lake-wallet"></span>
      ${lakeButton('settings', 'Cài đặt', 'M4 7h5m4 0h7M4 17h9m4 0h3M9 4v6h4V4zM13 14v6h4v-6z')}
      ${lakeButton('leave', 'Rời phòng', 'M10 4H4v16h6M8 12h13m-5-5 5 5-5 5')}
    </div>
    <div class="lake-news">
      <div id="vote"></div>
      <div id="result" aria-live="polite"></div>
      <div class="overlay"><span id="event"></span><span id="task"></span></div>
    </div>
    <div class="lake-tools">
      ${lakeButton('tools', 'Tiện ích', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}
      ${lakeTools()}
    </div>
    <div id="guide"></div>
    <div id="status"></div>
    <div id="controls">
      <div id="aux"></div>
      <button id="bait" data-op="bait"></button>
      <button id="action" class="primary"></button>
    </div>
  </section>`;
  const crew = $('.crew');
  $('.lake-room').onclick = (e) => {
    if (!crew.contains(e.target) || e.target.closest('#players button')) crew.open = false;
  };
  $('#water').onclick = (e) => {
    if (me.phase !== 'IDLE' || r.watch) return;
    const pick = pointAt($('#water'), r, e);
    if (pick) point = pick;
    else tell('Chọn trong khung nét đứt trên mặt nước');
  };
  const action = $('#action'),
    room = $('.room');
  room.onpointerdown = (e) => {
    if (action.disabled || e.button !== 0 || !e.isPrimary) return;
    if (!action.contains(e.target)) {
      if (
        !room.classList.contains('reeling') ||
        e.target.closest('button, a, input, select, textarea, [data-op]')
      )
        return;
    }
    e.preventDefault();
    reelInput.pointerDown(e, room);
  };
  action.onclick = (e) => {
    if (e.detail === 0 && me.phase !== 'REELING') press();
  };
  room.onlostpointercapture = reelInput.pointerEnd;
  update();
  window.scrollTo(0, 0);
}
function update() {
  if (stage !== 'room') return;
  const { vote: v, task: t, event } = r,
    phase = me.phase,
    idle = phase === 'IDLE',
    reel = phase === 'REELING' && !me.reelSnapshot,
    active = !!me.reelSnapshot && !r.watch,
    bite = phase === 'BITE',
    empty = !p.stock[p.bait];
  put('#lake-wallet', fmt(balance) + '<span>Công Đức</span>');
  $('#lake-wallet').title = money(balance);
  const available = p.stock[p.bait] - Number(phase === 'CASTING');
  put(
    '#roomTitle',
    `<b>${zones[r.zone]} · ${r.code}</b><small>${r.name}${direct && r.capacity > 1 ? ' · ' + (peers.count() ? 'P2P ' + peers.count() + '/' + (r.size - 1) : 'HTTP') : ''}</small>`,
  );
  put(
    '#vote',
    v
      ? `Đổi sang ${zones[v.zone]} · ${v.yes}/${v.need} phiếu · ${seconds(v.end)}s ${v.can ? btn('yes', 'Đồng ý') + btn('no', 'Từ chối') : ''}`
      : r.next != null
        ? 'Chờ mọi người thu cần để sang ' + zones[r.next]
        : '',
  );
  const school = event && species[event.id];
  put(
    '#event',
    school
      ? `Đàn ${school.name} · ${p.level < requiredLevel[school.rank] ? '🔒 Cần cấp ' + requiredLevel[school.rank] : seconds(event.until) + 's'}`
      : '',
  );
  put(
    '#task',
    t && t.done
      ? '✧ Ngọn đèn chung · Hoàn thành'
      : t && seconds(t.end)
        ? `Hải đăng ${t.progress}/${t.goal} · ${t.missing} người chưa góp · ${seconds(t.end)}s`
        : '',
  );
  put(
    '#feedback',
    r.watch
      ? 'Tab chỉ xem'
      : bite
        ? '◎ GIẬT NGAY!'
        : me.warn
          ? '↝ Cá sắp lao!'
          : me.dash
            ? '↯ Cá đang lao'
            : phase === 'WAITING'
              ? 'Đợi phao chìm…'
              : phase === 'CASTING'
                ? 'Đang quăng cần…'
                : '',
  );
  put(
    '#guide',
    guide && !r.watch && !active && !reel && !(idle && available <= 5)
      ? `<span>${idle ? 'Thả gần cá trong khung nét đứt, tránh ném trúng cá' : bite ? 'Phao chìm! Nhấn Giật ngay' : 'Chờ phao chìm rồi nhấn Giật'}</span>${btn('skip', 'Bỏ qua')}`
      : '',
  );
  $('.room').classList.toggle('reeling', active);
  if (active || bite) $('.crew').open = false;
  $('#column').hidden = !active;
  $('#meters').hidden = !reel;
  if (reel) {
    put('#tLabel', 'Độ căng · ' + Math.round(me.t));
    put('#pLabel', 'Tiến độ · ' + Math.floor(me.p) + '%');
    $('#tension').style.width = me.t + '%';
    $('#tension').style.background = me.t > 80 ? '#dd432c' : me.t < 15 ? '#cd8e19' : '#138b75';
    $('#progress').style.width = me.p + '%';
  }
  put(
    '#warning',
    reel
      ? (me.t > 80
          ? '⚠ Dây quá căng, nhả ngay!'
          : me.t < 15
            ? '⚠ Dây chùng, kéo ngay!'
            : 'Giữ độ căng từ 15–80') +
          ' · ' +
          seconds(me.until) +
          's'
      : '',
  );
  put('#bait', baits[p.bait].name + ' × ' + available);
  $('#bait').title = 'Chọn mồi · Kho ' + total(p);
  $('#bait').disabled = !idle || r.watch;
  const button = $('#action');
  button.disabled = !r.watch && idle && (me.cool > clock() || r.next != null);
  button.className = bite ? 'bite' : reel ? 'hold' : 'primary';
  button.textContent = r.watch
    ? 'Tiếp quản'
    : idle
      ? empty
        ? total(p)
          ? 'Chọn mồi khác'
          : 'Mua mồi'
        : 'Thả câu'
      : bite
        ? 'GIẬT!'
        : active
          ? reelLabel()
          : reel
            ? held
              ? 'Đang kéo…'
              : 'Giữ để kéo'
            : 'Thu cần';
  put(
    '#aux',
    r.watch
      ? ''
      : active
        ? btn('cancel', 'Thu cần')
        : reel
          ? btn('toggle', toggled ? 'Tắt kéo' : 'Bật kéo') + btn('cancel', 'Thu cần')
          : idle
            ? btn('challenge', 'Hải đăng')
            : '',
  );
  put(
    '#status',
    idle && empty
      ? total(p)
        ? 'Mồi này đã hết. Chọn mồi khác để câu.'
        : 'Bạn đã hết mồi. Mua thêm để tiếp tục câu nhé!'
      : idle && available <= 5
        ? 'Chỉ còn ' + available + ' viên ' + baits[p.bait].name
        : idle
          ? (guide || r.watch ? '' : 'Chọn điểm thả · Chạm hoặc nhấn Space')
          : active
            ? p.settings.tap
              ? 'Chạm bất kỳ đâu để đổi hướng · Giữ mốc trong khung vàng'
              : 'Giữ sang phải · Nhả về trái · Giữ mốc trong khung vàng'
            : reel
              ? 'Giữ để kéo, nhả để giảm độ căng'
              : '',
  );
  put('#seats', r.size + '/' + r.capacity);
  put(
    '#players',
    r.people
      .map((x) =>
        btn(
          'visit:' + x.key,
          (x.owner ? '⚓ ' : '') +
            x.name +
            (x.away
              ? ' · Mất mạng'
              : x.result?.id && clock() - x.result.at < 4000
                ? ' · ' + species[x.result.id].name + sparkle(x.result.shine)
                : ''),
        ),
      )
      .join(''),
  );
  const f = me.result;
  $('#result').classList.toggle('compact', !!f && clock() - f.at > 3000);
  put(
    '#result',
    !idle || !f || pinned
      ? ''
      : f.id
        ? `${img(f.id, f.shine)}<div>${f.perfect ? `<span class="perfect">★ Bắt hoàn hảo${f.perfectMultiplier === 2 ? ' · ×2 Công Đức' : ''}</span> ` : ''}<b>${species[f.id].name} · ${weight(f.grams)}</b> ${f.shine ? `<strong>✦ Lấp lánh ${shines[f.shine].name} · ×${shines[f.shine].multiplier}</strong>` : ''}<small>${ranks[species[f.id].rank]} ${f.giant ? '· Khổng lồ' : ''} ${f.fresh ? '· Loài mới' : f.best ? '· Kỷ lục' : ''}</small><small>+${money(f.reward)}${f.reward !== f.net ? ' · Trả nợ ' + (f.reward - f.net) + ' · Nhận ' + f.net : ''}</small></div>${btn('display:' + f.id, 'Trưng bày')}${btn('again', 'Câu tiếp')}`
        : `<div>${fails[f.reason]}</div>${btn('again', 'Câu tiếp')}`,
  );
}

let reelFlight = false;
function flushReel(heartbeat = false) {
  if (reelFlight || !me?.reelSnapshot || r.watch) return;
  const edges = pendingInputs();
  if (!edges.length && heartbeat) edges.push({ seq: ++inputSeq, held });
  if (!edges.length) return;
  const { castKey, reelSnapshot } = me;
  reelFlight = true;
  safe(() => send('input', { cast: castKey, ready: reelSnapshot.ready, edges })).finally(() => {
    reelFlight = false;
    // A release queued while the tab was hiding can still leave immediately
    // after the current batch, even if the browser throttles its timers.
    if (me?.castKey === castKey && me.reelSnapshot?.ready === reelSnapshot.ready &&
        me.reelSnapshot.ackSeq >= edges[0].seq && pendingInputs()[0]?.seq > edges[0].seq) {
      flushReel();
    }
  });
}
function reelLabel() {
  if (p.settings.tap) return held ? 'Chạm về trái' : 'Chạm sang phải';
  return held ? 'Nhả về trái' : 'Giữ sang phải';
}
function control(value) {
  if (stage !== 'room' || r.watch || me.phase !== 'REELING') return;
  const changed = held !== value;
  held = value;
  if (changed) peers.send({ held });
  if (me.reelSnapshot?.version >= 4) {
    if (changed) {
      predictEdge(value, ++inputSeq, performance.now());
      $('#action').textContent = reelLabel();
    }
    flushReel(!changed);
    return;
  }
  const seq = ++inputSeq;
  const edges = predictEdge(value, seq, performance.now(), changed);
  if (changed && me.reelSnapshot) $('#action').textContent = reelLabel();
  if (!me.reelSnapshot) return safe(() => send('input', { cast: me.castKey, seq, held: value }));
  const ready = me.reelSnapshot.ready;
  safe(() => send('input', { cast: me.castKey, ready, edges }));
}
function stop() {
  reelInput.reset();
}
function press() {
  if (stage !== 'room' || modal.open || $('#action').disabled || castBusy) return;
  soundReady();
  if (r.watch) return safe(() => enter('resume'));
  if (me.phase === 'REELING') {
    if (me.reelSnapshot && p.settings.tap) {
      toggled = !held;
      return control(toggled);
    }
    toggled = false;
    return control(true);
  }
  if (me.phase === 'IDLE' && !p.stock[p.bait]) return total(p) ? bait() : shop();
  const op = me.phase === 'IDLE' ? 'cast' : me.phase === 'BITE' ? 'hook' : 'cancel';
  castBusy = true;
  pinned = false;
  safe(async () => {
    try {
      await send(op, { cast: me.castKey, point });
      if (op === 'cast') beep(200);
    } finally {
      castBusy = false;
    }
  });
}
listen(window, 'blur', stop);
listen(window, 'orientationchange', stop);
listen(window, 'pointercancel', reelInput.pointerEnd);
listen(window, 'pointerup', reelInput.pointerEnd);
listen(document, 'visibilitychange', () => {
  if (document.hidden) {
    stop();
    invalidateReel();
  } else if (stage === 'room') {
    invalidateReel();
    safe(() => send('poll'));
  }
});
listen(document, 'keydown', (e) => {
  if (metrics && e.code === 'F3') {
    e.preventDefault();
    if (!e.repeat) metrics.toggle();
    return;
  }
  if (e.code !== 'Space' || stage !== 'room' || modal.open || e.target.matches('input,select,textarea'))
    return;
  e.preventDefault();
  reelInput.keyDown(e);
});
listen(document, 'keyup', (e) => {
  if (e.code === 'Space') reelInput.keyUp();
});
function rodHint() {
  const next = requiredLevel.findIndex((level) => level > p.level);
  const goal = next < 0 ? 'Đã mở mọi bậc cá' : 'Cấp ' + requiredLevel[next] + ' mở cá ' + ranks[next];
  return `<p>Cần cấp ${p.level} · ${goal}</p>`;
}
function bait() {
  open(
    'Khay mồi · ' + total(p),
    rodHint() +
      baits
        .map(
          (b, i) =>
            `<nav>${btn('choose:' + i, b.name + ' · ' + p.stock[i] + ' viên', i === p.bait ? 'on' : '', !p.stock[i])}</nav>`,
        )
        .join('') +
      `<nav>${btn('shop', 'Mua mồi', 'primary')}</nav>`,
  );
}
function shop() {
  open(
    'Shop mồi · ' + money(balance),
    `${rodHint()}<p>${p.level === 1 ? 'Mọi loại mồi đều chỉ câu được cá Thường. Dùng Mồi Cơm để tiết kiệm.' : 'Tỷ lệ cơ sở theo cấp cần. Cá ở gần dễ đớp hơn. Ném sát quá sẽ làm cá hoảng.'}</p>
 <div class="grid">${baits
   .map(
     (b, i) =>
       `<article><h3>${b.name} · Còn ${p.stock[i]}</h3><p>${rankOdds(i, p.level)
         .map((n, j) => ranks[j] + ' ' + fmt(+n.toFixed(1)) + '%')
         .join(
           ' · ',
         )}</p>${[1, 10, 50].map((n) => `<nav>${btn('buy:BAIT:' + i + ':' + n, n + ' viên · ' + fmt(b.price * n) + ' CĐ')}</nav>`).join('')}</article>`,
   )
   .join('')}</div>
 ${balance < 1 ? '<p>Còn thiếu 1 Công Đức. <a href="/">Về sảnh điểm danh</a></p>' : ''}`,
    true,
  );
}
function spec(rod) {
  const rank = maxRank(rod.level);
  const width = (difficulty) => reelBandHeight(rod.height, reelConfig.version, difficulty) * 100;
  const range = rank ? fmt(width(rank)) + '–' + fmt(width(0)) : fmt(width(0));
  return `<div><i style="--band:${width(0)}%"></i>Cấp ${rod.level} · Vùng bắt ${range}%<br>Giật +${fmt(rod.extra / 1000)}s<br><b>Câu đến bậc ${ranks[rank]}</b></div>`;
}
function rodsPage() {
  const i = p.level;
  open(
    'Xưởng cần · ' + money(balance),
    `<article><h3>${skins[p.skin].name}</h3><p>${skinEffect(skins[p.skin])}</p><div class="compare">${rods
      .slice(i - 1, i + 1)
      .map(spec)
      .join(
        '',
      )}</div>${i < 10 ? btn('buy:ROD:' + i + ':1', 'Nâng cấp · ' + money(rods[i].price), 'primary') : 'Đã tối đa'}</article>
 <p>${requiredLevel.map((lv, j) => (i >= lv ? '✓ ' : '🔒 ') + ranks[j] + ' (cấp ' + lv + ')').join(' · ')}</p>
 <p>Chỉ skin đang trang bị tăng tỷ lệ lấp lánh. Hiệu ứng không cộng dồn.</p><div class="grid">${skins
   .map(
     (
       x,
       i,
     ) => `<article><h3>${x.name}</h3><small>${x.rarity}</small><p>${skinEffect(x)}</p><canvas class="rod-card" width="400" height="180" aria-label="Cần ${x.name}"></canvas>
 ${btn('try:' + i, 'Xem thử')} ${p.skins.includes(i) ? btn('equip:' + i, p.skin === i ? 'Đang dùng' : i ? 'Trang bị' : 'Dùng mặc định', '', p.skin === i) : btn('buy:SKIN:' + i + ':1', fmt(x.price) + ' CĐ', 'primary')}</article>`,
   )
   .join('')}</div>`,
    true,
  );
  modal.querySelectorAll('.rod-card').forEach(rodCard);
}
function confirm(kind, item, qty) {
  const x = { BAIT: baits, ROD: rods, SKIN: skins }[kind][item],
    price = x.price * qty;
  choice = { kind, item, qty, version: config.version };
  open(
    'Xác nhận mua',
    `<h3>${x.name || 'Nâng cần cấp ' + x.level} × ${qty}</h3>${kind === 'SKIN' ? `<p>${skinEffect(x)}</p>` : ''}${kind === 'ROD' ? `<p>${spec(rods[item - 1])}<br>→ ${spec(x)}</p>` : ''}<p>Giá ${money(price)}</p><p>Số dư ${fmt(balance)} → ${balance >= price ? money(balance - price) : 'Còn thiếu ' + money(price - balance)}</p>
 <nav>${btn(kind === 'BAIT' ? 'shop' : 'rods', 'Quay lại')}${btn('pay', 'Xác nhận', 'primary', balance < price || (!!me && me.phase !== 'IDLE'))}</nav>`,
  );
}
function album(zone = bookZone) {
  bookZone = zone;
  const subset = fish.filter((f) => f.zone === zone);
  open(
    'Sổ cá · ' + Object.keys(p.book).length + '/' + fish.length,
    `<p>${p.legend ? '★ Huyền thoại sáu vùng nước' : ''} ${p.frame ? '✧ Ngọn đèn chung · ' + (p.record / 1000).toFixed(1) + 's' : ''}</p>
 ${shineGuide()}
 <nav>${select('zoneBook', zones, zone)}<b>${subset.filter((f) => p.book[f.id]).length}/${subset.length} ${p.badges[zone] ? '★ Huy hiệu vùng' : ''}</b></nav>
 <div class="grid">${subset
   .map((f) => {
     const x = p.book[f.id],
       locked = p.level < requiredLevel[f.rank];
     const odds = baits.map((_, i) => rankOdds(i, p.level)[f.rank] ?? 0);
     const best = odds.indexOf(Math.max(...odds));
     return `<article>${img(f.id, x?.showcase?.shine, x ? '' : 'shadow')}<h3>${x ? f.name + sparkle(x.showcase?.shine) : '???'}</h3><small>${ranks[f.rank]} · +${f.reward} CĐ</small>
  ${
    x
      ? `<p>${x.count} con · Hoàn hảo ${x.perfect || 0} lần · Đầu tiên ${date(x.first)}</p>${
          x.variants
            ? `<p>${Object.entries(x.variants)
                .map(([s, n]) => sparkle(s) + ' ×' + n)
                .join(' ')}</p>`
            : ''
        }<p>Kỷ lục ${weight(x.grams)} · ${zones[x.zone]} · ${skins[x.skin].name} · ${date(x.at)}</p>${btn('display:' + f.id, p.tank.includes(f.id) ? 'Gỡ khỏi bể' : 'Trưng bày')}`
      : locked
        ? `<p>🔒 Mở ở cần cấp ${requiredLevel[f.rank]}</p>${btn('rods', 'Xưởng cần')}`
        : `<p>${zones[zone]} · Thử ${baits[best].name} (${fmt(+odds[best].toFixed(1))}% bậc này)</p>`
  }</article>`;
   })
   .join('')}</div>`,
    true,
  );
  $('#zoneBook').onchange = (e) => album(+e.target.value);
}
function aquarium(person) {
  const own = !person || person.key === r?.me;
  const list = own ? p.tank.map((id) => exhibit(p.book, id)) : person.tank;
  if (!list) return tell('Cần thủ chưa chia sẻ bể cá');
  tank = list;
  open(
    (own ? 'Bể cá của bạn' : person.name) + ' · ' + list.length + '/6',
    `<div class="tank">
      <canvas id="aquarium-water" aria-label="Bể cá nhìn từ trên xuống"></canvas>
      ${list.length ? '' : '<span class="tank-empty">Bể trống</span>'}
    </div>
    ${list.length ? `<div class="tank-species">${list.map((x, i) => btn('detail:' + i, species[x.id].name + sparkle(x.shine))).join('')}</div>` : ''}
    <p id="detail" aria-live="polite"></p>
    ${own ? `<nav>${btn('book', 'Chọn cá trong sổ')}${btn('share', p.share ? 'Ngừng chia sẻ' : 'Chia sẻ với phòng')}</nav>` : ''}`,
    true,
  );
}
function roomMenu() {
  open(
    'Phòng ' + r.code,
    `<h3>${r.name} · ${zones[r.zone]}</h3><nav>${btn('copy', 'Sao chép mã')}${btn('link', 'Link mời')}</nav>${r.people.map((x) => `<hr><div class="bar"><b>${x.name} ${x.owner ? '⚓' : ''}</b>${x.tank ? btn('visit:' + x.key, 'Xem bể') : ''}${r.owner && !x.owner ? btn('owner:' + x.key, 'Giao chủ phòng') : ''}</div>`).join('')}
 ${
   r.owner
     ? `<hr><label>Ngư trường${select('zone', zones, r.zone)}</label><nav>${btn('change', 'Đổi vùng', 'sea')}${btn('lock', r.locked ? 'Mở phòng' : 'Khóa phòng')}</nav><nav>${select(
         'size',
         [1, 2, 3, 4].map((n) => n + ' ghế'),
         r.capacity - 1,
       )}${btn('size', 'Đổi số ghế')}</nav>`
     : ''
 }
 <nav>${btn('challenge', 'Hải đăng')}${btn('guide', 'Cách chơi')}</nav>`,
  );
}
function options() {
  open(
    'Cài đặt',
    Object.entries({
      audio: 'Âm thanh',
      vibrate: 'Rung',
      reduced: 'Giảm chuyển động',
      signals: 'Hiện tín hiệu',
      others: 'Hiệu ứng bạn câu',
      tap: 'Chạm để đổi hướng',
    })
      .map(
        ([k, v]) =>
          `<p><label><input id="${k}" type="checkbox" ${p.settings[k] ? 'checked' : ''}> ${v}</label></p>`,
      )
      .join('') + `<p><label><input id="smooth" type="checkbox" ${smooth ? 'checked' : ''}> Cảnh mượt tới 60 FPS (tốn pin hơn)</label></p><p><label><input id="direct" type="checkbox" ${direct ? 'checked' : ''}> Kết nối trực tiếp trong tab này (thử nghiệm)</label><br><small>Chỉ bật khi tin tưởng bạn cùng phòng. Họ có thể thấy địa chỉ IP của bạn. Tự dùng HTTP khi không kết nối được.</small></p>` + btn('prefs', 'Lưu', 'sea'),
  );
}

async function handle(value) {
  const [op, arg, idx, n] = value.split(':'),
    i = +arg;
  const done = async (name, data) => {
    await send(name, data);
    modal.close();
  };
  switch (op) {
    case 'home':
    case 'refresh':
      return home();
    case 'summary':
      stage = 'left';
      return showSummary();
    case 'close':
      return modal.close();
    case 'solo':
      return enter('create', { title: 'Bến riêng', zone: 0, size: 1 });
    case 'resume':
      return enter('resume');
    case 'create':
      return open(
        'Tạo phòng',
        `<label>Tên phòng<input id="title" value="Bến câu cuối tuần" maxlength="30"></label><label>Ngư trường${select('zone', zones)}</label><label>Sức chứa${select('size', ['1 người', '2 người', '3 người', '4 người'], 3)}</label><label><input id="public" type="checkbox"> Phòng công khai</label><nav>${btn('host', 'Tạo phòng', 'primary')}</nav>`,
      );
    case 'host':
      return enter('create', {
        title: $('#title').value,
        size: +$('#size').value + 1,
        zone: +$('#zone').value,
        public: $('#public').checked,
      });
    case 'see':
    case 'preview':
      invite = (await send('preview', { code: arg || $('#code').value })).preview;
      return open(
        'Phòng ' + invite.code,
        `<h3>${invite.name}</h3><p>${zones[invite.zone]} · ${invite.size}/${invite.capacity} ghế</p>${btn('join', 'Vào phòng', 'sea', invite.locked || invite.size >= invite.capacity)}`,
      );
    case 'join':
      return enter('join', { code: invite.code, zone: invite.zone });
    case 'leave':
      return open(
        'Rời phòng?',
        `<p>${me.phase === 'IDLE' ? 'Kết quả đã được lưu.' : 'Lượt đang câu sẽ kết thúc. Mồi đã chạm nước sẽ mất.'}</p>${btn('exit', 'Rời phòng', 'warn')}`,
      );
    case 'exit':
      return done('leave');
    case 'tools':
      return open('Tiện ích', `<div class="lake-menu">${lakeTools()}</div><nav>${btn('challenge', 'Hải đăng')}${btn('room', 'Phòng')}</nav>`);
    case 'room':
      return roomMenu();
    case 'owner':
      return done('owner', { person: arg });
    case 'size':
      return done('capacity', { size: +$('#size').value + 1 });
    case 'lock':
      return done('lock', { locked: !r.locked });
    case 'change':
      return done('zone', { zone: +$('#zone').value });
    case 'yes':
    case 'no':
      return done('vote', { yes: op === 'yes', vote: r.vote.key });
    case 'copy':
    case 'link': {
      const link = op === 'copy' ? r.code : location.origin + '/mebi-fishing?room=' + r.code;
      try {
        await navigator.clipboard.writeText(link);
        modal.close();
        tell('Đã sao chép');
      } catch {
        prompt('Sao chép', link);
      }
      return;
    }
    case 'signals':
      return open('Tín hiệu nhanh', `<nav>${signals.map((s, i) => btn('signal:' + i, s)).join('')}</nav>`);
    case 'signal':
      return done('signal', { value: i });
    case 'challenge': {
      const busy = r.task && !r.task.done && seconds(r.task.end);
      return open(
        'Chung sức thắp hải đăng',
        `<p>Trong 5 phút, cả nhóm bắt tổng cộng 3 con mỗi người tính theo số người online lúc bắt đầu. Mỗi người phải góp ít nhất 1 con.</p><p>Hoàn thành để mở khung Ngọn đèn chung.</p>${busy ? r.people.map((x) => `<p>${x.name} · ${x.count ?? 'Vào sau'}</p>`).join('') : btn('start', 'Bắt đầu', 'primary')}`,
      );
    }
    case 'start':
      return done('challenge');
    case 'skip':
      guide = false;
      update();
      return send('guide');
    case 'guide':
      guide = true;
      modal.close();
      return update();
    case 'again':
      pinned = true;
      point = [0.51, 0.6];
      return update();
    case 'toggle':
      toggled = !toggled;
      control(toggled);
      return update();
    case 'cancel':
      return done('cancel', { cast: me.castKey });
    case 'settings':
      return options();
    case 'prefs':
      smooth = $('#smooth').checked;
      sessionStorage.fishingSmooth = smooth ? '1' : '0';
      direct = $('#direct').checked;
      sessionStorage.fishingDirect = direct ? '1' : '0';
      if (!direct) peers.reset();
      return done('settings', {
        settings: Object.fromEntries(Object.keys(p.settings).map((k) => [k, $('#' + k).checked])),
      });
    case 'bait':
      return bait();
    case 'choose':
      return done('bait', { item: i });
    case 'shop':
      return shop();
    case 'rods':
      return rodsPage();
    case 'try':
      previewSkin = i;
      return open(skins[i].name, `<p>${skinEffect(skins[i])}</p><canvas class="preview"></canvas><nav>${btn('rods', 'Về xưởng')}</nav>`);
    case 'buy':
      return confirm(arg, +idx, +n);
    case 'pay': {
      const { item, kind } = choice;
      await send('buy', choice);
      if (stage === 'home') await home();
      if (kind === 'ROD') return rodsPage();
      return open(
        'Đã mua thành công',
        `<p>Còn ${money(balance)}</p><nav>${btn(kind === 'BAIT' ? 'choose:' + item : 'equip:' + item, kind === 'BAIT' ? 'Chọn mồi vừa mua' : 'Trang bị', 'primary')}${btn('close', 'Để sau')}</nav>`,
      );
    }
    case 'equip':
      await done('skin', { item: i });
      if (stage === 'home') await home();
      return;
    case 'book':
      return album();
    case 'tank':
      return aquarium();
    case 'visit':
      return aquarium(r.people.find((x) => x.key === arg));
    case 'display': {
      const exists = p.tank.includes(arg);
      if (!modal.open && exists) return aquarium();
      await send('tank', { ids: exists ? p.tank.filter((x) => x !== arg) : [...p.tank, arg] });
      if (stage === 'home') await home();
      return aquarium();
    }
    case 'share':
      await send('share', { value: !p.share });
      return aquarium();
    case 'detail': {
      const x = tank[i];
      $('#detail').textContent =
        species[x.id].name + sparkle(x.shine) + ' · ' + weight(x.grams) + ' · ' + date(x.at);
      break;
    }
  }
}
listen(document, 'click', (e) => {
  const el = e.target.closest('[data-op]');
  if (!el || el.disabled) return;
  soundReady();
  const action = el.dataset.op;
  if (action === 'pay' || action === 'host' || action === 'solo' || action === 'join') el.disabled = true;
  safe(async () => {
    try {
      await handle(action);
    } finally {
      el.disabled = false;
    }
  });
});
const pollTimer = setInterval(() => {
  if (stage !== 'room' || !r) return;
  if (!r.watch && me?.reelSnapshot?.version >= 4 && pendingInputs().length) {
    flushReel();
    return;
  }
  if (queued) return;
  // Leave headroom for a slow response within the 2500 ms seat lease.
  const quiet = r.capacity === 1 || (r.size > 1 && peers.count() === r.size - 1);
  const approaching = me.phase === 'WAITING' && me.track &&
    me.track.start + me.track.duration - clock() > 1500;
  const delay = r.watch ? 1200 : held ? 150 : me.phase === 'IDLE' ? (quiet ? 1250 : 650)
    : approaching ? 600 : me.phase === 'REELING' ? 120 : 190;
  if (Date.now() - lastPoll < delay) return;
  if (held) control(true);
  else safe(() => send('poll'));
}, 35);
let slowFrames = 0, cooldown = 0;
let frame = 0,
  raf = 0;
function draw(ms) {
  raf = requestAnimationFrame(draw);
  drawColumn(me?.reelSnapshot ? $('#column') : null);
  const reeling = stage === 'room' && !!me?.reelSnapshot && !r.watch;
  const fast = smooth && ms >= cooldown && !reeling && !p?.settings.reduced;
  if (!p || ms - frame < (p.settings.reduced ? 100 : reeling ? 48 : fast ? 16 : 32)) return;
  if (fast) {
    slowFrames = ms - frame > 25 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames >= 6) {
      cooldown = ms + 10000;
      slowFrames = 0;
    }
  }
  frame = ms;
  const aquariumWater = $('dialog[open] #aquarium-water');
  if (aquariumWater) {
    paintAquarium(aquariumWater, tank, ms, p.settings.reduced);
    return;
  }
  const canvas = $('#water');
  if (canvas) {
    const start = metrics && performance.now();
    const renderer = lake.draw(canvas, stage === 'room' ? r : null, point, clock(), p.settings, peers, reeling);
    if (renderer) metrics?.scene(ms, performance.now() - start, peers.count(), renderer);
  }
  const demo = $('dialog[open] canvas.preview');
  if (demo) {
    const time = ms % 4500;
    const actor = {
      key: 'demo',
      point: [0.15, 0.6],
      skin: previewSkin,
      phase: time < 600 ? 'CASTING' : time < 1600 ? 'WAITING' : time < 3500 ? 'REELING' : 'IDLE',
      held: true,
      direction: 1,
      water: ms + 600 - time,
      hooked: ms + 1600 - time,
      result: time >= 3500 ? { id: 'F07', at: ms + 3500 - time, landing: [179, 237] } : null,
    };
    paint(demo, { zone: 0, me: 'demo', people: [actor] }, point, ms, p.settings, true);
  }
}
const lab = metrics && new URLSearchParams(location.search).get('reelLab');
const labMode = ['local', 'still', 'plain'].includes(lab);
if (labMode) mountReelLab(app, lab);
else {
  raf = requestAnimationFrame(draw);
  metrics?.running(true);
}
listen(window, 'pagehide', (event) => {
  if (labMode) return;
  stop();
  cancelAnimationFrame(raf);
  raf = 0;
  metrics?.running(false);
  peers.reset();
  releaseCanvases();
  invalidateReel();
  if (!event.persisted) {
    lake.stop();
    clearInterval(pollTimer);
    clearTimeout(clear);
    lifetime.abort();
  }
});
listen(window, 'pageshow', (event) => {
  if (labMode || !event.persisted || raf) return;
  raf = requestAnimationFrame(draw);
  metrics?.running(true);
  if (stage === 'room') safe(() => send('poll'));
});
if (!labMode) safe(async () => {
  const image = new Image();
  image.src = portraits;
  try {
    await image.decode();
    setAtlas(image);
  } catch {
    // The procedural models also work on browsers without WebP decoding.
  }
  await home();
  if ($('#code').value && !r) await handle('preview');
});
