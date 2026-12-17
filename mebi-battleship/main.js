import {
  types,
  ships,
  body,
  clockwise,
  rotateShip,
  validate,
  randomFleet,
  cells,
  label,
  levels,
  rules,
  sunk,
  aim,
  quote,
  validStake,
} from './rules.js';
import { colors, catalog, tiers, gearDefault } from './catalog.js';
import { harbor, model, effect } from './art.js';
const $ = (s) => document.querySelector(s);
const app = $('#app'),
  modal = $('#modal');
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const tab = uid(),
  money = (n) => n.toLocaleString('vi-VN') + ' Công Đức';
let g,
  profile,
  screen = 'home',
  busy = false,
  polling = false,
  offset = 0,
  selected = [],
  fleet = [],
  type = types[0],
  step = 1,
  expanded = false,
  replay = false,
  round = 0;
let sound = localStorage.navalSound !== 'off',
  audio,
  timer,
  fxOn = true,
  focusTarget;
const options = { rule: 'classic', format: 3, level: 1 };
const button = (op, text, cls = '', disabled = false) =>
  `<button data-op="${op}" class="${cls}" ${disabled ? 'disabled' : ''}>${text}</button>`;
const select = (key, labels, value) =>
  `<select id="${key}">${Object.entries(labels)
    .map(([id, name]) => `<option value="${id}" ${id == value ? 'selected' : ''}>${name}</option>`)
    .join('')}</select>`;
const title = (name, extra = '') => `<div class="bar"><h2>${name}</h2>${extra}</div>`;
const coins = () => `<span class="coin">● ${money(profile.bag.balance)}</span>`;
function notify(message) {
  $('#toast').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#toast').textContent = ''), 3500);
}
function dialog(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
function beep(freq) {
  if (!sound || !audio) return;
  const o = audio.createOscillator(),
    v = audio.createGain();
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(freq * 0.4, audio.currentTime + 0.2);
  v.gain.value = 0.08;
  v.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.23);
}
function audioLabel() {
  $('#sound').textContent = sound ? 'Âm bật' : 'Âm tắt';
}
audioLabel();
$('#sound').onclick = () => {
  sound = !sound;
  localStorage.navalSound = sound ? 'on' : 'off';
  audioLabel();
};
async function send(op, details = {}) {
  const payload = JSON.stringify({
    id: uid(),
    tab,
    op,
    seriesId: g?.seriesId,
    matchId: g?.matchId,
    turn: g?.turn,
    ...details,
  });
  for (let n = 0; n < 2; n++) {
    let res;
    try {
      res = await fetch('/__game/mebi-battleship/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      if (!n) continue;
      throw Error('Mất mạng, đang thử kết nối lại');
    }
    if (res.status === 401) throw Error('Hãy đăng nhập lại từ sảnh');
    const data = await res.json();
    if (!res.ok) throw Error(data.error || 'Không thể kết nối');
    offset = data.now - Date.now();
    return data;
  }
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    notify(e.message);
    if (e.message.includes('Phiên cũ')) {
      screen = 'old';
      app.innerHTML = `<section>${e.message} ${button('home', 'Về cảng')}</section>`;
    }
    if (!profile) app.innerHTML = `<section>${button('home', 'Thử lại')}</section>`;
  } finally {
    busy = false;
  }
}
const summary = (o) =>
  `${rules[o.rule]} · BO${o.format} · 90 giây xếp tàu · ${o.rule === 'classic' ? 30 : 60} giây/lượt`;
