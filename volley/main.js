import { sunsetBeach } from './maps/sunset-beach.js';
import { createWardrobe, thumbnail } from './wardrobe.js';
import { MatchView } from './network.js';
import { enableAudio, impactSound } from './impact.js';
import { AIM_X, AIM_Z, COURT_SCALE, LENGTH, servePower, botInput, createMatch, neutral, setInput, snapshot, stepMatch, STEP } from './physics.js';
import { createCourt } from './court.js';

const $ = id => document.getElementById(id);
const canvas = $('court');
const court = createCourt(canvas, $('scenery'), sunsetBeach);
$('map-name').textContent = sunsetBeach.name.toLocaleUpperCase('vi');
const sliders = $('camera').querySelectorAll('input');
function displayCamera() {
  for (const input of sliders) {
    input.value = court.view[input.name];
    const unit = input.step === '0.1' ? ' m' : '°';
    input.previousElementSibling.value = input.value.replace('.', ',') + unit;
  }
}
$('camera').addEventListener('input', event => {
  const input = event.target;
  court.view[input.name] = input.valueAsNumber;
  displayCamera();
});
$('reset-camera').onclick = () => {
  court.resetView();
  displayCamera();
};
displayCamera();
const keys = new Set();
const hitKeys = { KeyE: 'set', KeyJ: 'pass', KeyK: 'set', KeyF: 'spike', KeyQ: 'block' };
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyC']);
const labels = ['San hô', 'Bạc hà'];
const touchScreen = matchMedia('(pointer: coarse)').matches;
const rooms = [1, 2, 3].map(number => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.room = number;
  button.innerHTML = '<strong>Phòng ' + number + '</strong><span class="count"></span><span class="status"></span><span class="arrow" aria-hidden="true">↗</span>';
  button.onclick = () => connect(number);
  $('rooms').append(button);
  return { number, button, watcher: null, retry: null };
});

