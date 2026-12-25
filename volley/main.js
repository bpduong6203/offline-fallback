import { botInput, createMatch, neutral, setInput, snapshot, stepMatch, STEP } from './physics.js';
import { createCourt } from './court.js';

const $ = id => document.getElementById(id);
const canvas = $('court');
const court = createCourt(canvas);
const keys = new Set();
const hitKeys = { KeyJ: 'pass', KeyK: 'set', KeyF: 'spike', KeyQ: 'block' };
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']);
const labels = ['San hô', 'Bạc hà'];
const touchScreen = matchMedia('(pointer: coarse)').matches;
const sample = [
  { id: 'preview-a', name: 'San hô', side: 0 },
  { id: 'preview-b', name: 'Bạc hà', side: 1 }
];

let socket = null;
let playerId = '';
let side = 0;
let room = '';
let isHost = false;
let solo = null;
let state = null;
let drawn = null;
let panel = 'menu';
let aim = { x: 0, z: 5.5 };
let pendingHit = '';
let pendingJump = false;
let lastFrame = performance.now();
let lastSend = 0;
let accumulator = 0;
let lastDisplay = '';

try { $('name').value = localStorage.getItem('volley-name') || ''; } catch {}
const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
if (/^[A-Z2-9]{6}$/.test(invited)) {
  $('code').value = invited;
  notice('Bạn được mời vào phòng ' + invited + '. Nhập tên rồi bấm Vào phòng.');
}

function notice(message = '') {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

function show(next) {
  panel = next;
  $('menu').hidden = panel !== 'menu';
  $('lobby').hidden = panel !== 'lobby';
  $('match-panel').hidden = panel !== 'match';
  $('leave').hidden = panel === 'menu' && !socket;
  $('touch').hidden = panel !== 'match';
  $('mode').textContent = panel === 'menu' ? 'SÂN TRỐNG' : solo ? 'TẬP VỚI MÁY' : 'PHÒNG ' + room;
}

function playerName() {
  const name = $('name').value.trim().slice(0, 20) || 'Bạn';
  try { localStorage.setItem('volley-name', name); } catch {}
  return name;
}

function setInvite(code = '') {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

function send(message) {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 32768) {
    socket.send(JSON.stringify(message));
  }
}

function resetControls() {
  keys.clear();
  pendingHit = '';
  pendingJump = false;
}

function leave(message = '', keepInvite = false) {
  const connection = socket;
  socket = null;
  if (connection && connection.readyState < WebSocket.CLOSING) connection.close();
  solo = null;
  state = null;
  drawn = null;
  side = 0;
  isHost = false;
  playerId = '';
  lastDisplay = '';
  resetControls();
  if (!keepInvite) setInvite();
  show('menu');
  notice(message);
  updateDisplay(preview, true);
}

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), value => alphabet[value % alphabet.length]).join('');
}

function connect(code, create) {
  if (socket) return;
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    notice('Mã phòng gồm 6 chữ cái hoặc chữ số từ 2 đến 9.');
    return;
  }
  room = code;
  const url = new URL('/__game/volley/ws', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('room', code);
  url.searchParams.set('name', playerName());
  if (create) url.searchParams.set('create', '1');
  const connection = new WebSocket(url);
  socket = connection;
  $('leave').hidden = false;
  notice('Đang kết nối phòng ' + code + '…');

  connection.addEventListener('message', ({ data }) => {
    if (socket !== connection) return;
    const message = JSON.parse(data);
    if (message.t === 'hello') {
      playerId = message.id;
      setInvite(room);
    } else if (message.t === 'lobby') {
      renderLobby(message);
    } else if (message.t === 'match') {
      if (panel !== 'match') begin();
      state = message.state;
    } else if (message.t === 'error') {
      leave(message.message, !create);
    } else if (message.t === 'notice') notice(message.message);
  });
  connection.addEventListener('close', () => {
    if (socket === connection) leave('Đã mất kết nối. Bạn có thể thử vào phòng lại.', true);
  });
}