function stakeInfo(stake) {
  const { pot, fee, prize } = quote(stake);
  return `Mỗi người cược ${money(stake)} cho cả trận. Tổng ${pot} · Mebi Bank thu 20% (${fee}) · Người thắng nhận ${money(prize)}.`;
}
function help() {
  dialog(
    `${harbor}<h2>Hải đội Mebi</h2><p>1. Xếp 5 tàu ngang hoặc dọc. Các tàu được chạm nhau.</p><p>2. Chọn ô rồi khai hỏa. Trúng hoặc đánh chìm tàu thì được bắn tiếp.</p><p>3. Đánh chìm cả hạm đội để thắng.</p><p>○ Trượt　<span class="danger">× Trúng　✹ Chìm</span></p><p>Salvo bắn một loạt theo số tàu còn nổi. Trúng ít nhất một ô thì được bắn thêm một loạt. Chế độ bí mật chỉ báo tên khi chìm. Sau ba lần trượt liên tiếp, hải đăng gợi ý một tọa độ từ nhật ký của bạn.</p><small>Dùng mũi tên, Space để chọn, R để xoay, Esc để xóa và Enter để bắn.</small><nav>${button('close', 'Bỏ qua')}${button('close', 'Đã hiểu', 'primary')}</nav>`,
  );
}
async function home() {
  profile = await send('home');
  screen = 'home';
  g = null;
  replay = false;
  app.innerHTML = `<section class="hero">${harbor}<div><span class="tag">HẢI ĐỘI MEBI　/　01</span><h1>MebiBattleShip</h1><p>Xếp hạm đội, đọc dấu sóng và tìm tàu đối phương trên vùng biển 10 × 10.</p>${coins()}</div></section>
 ${profile.active ? `<nav>${button('resume', 'Tiếp tục trận', 'primary')}</nav>` : ''}
 <div class="layout"><section>${title('Ra khơi', '<small>Đấu máy miễn phí</small>')}
 <div class="fields"><label>Luật chơi${select('rule', rules, options.rule)}</label><label>Thể thức${select('format', { 1: 'BO1 · Một ván', 3: 'BO3 · Thắng hai ván' }, options.format)}</label>
 <label>Độ khó máy${select('level', levels, options.level)}</label><label>Tên thuyền trưởng<input id="name" maxlength="24" placeholder="Thuyền trưởng"></label></div>
 <p class="rule" id="details"></p>
 <div class="row">${button('bot', 'Chơi với máy', 'primary', !!profile.active)}${button('create', 'Tạo phòng 1v1', 'blue', !!profile.active)}</div></section>
 <section><h2>Vào phòng bạn bè</h2><p>Nhập mã 6 ký tự từ chủ phòng.</p><div class="row"><input aria-label="Mã phòng" id="code" placeholder="Mã phòng" maxlength="6">${button('preview', 'Nhập mã', 'blue', !!profile.active)}</div>
 <p class="rule">1v1 · Hai bên cược bằng nhau. Mebi Bank thu 20% tổng cược, người thắng nhận phần còn lại. Trận hủy hoàn đủ tiền cược.</p><p>+10 Công Đức mỗi tàu đánh chìm ở cả hai chế độ.</p></section></div>
 <nav>${button('shop', 'Cửa hàng')}${button('bag', 'Kho đồ')}${button('past', 'Lịch sử')}${button('help', 'Cách chơi')}</nav>`;
  $('#name').value = localStorage.navalName || '';
  $('#code').value = new URLSearchParams(location.search).get('room') || '';
  function update() {
    Object.assign(options, {
      rule: $('#rule').value,
      format: +$('#format').value,
      level: +$('#level').value,
    });
    $('#details').textContent = '1v1 · ' + summary(options);
  }
  app.querySelectorAll('select').forEach((s) => (s.onchange = update));
  update();
  if (!profile.tutorial) {
    help();
    await send('tutorial');
  }
}
function historyPage() {
  app.innerHTML = `<section>${title('Lịch sử', button('home', 'Về cảng'))}<div class="tray">${profile.past.map((r, i) => button('past-' + i, `${new Date(r.started).toLocaleDateString('vi-VN')} · ${rules[r.rule]} · ${r.phase === 'cancelled' ? 'Hủy' : r.winner ? 'Thắng' : 'Thua'} ${r.score.join('–')}`)).join('') || 'Chưa có trận nào.'}</div></section>`;
}
const description = (s) =>
  label(s.at) +
  ' · ' +
  { MISS: 'Trượt', HIT: 'Trúng ', SUNK: 'Chìm ' }[s.result] +
  (s.type ? ships[s.type][1] : s.result === 'HIT' ? 'mục tiêu' : '');