function roomUrl(number) {
  const url = new URL('/__game/volley/ws', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('room', number);
  return url;
}

function roomStatus(entry, status) {
  const { button } = entry;
  const full = status?.count >= 12;
  button.disabled = !status || full || status.playing;
  button.querySelector('.count').textContent = status ? status.count + ' / 12' : '—';
  button.querySelector('.status').textContent = !status ? 'Đang kết nối…'
    : status.playing ? 'Đang thi đấu' : full ? 'Đã đủ người' : status.count ? 'Đang chờ' : 'Còn trống';
}

function watch(entry) {
  if (entry.watcher) return;
  roomStatus(entry, null);
  const url = roomUrl(entry.number);
  url.searchParams.set('watch', '1');
  const ws = new WebSocket(url);
  entry.watcher = ws;
  ws.onmessage = event => {
    if (ws === entry.watcher) roomStatus(entry, JSON.parse(event.data));
  };
  ws.onclose = () => {
    if (entry.watcher !== ws) return;
    entry.watcher = null;
    roomStatus(entry, null);
    entry.retry = setTimeout(() => watch(entry), 2000);
  };
}

function stopWatching(entry) {
  clearTimeout(entry.retry);
  const ws = entry.watcher;
  entry.watcher = null;
  ws?.close();
}

let socket = null;
let playerId = '';
let side = 0;
let room = '';
let isHost = false;
let solo = null;
let state = null;
let drawn = null;
let panel = 'menu';
let aim = { x: 0, z: 5.5 * COURT_SCALE };
let pointer = null;
let pendingHit = '';
let pendingJump = false;
let charging = null;
let pendingPower = 0;
let lastContact = null;
let feedbackUntil = 0;
const actions = {
  serve: 'Phát bóng', jumpServe: 'Nhảy phát', pass: 'Đỡ bóng', set: 'Chuyền hai',
  slide: 'Cứu bóng', spike: 'Đập bóng', block: 'Chắn bóng'
};

document.addEventListener('pointerdown', enableAudio, { capture: true });
document.addEventListener('keydown', enableAudio, { capture: true });

function serving() {
  return state?.phase === 'serve' && state.server === playerId;
}

function updateFeedback(now) {
  $('power').hidden = !serving();
  if (serving()) {
    const power = charging === null ? 0 : servePower((now - charging) / 1000);
    const percent = Math.round(Math.max(0, power) * 100) + '%';
    $('needle').style.marginLeft = percent;
    $('percent').textContent = percent;
  } else charging = null;

  const contact = state?.contact;
  if (contact && contact.seq !== lastContact) {
    lastContact = contact.seq;
    impactSound(contact.action, contact.quality);
    if (contact.id === playerId) {
      $('feedback').textContent = actions[contact.action] + (contact.quality >= 0.83 ? ' · Chuẩn nhịp!' : '');
      feedbackUntil = now + 650;
    }
  }
  $('feedback').hidden = now >= feedbackUntil || !contact;
}
let lastFrame = performance.now();
let online = null;
let ping = 0;
let pingTimer;

function pingRoom() {
  send({ t: 'ping', sent: performance.now() });
}
let accumulator = 0;
let lastDisplay = '';

try { $('name').value = localStorage.getItem('volley-name') || ''; } catch {}
function notice(message = '') {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

function show(next) {
  panel = next;
  document.body.dataset.screen = panel;
  rooms.forEach(panel === 'menu' ? watch : stopWatching);
  $('rooms').inert = Boolean(socket);
  $('practice').hidden = panel !== 'menu' || Boolean(socket);
  $('profile').hidden = panel === 'match';
  $('identity').hidden = panel !== 'menu';
  $('leave').textContent = panel === 'lobby' ? 'Rời phòng' : 'Rời sân';
  for (const panel of document.querySelectorAll('.controls')) panel.open = false;
  wardrobe.show(side, panel === 'match');
  $('menu').hidden = panel !== 'menu';
  $('lobby').hidden = panel !== 'lobby';
  $('match-panel').hidden = true;
  $('again').disabled = false;
  $('ready-count').textContent = '';
  $('leave').hidden = panel === 'menu' && !socket;
  $('touch').hidden = panel !== 'match';
  $('mode').textContent = panel === 'menu' ? 'SÂN TRỐNG' : solo ? 'TẬP VỚI MÁY' : 'PHÒNG ' + room;
}

function playerName() {
  const name = $('name').value.trim().slice(0, 20) || 'Bạn';
  try { localStorage.setItem('volley-name', name); } catch {}
  return name;
}

function send(message) {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 32768) {
    socket.send(JSON.stringify(message));
  }
}

function resetControls() {
  keys.clear();
  charging = null;
  pendingPower = 0;
  pointer = null;
  pendingHit = '';
  pendingJump = false;
}

function leave(message = '') {
  const connection = socket;
  socket = null;
  clearInterval(pingTimer);
  ping = 0;
  $('ping').hidden = true;
  online = null;
  if (connection && connection.readyState < WebSocket.CLOSING) connection.close();
  solo = null;
  state = null;
  drawn = null;
  side = 0;
  isHost = false;
  playerId = '';
  lastDisplay = '';
  resetControls();
  resetPreview();
  show('menu');
  notice(message);
  updateDisplay(preview, true);
}

function connect(number) {
  if (socket) return;
  room = number;
  const url = roomUrl(number);
  url.searchParams.set('name', playerName());
  url.searchParams.set('look', wardrobe.look);
  const connection = new WebSocket(url);
  socket = connection;
  $('leave').hidden = false;
  $('leave').textContent = 'Hủy';
  $('rooms').inert = true;
  $('practice').hidden = true;
  notice('Đang vào phòng ' + number + '…');

  connection.addEventListener('message', ({ data }) => {
    if (socket !== connection) return;
    const message = JSON.parse(data);
    if (message.t === 'hello') {
      playerId = message.id;
      pingRoom();
      pingTimer = setInterval(pingRoom, 2000);
    } else if (message.t === 'pong') {
      send({ t: 'echo', probe: message.probe });
      ping = Math.max(0, performance.now() - message.sent);
      $('ping').hidden = false;
      $('ping').textContent = 'Ping ' + Math.round(ping) + ' ms';
    } else if (message.t === 'lobby') {
      renderLobby(message);
    } else if (message.t === 'match') {
      if (panel !== 'match' || (state?.phase === 'over' && message.state.phase === 'serve')) {
        begin();
        online = new MatchView(playerId);
        accumulator = 0;
      }
      if (isHost !== (message.host === playerId)) lastDisplay = '';
      isHost = message.host === playerId;
      state = message.state;
      online.receive(state, performance.now(), ping);
      if (message.ready) {
        $('again').disabled = message.ready.includes(playerId);
        $('ready-count').textContent = message.ready.length + '/' + state.players.length + ' muốn chơi lại';
      }
    } else if (message.t === 'error') {
      leave(message.message);
    } else if (message.t === 'notice') notice(message.message);
  });
  connection.addEventListener('close', () => {
    if (socket === connection) leave('Đã mất kết nối. Bạn có thể thử vào phòng lại.');
  });
}

function renderLobby(message) {
  const me = message.players.find(player => player.id === playerId);
  if (!me) return;
  const comingFromMatch = panel === 'match';
  online = null;
  state = null;
  drawn = null;
  resetControls();
  isHost = message.host === playerId;
  side = me.side;
  preview.phase = 'lobby';
  const counts = [0, 0];
  preview.players = message.players.map(player => {
    const slot = counts[player.side]++;
    const size = message.players.filter(other => other.side === player.side).length;
    const row = Math.floor(slot / 3);
    const columns = Math.min(3, size - row * 3);
    return {
      ...player, x: (slot % 3 - (columns - 1) / 2) * 3 * COURT_SCALE, y: 0,
      z: (player.side ? 1 : -1) * (row ? 2.6 : 6.2) * COURT_SCALE
    };
  });
  preview.ball = null;
  $('room-title').textContent = 'Phòng ' + room;
  for (const team of [0, 1]) {
    const members = message.players.filter(player => player.side === team);
    const names = members.map(player => {
      const line = document.createElement('li');
      const tag = player.id === playerId ? ' (bạn)' : '';
      line.textContent = player.name + tag + (player.id === message.host ? ' · Chủ phòng' : '');
      line.prepend(thumbnail(player.look, team));
      return line;
    });
    $('team' + team).replaceChildren(...names);
    const button = document.querySelector('[data-team="' + team + '"]');
    button.disabled = team === side || members.length >= 6;
    button.textContent = (team === side ? '✓ ' : 'Vào đội ') + labels[team] + ' · ' + members.length + '/6';
  }
  $('start').hidden = !isHost;
  const playable = message.players.some(player => player.side === 0) && message.players.some(player => player.side === 1);
  $('start').disabled = !playable;
  $('wait-host').hidden = isHost && playable;
  $('wait-host').textContent = isHost ? 'Mỗi đội cần ít nhất một người.' : 'Đang đợi chủ phòng bắt đầu.';
  if (comingFromMatch) lastDisplay = '';
  show('lobby');
  notice(message.notice || '');
  updateDisplay(preview, true);
}

function begin() {
  drawn = null;
  lastDisplay = '';
  aim = { x: 0, z: (side ? -5.5 : 5.5) * COURT_SCALE };
  resetControls();
  document.activeElement?.blur();
  lastContact = null;
  show('match');
  notice();
}

function practice() {
  side = 0;
  playerId = 'you';
  accumulator = 0;
  solo = createMatch([{ id: playerId, name: playerName(), side, look: wardrobe.look }, { id: 'bot', name: 'Máy', side: 1 }]);
  state = snapshot(solo);
  begin();
}

$('practice').addEventListener('click', () => { if (!socket) practice(); });
$('leave').addEventListener('click', () => leave());
$('start').addEventListener('click', () => send({ t: 'start' }));
$('home').addEventListener('click', () => leave());
$('again').addEventListener('click', () => {
  if (solo) practice();
  else send({ t: 'again' });
});
for (const button of document.querySelectorAll('[data-team]')) {
  button.addEventListener('click', () => send({ t: 'team', side: Number(button.dataset.team) }));
}
function queueKey(code) {
  if (code === 'KeyC') { court.toggleView(); return displayCamera(); }
  if (hitKeys[code]) pendingHit = hitKeys[code];
  if (code === 'Space') pendingJump = true;
  keys.add(code);
}

window.addEventListener('keydown', event => {
  if (panel !== 'match' || state?.phase === 'over') return;
  if (event.target.closest?.('#camera')) {
    if (event.code.startsWith('Arrow') || event.code === 'Space' && event.target.matches('button, summary')) return;
  } else if (event.target.closest?.('input, button, a, summary')) return;
  if (!movementKeys.has(event.code) && !hitKeys[event.code]) return;
  event.preventDefault();
  if (!event.repeat) queueKey(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => {
  resetControls();
  if (online) send({ t: 'input', ...neutral });
});
document.addEventListener('visibilitychange', () => { if (document.hidden) resetControls(); });

function pointAt(event) {
  if (panel !== 'match') return;
  pointer = { x: event.clientX, y: event.clientY };
  refreshAim();
}

function refreshAim() {
  if (!pointer) return;
  const rect = canvas.getBoundingClientRect();
  const target = court.ground(pointer.x - rect.left, pointer.y - rect.top);
  aim = {
    x: Math.max(-AIM_X, Math.min(AIM_X, target.x)),
    z: Math.max(-AIM_Z, Math.min(AIM_Z, target.z))
  };
}

canvas.addEventListener('wheel', event => {
  if (panel !== 'match') return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
  court.zoomBy(event.deltaY * unit);
  displayCamera();
  pointAt(event);
}, { passive: false });
canvas.addEventListener('pointermove', pointAt);
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('pointerdown', event => {
  if (panel !== 'match') return;
  event.preventDefault();
  document.activeElement?.blur();
  pointAt(event);
  if (event.pointerType !== 'touch') {
    if (event.button === 0 && serving()) {
      charging = performance.now();
      canvas.setPointerCapture(event.pointerId);
    } else if (event.button === 0) pendingHit = 'primary';
    else if (event.button === 2) pendingHit = 'secondary';
  }
});
canvas.addEventListener('pointerup', event => {
  if (event.button !== 0 || charging === null || !serving()) return;
  pointAt(event);
  pendingPower = servePower((performance.now() - charging) / 1000);
  charging = null;
  pendingHit = 'primary';
});
canvas.addEventListener('pointercancel', () => { charging = null; });
for (const button of document.querySelectorAll('[data-key]')) {
  const key = button.dataset.key;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    queueKey(key);
    button.setPointerCapture(event.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, () => keys.delete(key));
  }
}

function input() {
  const pressed = (...codes) => codes.some(code => keys.has(code));
  const sign = side ? -1 : 1;
  return {
    ...neutral,
    x: sign * (Number(pressed('KeyD', 'ArrowRight')) - Number(pressed('KeyA', 'ArrowLeft'))),
    z: sign * (Number(pressed('KeyW', 'ArrowUp')) - Number(pressed('KeyS', 'ArrowDown'))),
    aimX: aim.x, aimZ: aim.z, hit: pendingHit, power: pendingPower, jump: pendingJump,
    jumpHeld: pressed('Space'),
    sprint: pressed('ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight')
  };
}

function updateDisplay(frame, empty = false) {
  const key = [frame.phase, frame.server, frame.score.join('-'), frame.event, frame.touches, frame.lastSide, empty].join('|');
  if (key === lastDisplay) return;
  lastDisplay = key;
  frame.score.forEach((score, index) => { $('score' + index).textContent = String(score).padStart(2, '0'); });
  const winner = frame.score[0] > frame.score[1] ? 0 : 1;
  const callout = empty ? '' :
    frame.phase === 'serve' ? frame.server === playerId ? (touchScreen
      ? 'Bạn phát bóng · Chạm sân rồi chọn Đỡ / Phát'
      : 'Bạn phát bóng · Giữ chuột trái, thả ở vùng xanh') : labels[frame.serve] + ' phát bóng' :
    frame.phase === 'point' ? frame.event :
    frame.phase === 'over' ? labels[winner] + ' thắng trận' : '';
  $('callout').textContent = callout;
  $('callout').hidden = !callout;
  $('rally').hidden = empty || frame.phase !== 'rally';
  $('rally').textContent = labels[frame.lastSide] + ' · ' + frame.touches + '/3 chạm';
  if (empty) return;
  if (frame.phase === 'over') showResults(frame, winner);
}

function showResults(frame, winner) {
  const { rows, mvp } = frame.results;
  const best = rows.find(row => row.id === mvp);
  $('match-title').textContent = labels[winner] + ' thắng trận';
  $('final-score').textContent = frame.score.join(' – ');
  $('mvp').replaceChildren(thumbnail(best.look, best.side), 'MVP · ' + best.name);
  const entries = rows.map(row => {
    const tr = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.className = row.side ? 'mint' : 'coral';
    const person = document.createElement('div');
    person.append(thumbnail(row.look, row.side), row.name + (row.id === playerId ? ' (bạn)' : ''));
    name.append(person);
    tr.append(name);
    if (row.id === mvp) tr.className = 'best';
    for (const field of ['points', 'spikes', 'blocks', 'blockPoints', 'saves', 'errors', 'rating']) {
      const cell = document.createElement('td');
      cell.textContent = row[field];
      tr.append(cell);
    }
    return tr;
  });
  $('stats').replaceChildren(...entries);
  $('match-panel').hidden = false;
  for (const panel of document.querySelectorAll('.controls')) panel.open = false;
}

function smooth(frame, dt) {
  if (!drawn || drawn.phase === 'point' && frame.phase === 'serve') {
    drawn = { ...frame, ball: { ...frame.ball }, players: frame.players.map(player => ({ ...player })) };
    return drawn;
  }
  const blend = 1 - Math.exp(-dt * 32);
  function move(previous, current) {
    return {
      ...current,
      x: previous.x + (current.x - previous.x) * blend,
      y: previous.y + (current.y - previous.y) * blend,
      z: previous.z + (current.z - previous.z) * blend
    };
  }
  drawn = {
    ...frame,
    ball: move(drawn.ball, frame.ball),
    players: frame.players.map(player => move(drawn.players.find(entry => entry.id === player.id) || player, player))
  };
  return drawn;
}

const wardrobe = createWardrobe(look => {
  if (panel === 'menu') preview.players[0].look = look;
  if (panel === 'lobby') send({ t: 'look', look });
});
let preview;
function resetPreview() {
  preview = {
    phase: 'menu', score: [0, 0], ball: null,
    players: [{ id: 'preview', side: 0, look: wardrobe.look, x: 0, y: 0, z: 3 - LENGTH }]
  };
}
resetPreview();
show('menu');

function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  refreshAim();
  if (solo) {
    accumulator += dt;
    if (accumulator >= STEP) {
      setInput(solo, playerId, input());
      pendingHit = '';
      pendingJump = false;
    }
    while (accumulator >= STEP) {
      setInput(solo, 'bot', botInput(solo, 'bot'));
      stepMatch(solo);
      accumulator -= STEP;
    }
    state = snapshot(solo);
  } else if (online && (state.phase === 'serve' || state.phase === 'rally')) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const entry = online.predict(input());
      if (entry.seq % 2 === 0 || pendingHit || pendingJump) send({ t: 'input', ...entry });
      pendingHit = '';
      pendingJump = false;
      accumulator -= STEP;
    }
  } else {
    pendingHit = '';
    pendingJump = false;
  }
  updateFeedback(now);
  if (state) updateDisplay(state);
  const view = online ? online.render(now, dt) : solo ? smooth(state, dt) : preview;
  court.render(view, side, state ? playerId : '', state && state.phase !== 'over' ? aim : null, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