function renderLobby(message) {
  const me = message.players.find(player => player.id === playerId);
  if (!me) return;
  const comingFromMatch = panel === 'match';
  state = null;
  drawn = null;
  resetControls();
  isHost = message.host === playerId;
  side = me.side;
  $('room-code').textContent = room;
  for (const team of [0, 1]) {
    const members = message.players.filter(player => player.side === team);
    const names = members.map(player => {
      const line = document.createElement('li');
      const tag = player.id === playerId ? ' (bạn)' : '';
      line.textContent = player.name + tag + (player.id === message.host ? ' · Chủ phòng' : '');
      return line;
    });
    $('team' + team).replaceChildren(...names);
    const button = document.querySelector('[data-team="' + team + '"]');
    button.disabled = team === side || members.length >= 6;
    button.textContent = (team === side ? 'Đội của bạn · ' : 'Vào đội ') + labels[team] + ' · ' + members.length + '/6';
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
  aim = { x: 0, z: side ? -5.5 : 5.5 };
  resetControls();
  show('match');
  notice();
}

function practice() {
  side = 0;
  playerId = 'you';
  accumulator = 0;
  solo = createMatch([{ id: playerId, name: playerName(), side }, { id: 'bot', name: 'Máy', side: 1 }]);
  state = snapshot(solo);
  begin();
}

$('create').addEventListener('click', () => connect(roomCode(), true));
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  connect($('code').value.trim().toUpperCase(), false);
});
$('practice').addEventListener('click', () => { if (!socket) practice(); });
$('leave').addEventListener('click', () => leave());
$('start').addEventListener('click', () => send({ t: 'start' }));
$('again').addEventListener('click', () => {
  if (solo) practice();
  else send({ t: 'lobby' });
});
for (const button of document.querySelectorAll('[data-team]')) {
  button.addEventListener('click', () => send({ t: 'team', side: Number(button.dataset.team) }));
}
$('copy').addEventListener('click', async () => {
  const link = location.href;
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(link);
    else {
      const field = document.createElement('textarea');
      field.value = link;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.append(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      if (!copied) throw new Error('Clipboard unavailable');
    }
    notice('Đã sao chép link phòng.');
  } catch {
    notice('Hãy sao chép địa chỉ trên thanh trình duyệt để mời bạn bè.');
  }
});

function queueKey(code) {
  if (hitKeys[code]) pendingHit = hitKeys[code];
  if (code === 'Space') pendingJump = true;
  keys.add(code);
}

window.addEventListener('keydown', event => {
  if (panel !== 'match' || event.target.closest?.('input, button, a, summary')) return;
  if (!movementKeys.has(event.code) && !hitKeys[event.code]) return;
  event.preventDefault();
  if (!event.repeat) queueKey(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', resetControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetControls(); });

function pointAt(event) {
  if (panel !== 'match') return;
  const rect = canvas.getBoundingClientRect();
  const target = court.ground(event.clientX - rect.left, event.clientY - rect.top);
  aim = {
    x: Math.max(-7, Math.min(7, target.x)),
    z: Math.max(-12, Math.min(12, target.z))
  };
}

canvas.addEventListener('pointermove', pointAt);
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('pointerdown', event => {
  if (panel !== 'match') return;
  event.preventDefault();
  document.activeElement?.blur();
  pointAt(event);
  if (event.pointerType !== 'touch') {
    if (event.button === 0) pendingHit = 'pass';
    if (event.button === 2) pendingHit = 'set';
  }
});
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
    aimX: aim.x, aimZ: aim.z, hit: pendingHit, jump: pendingJump,
    sprint: pressed('ShiftLeft', 'ShiftRight')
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
      : 'Bạn phát bóng · Nhắm rồi bấm chuột trái') : labels[frame.serve] + ' phát bóng' :
    frame.phase === 'point' ? frame.event :
    frame.phase === 'over' ? labels[winner] + ' thắng trận' : '';
  $('callout').textContent = callout;
  $('callout').hidden = !callout;
  $('rally').hidden = empty || frame.phase !== 'rally';
  $('rally').textContent = labels[frame.lastSide] + ' · ' + frame.touches + '/3 chạm';
  if (empty) return;
  $('match-title').textContent = frame.phase === 'over' ? labels[winner] + ' thắng' : 'Đang thi đấu';
  $('match-info').textContent = frame.phase === 'over'
    ? frame.score.join(' – ') + (isHost || solo ? '' : ' · Đang đợi chủ phòng.')
    : 'Bạn thuộc đội ' + labels[side] + '. Vòng sáng dưới bóng là điểm rơi dự kiến.';
  $('again').hidden = frame.phase !== 'over' || !(isHost || solo);
  if (frame.phase === 'over') $('again').firstChild.textContent = solo ? 'Tập lại ' : 'Về phòng chờ ';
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

const preview = snapshot(createMatch(sample));
preview.players[0].z = -5.25;
preview.ball = { x: 0.4, y: 3.15, z: -1.2 };
show('menu');

function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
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
  } else if (panel === 'match' && state?.phase !== 'over' && (now - lastSend >= 33 || pendingHit || pendingJump)) {
    send({ t: 'input', ...input() });
    lastSend = now;
    pendingHit = '';
    pendingJump = false;
  }
  if (state) updateDisplay(state);
  court.render(state ? smooth(state, dt) : preview, side, playerId, state && state.phase !== 'over' ? aim : null);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