function board(id, boats, shots, gear, interactive = false) {
  const pos = (i) => `grid-area:${Math.floor(i / 10) + 2}/${(i % 10) + 2}`;
  const marks = new Map(shots.map((s) => [s.at, s]));
  return `<div class="board" id="${id}"><small></small>${cells
    .slice(0, 10)
    .map((i) => `<small>${i + 1}</small>`)
    .join('')}
 ${cells
   .map((i) => {
     const shot = marks.get(i),
       index = id === 'target' ? selected.indexOf(i) : -1;
     const unit = boats.find((p) => body(p).includes(i));
     return `${i % 10 === 0 ? `<small>${label(i)[0]}</small>` : ''}<button class="cell ${shot?.result || ''} ${index >= 0 ? 'aim' : ''}" data-cell="${i}" aria-label="${shot ? description(shot) : label(i) + (unit ? ' ' + ships[unit.type][1] : '') + (index >= 0 ? ' mục tiêu ' + (index + 1) : '')}" style="${pos(i)}" ${!interactive || shot ? 'disabled' : ''} ${id === 'place' && unit ? 'draggable="true"' : ''}><b>${index >= 0 ? index + 1 : shot?.result === 'SUNK' ? '✹' : shot && shot.result !== 'MISS' ? '×' : ''}</b></button>`;
   })
   .join('')}
 ${boats.map((p) => {
   const vertical = Math.abs(p.step) === 10;
   const line = body(p);
   const area = `${pos(Math.min(...line))}/span ${vertical ? line.length : 1}/span ${vertical ? 1 : line.length}`;
   return `<div style="${area};pointer-events:none;z-index:2;display:grid;min-height:0;min-width:0">${model(p.type, gear[types.indexOf(p.type)], p.step)}</div>`;
 }).join('')}</div>`;
}
function clock() {
  const el = $('.clock');
  if (!el || !g) return;
  let left = g.deadline - (g.paused || Date.now() + offset);
  if (g.paused)
    left = Math.min(...g.offline.map((t, i) => (t ? g.budget[i] - Date.now() - offset + t : Infinity)));
  const sec = Math.max(0, Math.ceil(left / 1000));
  el.textContent = g.players[1]?.bot ? 'Không giới hạn' : (g.paused ? 'Mất kết nối · ' : '') + sec + 's';
  el.classList.toggle('low', !g.players[1]?.bot && sec <= 5);
}
setInterval(clock, 250);
function render() {
  const { me: m, phase, players, score, format, records, ready, shots, gear } = g,
    o = 1 - m;
  const head = `<section class="bar"><b>Ván ${Math.max(1, records.length + Number(['placing', 'playing'].includes(phase)))}/${format} · Bạn ${score[m]}–${score[o]} ${players[o]?.name || '…'}</b><small>${rules[g.rule]} · BO${format} ${players[1]?.bot ? levels[g.level] : '· Cược ' + money(g.stake || 0)}</small><span class="clock"></span>${button('leave', 'Rời trận', 'danger')}</section>`;
  if (phase === 'waiting') {
    app.innerHTML = `<section>${title('Phòng 1v1', '<span class="clock"></span>')}<p>${summary(g)}</p><p>${stakeInfo(g.stake || 0)}</p><h1>${g.code}</h1><p>⚓ ${players[0].name} · Đã kết nối</p><p>⚓ Đang chờ người chơi thứ hai…</p><nav>${button('copy', 'Sao chép mã')}${button('link', 'Sao chép link', 'blue')}${button('leave', 'Rời phòng')}</nav></section>`;
  } else if (phase === 'placing') {
    const locked = ready[m] || g.paused;
    app.innerHTML =
      head +
      `<div class="layout"><section>${title('Bố trí hạm đội', `<small>${fleet.length}/5 tàu</small>`)}${board('place', fleet, [], gear[m], !locked)}</section><section><h2>${ready[m] ? 'Đã sẵn sàng' : 'Chọn tàu rồi chọn ô gốc'}</h2><small>Đối thủ ${ready[o] ? 'đã sẵn sàng' : 'đang xếp tàu'}</small>
  <div class="tray">${types.map((t) => button('ship-' + t, model(t, gear[m][types.indexOf(t)]) + ships[t][1] + ' · ' + ships[t][0] + (fleet.some((p) => p.type === t) ? ' ✓' : ''), type === t ? 'selected' : '', locked).replace('<button', '<button draggable="true"')).join('')}</div>
  <div class="row">${button('rotate', 'Xoay 90° ↻ · ' + ({1:'→',10:'↓',[-1]:'←',[-10]:'↑'})[step], '', locked)}${button('remove', 'Về khay', '', locked)}</div><nav>${button('random', 'Ngẫu nhiên', '', locked)}${button('clear', 'Đặt lại', '', locked)}</nav><nav>${button('ready', 'Sẵn sàng', 'primary', locked || fleet.length !== 5)}</nav></section></div>`;
  } else if (phase === 'playing') {
    const mine = shots[m],
      enemy = shots[o],
      myTurn = g.side === m && !g.paused;
    const shootingAgain = shots[g.side].at(-1)?.turn === g.turn - 1;
    const turnLabel = shootingAgain ? (myTurn ? 'Bạn được bắn tiếp' : 'Đối thủ bắn tiếp') : (myTurn ? 'Lượt của bạn' : 'Lượt đối thủ');
    const visible = sunk(mine)
      .filter((s) => s.line)
      .map((s) => ({ type: s.type, at: s.line[0], step: s.line[1] - s.line[0] }));
    const log = shots
      .flatMap((ss, i) => ss.map((s) => ({ ...s, i })))
      .sort((a, b) => a.turn - b.turn)
      .slice(-5)
      .reverse();
    const beacon = mine.length >= 3 && mine.slice(-3).every((s) => s.result === 'MISS');
    app.innerHTML =
      head +
      `<div class="boards"><section class="${expanded ? '' : 'mini'}">${title('Biển nhà · ' + (5 - sunk(enemy).length) + ' tàu', button('expand', expanded ? 'Thu nhỏ' : 'Phóng to', 'miniToggle'))}
  ${board('own', g.fleet, enemy, gear[m])}<div class="log" aria-live="polite"><b>Nhật ký khai hỏa</b>${log.map((s) => `<div>${s.i === m ? 'Bạn' : 'Địch'} · ${description(s)}</div>`).join('')}</div></section>
  <section class="target">${title(g.paused ? 'Tạm dừng' : turnLabel, `<small>Địch còn ${5 - sunk(mine).length} tàu</small>`)}
  ${board('target', visible, mine, gear[o], myTurn)}
  <div class="bar"><b>Đã ngắm ${selected.length}/${g.quota} · ${selected.map(label).join(', ') || '—'}</b>${button('reset', 'Xóa lựa chọn', '', !selected.length)}</div>
  <nav>${button('fire', 'Khai hỏa ' + g.quota + ' phát', 'primary', !myTurn || selected.length !== g.quota)}${beacon ? button('beacon', 'Hải đăng', '', !myTurn) : ''}</nav>
  </section></div><nav>${button('giveup', 'Đầu hàng ván', 'danger', g.paused)}${button('fx', fxOn ? 'Tắt hiệu ứng đối thủ' : 'Bật hiệu ứng đối thủ')}${button('help', 'Cách chơi')}</nav>`;
  } else result();
  clock();
  if (focusTarget) $(focusTarget)?.focus({ preventScroll: true });
}

function result() {
  const { me: m, records, phase, score, payments } = g,
    o = 1 - m,
    between = phase === 'between';
  const r = records[round],
    s = r?.shots[m],
    hits = s?.filter((x) => x.result !== 'MISS').length;
  const total = payments.reduce((a, v) => a + v.amount, 0),
    net = payments.reduce((a, v) => a + (v.net || 0), 0),
    pending = payments.reduce((a, v) => a + (v.net == null ? v.amount : 0), 0);
  const winner = between ? r.winner : g.winner;
  const win = phase === 'cancelled' ? 'Đã hủy' : winner === m ? 'Chiến thắng' : 'Thất bại';
  app.innerHTML = `<section>${title(win + ' · ' + score[m] + '–' + score[o], between ? '<span class="clock"></span>' : button('home', 'Về cảng'))}
 <p>${between ? r.reason : g.reason}</p>
 ${
   r
     ? `<p>${records.map((v, i) => button('round-' + i, `Ván ${i + 1} · ${v.winner === m ? 'Thắng' : 'Thua'} +${v.coins[m]}`, i === round ? 'selected' : '')).join(' ')}</p>
 <p>${r.reason} · ${r.seconds}s · ${s.length} phát · ${hits} trúng (${s.length ? ((100 * hits) / s.length).toFixed(1) : 0}%) · ${sunk(s).length} tàu chìm</p>`
     : ''
 }
 ${g.stake ? `<p>${phase === 'cancelled' ? (g.players.length === 2 ? 'Hoàn cược ' + money(g.stake) + ' · Không thu phí' : 'Chưa trừ tiền cược') : between ? 'Đang giữ ' + money(g.stake) + ' cho cả trận' : stakeInfo(g.stake) + ' Lãi/lỗ cược của bạn ' + money((winner === m ? quote(g.stake).prize : 0) - g.stake)}</p>` : ''}
 <b>Tổng nhận ${money(total)}</b><p>Vào ví ${net} · Trả nợ ${total - pending - net} · Đang xử lý ${pending}</p>
 ${replay ? '' : `<nav>${between ? button('leave', 'Rời trận') : ''}${g.players.length === 2 ? button(between ? 'next' : 'again', g.votes[m] ? 'Đang chờ…' : between ? 'Ván tiếp theo' : g.stake ? 'Đấu lại · Cược ' + money(g.stake) : 'Đấu lại', 'primary', g.votes[m] || payments.some((p) => p.net == null)) : ''}</nav>`}</section>
 ${r ? `<div class="boards"><section><h3>Biển nhà</h3>${board('own', r.fleets[m], r.shots[o], r.gear[m])}</section><section><h3>Biển đối thủ</h3>${board('target', r.fleets[o], r.shots[m], r.gear[o])}</section></div>` : ''}`;
}
function receive(next, quiet = false) {
  const old = g;
  if (old?.seriesId === next.seriesId && next.seq < old.seq) return;
  if (
    old?.seriesId === next.seriesId &&
    next.seq === old.seq &&
    JSON.stringify(next.payments) === JSON.stringify(old.payments)
  )
    return;
  g = next;
  screen = 'game';
  if (old?.turn !== g.turn || old?.matchId !== g.matchId || g.paused) selected = [];
  if (old?.matchId !== g.matchId) {
    type = types[0];
    expanded = false;
    focusTarget = null;
    modal.close();
  }
  if (old?.phase !== g.phase || old?.turn !== g.turn) modal.close();
  fleet = g.fleet || [];
  step = fleet.find((p) => p.type === type)?.step || step;
  round = Math.max(0, g.records.length - 1);
  render();
  if (quiet || old?.phase !== 'playing' || old.matchId !== g.matchId) return;
  const shots = g.shots || g.records.at(-1)?.shots;
  shots?.forEach((list, i) => {
    const added = list.slice(old.shots[i].length);
    if (i !== g.me && !fxOn) return;
    added.forEach((s, n) => {
      const el = $(`#${i === g.me ? 'target' : 'own'} [data-cell="${s.at}"]`);
      if (!el) return;
      const tier = old.gear[i][5];
      setTimeout(() => {
        if (!el.isConnected) return;
        el.insertAdjacentHTML('beforeend', effect(tier, 'launch') + effect(tier, s.result));
        setTimeout(() => el.querySelectorAll('.fx').forEach((f) => f.remove()), 600);
        beep(s.result === 'MISS' ? 460 : 150);
        if (i === g.me && s.result === 'SUNK') notify(description(s) + ' · +10 Công Đức tạm tính');
      }, n * 140);
    });
  });
  if (g.phase === 'finished' && (fxOn || g.winner === g.me))
    app.querySelector('h2')?.insertAdjacentHTML('beforeend', effect(old.gear[g.winner][5], 'win'));
}
setInterval(() => {
  if (screen !== 'game' || replay || busy || polling) return;
  if (['cancelled', 'finished'].includes(g.phase) && !g.payments.some((p) => p.net == null)) {
    if (!g.deadline) return;
    if (Date.now() + offset >= g.deadline) return run(home);
  }
  if (g.players[1]?.bot && (g.phase !== 'playing' || g.side === 0) && !g.payments.some((p) => p.net == null))
    return;
  const snapshot = g;
  polling = true;
  send('poll')
    .then((data) => {
      if (!busy && g === snapshot && screen === 'game') receive(data.game);
    })
    .catch((error) => {
      if (error.message.includes('Phiên cũ'))
        run(() => {
          throw error;
        });
      else notify(error.message);
    })
    .finally(() => (polling = false));
}, 650);

let category = 0,
  bagOnly = false,
  filter = 'all',
  rank = 'all',
  price = 'all';
function shop() {
  screen = 'shop';
  const { gear, owned, available } = profile.bag;
  const used = (x) => (x.effect ? gear[5] === x.tier : gear.slice(0, 5).includes(x.tier));
  const items = catalog.filter(
    (x) =>
      x.effect === category &&
      (!bagOnly || owned[x.sku]) &&
      (filter === 'all' || (filter === 'used' ? used(x) : owned[x.sku])) &&
      (rank === 'all' || rank == x.tier) &&
      (price === 'all' || x.price <= available),
  );
  app.innerHTML = `<section>${title(bagOnly ? 'Kho đồ' : 'Cửa hàng', coins())}<nav>${button('skin', 'Skin hạm đội', !category ? 'blue' : '')}${button('effect', 'Hiệu ứng chiến đấu', category ? 'blue' : '')}${button('home', 'Về cảng')}</nav>
 <nav>${select('rank', { all: 'Mọi bậc', ...tiers }, rank)}${select('filter', { all: 'Tất cả', owned: 'Đã sở hữu', used: 'Đang dùng' }, filter)}${select('price', { all: 'Mọi giá', ok: 'Đủ tiền' }, price)}${bagOnly ? button('default', 'Khôi phục mặc định') : ''}</nav></section>
 <div class="products">${
   items
     .map(
       (
         x,
       ) => `<article class="product"><small style="color:${colors[x.tier]}">${tiers[x.tier]} · ${category ? '5 hiệu ứng' : '5 tàu'}</small><h2>${x.name}</h2><div class="sample">${category ? effect(x.tier, 'SUNK') : model('BATTLESHIP', x.tier)}</div>
 <b>${used(x) ? 'Đang dùng' : owned[x.sku] ? 'Đã sở hữu' : money(x.price)}</b>
 <nav>${button('sample-' + x.sku, 'Xem thử')}${owned[x.sku] ? button('wear-' + x.sku, 'Trang bị', 'blue') : button('ask-' + x.sku, 'Mua', 'primary')}</nav></article>`,
     )
     .join('') || 'Không có vật phẩm phù hợp.'
 }</div>`;
  $('#filter').onchange = (e) => {
    filter = e.target.value;
    shop();
  };
  $('#rank').onchange = (e) => {
    rank = e.target.value;
    shop();
  };
  $('#price').onchange = (e) => {
    price = e.target.value;
    shop();
  };
}
function preview(x) {
  const names = x.effect
    ? ['Khai hỏa', 'Trượt', 'Trúng', 'Chìm', 'Chiến thắng']
    : types.map((t) => ships[t][1]);
  dialog(
    `<h2>${x.name}</h2>${select('demo', names, 0)}<div class="sample tall"></div><nav>${x.effect ? '' : button('flip', 'Xoay')}${button('close', 'Đóng')}</nav>`,
  );
  let previewStep = 1;
  const draw = () => {
    const n = +$('#demo').value;
    $('#modal .sample').innerHTML = x.effect
      ? effect(x.tier, ['launch', 'MISS', 'HIT', 'SUNK', 'win'][n])
      : model(types[n], x.tier, previewStep);
  };
  $('#demo').onchange = draw;
  if (!x.effect)
    $('#modal [data-op=flip]').onclick = () => {
      previewStep = clockwise(previewStep);
      draw();
    };
  draw();
}
function equip(x) {
  dialog(
    `<h2>${x.name}</h2>${x.effect ? 'Gói hiệu ứng chiến đấu' : select('part', { all: 'Áp dụng cả đội', ...types.map((t) => ships[t][1]) }, 'all')}<p>Có hiệu lực từ ván tiếp theo.</p><nav>${button('close', 'Để sau')}${button('apply-' + x.sku, 'Lưu', 'primary')}</nav>`,
  );
}
async function save(next) {
  const clean = validate(next, false);
  receive((await send('save', { fleet: clean, draft: g.draft })).game);
}
function move(at) {
  return [...fleet.filter((p) => p.type !== type), { type, at, step }];
}
function choose(t) {
  type = t;
  step = fleet.find((p) => p.type === t)?.step || 1;
}
async function cell(at) {
  if (g.phase === 'placing') {
    await save(move(at));
    const missing = types.find((t) => !fleet.some((p) => p.type === t));
    if (missing) {
      choose(missing);
      render();
    }
  } else if (g.phase === 'playing') {
    if (selected.includes(at)) selected = selected.filter((i) => i !== at);
    else if (selected.length < g.quota) selected.push(at);
    else if (g.quota === 1) selected = [at];
    else return notify('Đã đủ mục tiêu');
    render();
  }
}
async function handle(op) {
  const [key, arg] = op.split('-');
  const item = catalog.find((x) => x.sku === arg);
  switch (key) {
    case 'home':
      return home();
    case 'help':
      return help();
    case 'close':
      return modal.close();
    case 'shop':
    case 'bag':
      bagOnly = key === 'bag';
      filter = rank = price = 'all';
      return shop();
    case 'skin':
    case 'effect':
      category = Number(key === 'effect');
      return shop();
    case 'sample':
      return preview(item);
    case 'ask': {
      const amount = profile.bag.available - item.price;
      return dialog(
        `<h2>${item.name}</h2><p>${item.effect ? '5 hiệu ứng' : 'Bộ 5 tàu'} · ${money(item.price)}</p><p>Khả dụng ${money(profile.bag.available)} · ${amount < 0 ? 'Còn thiếu ' + money(-amount) : 'Còn lại ' + money(amount)}</p><nav>${button('close', 'Đóng')}${button('buy-' + arg, 'Xác nhận mua', 'primary', amount < 0)}</nav>`,
      );
    }
    case 'buy':
      modal.close();
      profile = await send('buy', { sku: item.sku, version: item.version });
      shop();
      return dialog(
        `<h2>Đã mua ${item.name}</h2><nav>${button('close', 'Để sau')}${button('wear-' + arg, 'Trang bị ngay', 'primary')}</nav>`,
      );
    case 'wear':
      return equip(item);
    case 'apply':
    case 'default': {
      const gear =
        key === 'default'
          ? gearDefault()
          : profile.bag.gear.map((v, i) =>
              item.effect
                ? i === 5
                  ? item.tier
                  : v
                : i < 5 && ($('#part').value === 'all' || +$('#part').value === i)
                  ? item.tier
                  : v,
            );
      modal.close();
      profile = await send('equip', { gear });
      return shop();
    }
    case 'past':
      if (!arg) return historyPage();
      replay = true;
      return receive((await send('replay', { seriesId: profile.past[arg].seriesId })).game, true);
    case 'round':
      round = +arg;
      return result();
    case 'resume':
      return receive((await send('resume', { seriesId: profile.active })).game, true);
    case 'preview': {
      const { preview: p } = await send('preview', { code: $('#code').value });
      $('#code').value = p.code;
      return dialog(
        `<h2>Phòng ${p.code}</h2><p>${p.host} · ${summary(p)}</p><p>${stakeInfo(p.stake)}</p><input type="hidden" id="stake" value="${p.stake}"><nav>${button('close', 'Hủy')}${button('join', 'Cược ' + p.stake + ' và vào phòng', 'primary')}</nav>`,
      );
    }
    case 'create': {
      dialog(`<h2>Đặt cược 1v1 · BO${options.format}</h2><p>Số dư ${money(profile.bag.balance)}</p>
        <label>Công Đức mỗi người<input id="stake" type="number" min="1" step="1" inputmode="numeric" placeholder="Nhập mức cược"></label>
        <p id="quote"></p><small>Trừ cả hai ví khi đủ người. Phí được làm tròn đến Công Đức gần nhất.</small>
        <nav>${button('close', 'Hủy')}${button('host', 'Tạo phòng', 'primary', true)}</nav>`);
      $('#stake').oninput = () => {
        const n = +$('#stake').value;
        $('#quote').textContent = validStake(n) ? stakeInfo(n) : 'Nhập số nguyên dương';
        $('[data-op=host]').disabled = !validStake(n);
      };
      return $('#stake').focus();
    }
    case 'bot':
    case 'host':
    case 'join':
      modal.close();
      localStorage.navalName = $('#name').value.trim();
      return receive(
        (
          await send(key === 'host' ? 'create' : key, {
            ...options,
            stake: key === 'bot' ? 0 : +$('#stake').value,
            name: localStorage.navalName,
            code: $('#code').value,
          })
        ).game,
      );
    case 'copy':
    case 'link': {
      const value = key === 'copy' ? g.code : location.origin + '/mebi-battleship?room=' + g.code;
      try {
        await navigator.clipboard.writeText(value);
        notify('Đã sao chép');
      } catch {
        prompt('Sao chép', value);
      }
      return;
    }
    case 'ship':
      choose(arg);
      return render();
    case 'random':
      return save(randomFleet());
    case 'clear':
      return save([]);
    case 'remove':
      return save(fleet.filter((p) => p.type !== type));
    case 'rotate': {
      const p = fleet.find((p) => p.type === type);
      if (p) return save(fleet.map((ship) => ship === p ? rotateShip(ship) : ship));
      step = clockwise(step);
      return render();
    }
    case 'ready':
      return receive((await send(key, { fleet, draft: g.draft })).game);
    case 'reset':
      selected = [];
      return render();
    case 'expand':
      expanded = !expanded;
      return render();
    case 'fx':
      fxOn = !fxOn;
      return render();
    case 'beacon':
      return notify('Hải đăng gợi ý ' + label(aim(g.shots[g.me], 1, 2, () => 0.5)[0]) + ' từ các ô đã bắn');
    case 'fire':
    case 'next':
    case 'again':
      return receive((await send(key, { targets: selected, stake: g.stake })).game);
    case 'leave':
    case 'giveup':
      return dialog(
        `<h2>${key === 'giveup' ? 'Đầu hàng ván này?' : 'Rời cả trận?'}</h2><nav>${button('close', 'Ở lại')}${button('yes-' + key, 'Xác nhận', 'danger')}</nav>`,
      );
    case 'yes':
      modal.close();
      return receive((await send(arg)).game);
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  if (sound && window.AudioContext) audio ??= new AudioContext();
  if (el.dataset.cell) {
    focusTarget = `#${el.parentElement.id} [data-cell="${el.dataset.cell}"]`;
    run(() => cell(+el.dataset.cell));
  } else if (el.dataset.op) run(() => handle(el.dataset.op));
});
function clearGhost() {
  document.querySelectorAll('.good,.bad').forEach((el) => el.classList.remove('good', 'bad'));
}
function ghost(e) {
  const el = e.target.closest('#place .cell:enabled');
  if (!el) return;
  clearGhost();
  const next = move(+el.dataset.cell);
  let state = 'good';
  try {
    validate(next, false);
  } catch {
    state = 'bad';
  }
  for (let n = 0; n < ships[type][0]; n++) {
    const at = +el.dataset.cell;
    if (Math.abs(step) === 1 && Math.floor((at + n * step) / 10) !== Math.floor(at / 10)) break;
    $(`#place [data-cell="${at + n * step}"]`)?.classList.add(state);
  }
}
app.onpointerover = ghost;
app.onpointerout = clearGhost;
app.ondragstart = (e) => {
  const el = e.target.closest('[draggable=true]');
  if (!el) return;
  choose(el.dataset.op?.split('-')[1] || fleet.find((p) => body(p).includes(+el.dataset.cell)).type);
  e.dataTransfer.setData('text/plain', type);
};
app.ondragover = (e) => {
  e.preventDefault();
  ghost(e);
};
app.ondrop = (e) => {
  e.preventDefault();
  clearGhost();
  const el = e.target.closest('#place .cell:enabled');
  if (el) run(() => save(move(+el.dataset.cell)));
};
document.onkeydown = (e) => {
  if (modal.open || screen !== 'game' || e.target.matches('input,select') || replay) return;
  if (e.key.toLowerCase() === 'r' && g.phase === 'placing') $('[data-op=rotate]')?.click();
  if (e.key === 'Escape') $('[data-op=reset]')?.click();
  const el = e.target.closest('.cell');
  if (!el) return;
  if (e.key === 'Enter' && g.phase === 'playing') {
    e.preventDefault();
    $('[data-op=fire]')?.click();
  }
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 10, ArrowUp: -10 }[e.key];
  if (d) {
    e.preventDefault();
    let i = +el.dataset.cell;
    while (true) {
      if (Math.abs(d) === 1 && (i + d < 0 || Math.floor(i / 10) !== Math.floor((i + d) / 10))) return;
      const next = el.parentElement.querySelector(`[data-cell="${(i += d)}"]`);
      if (!next) return;
      if (!next.disabled) return next.focus();
    }
  }
};
run(home);
