import { lift, contains } from './reeling.js';

export const column = `<div id="column" hidden>
  <div class="glass">
    <div class="band"><b></b></div>
    <div class="swimmer"><svg viewBox="0 0 36 24" aria-hidden="true">
      <path d="M3 4L11 9Q24 -3 34 12Q24 27 11 15L3 20Z" fill="#07314c" stroke="white" stroke-width="1.5"/>
      <circle cx="20" cy="12" r="3" fill="#fff791"/>
    </svg></div>
  </div>
  <div class="gauge"><div></div></div>
  <div class="readout"><strong></strong><b></b><span></span><em></em></div>
</div>`;
let state, received, offline, readyAt, correction;
let pending = [];
// Map simulation ticks to one monotonic local clock for the whole cast.
// Network jitter must not reset the animation clock on each response.
export function syncReel(next, serverNow, sound, now = performance.now(), roundTrip = 0) {
  const same = next && state && next.castId === state.castId && next.ready === state.ready && !offline;
  const previous = same && sampleReel(now);
  if (!same) {
    pending = [];
    if (next) readyAt = now + (next.ready - serverNow) - Math.min(150, roundTrip / 2);
  } else if (next.returns > state.returns) sound(720);
  state = next;
  if (!state) return;
  received = now;
  offline = false;
  pending = pending.filter((e) => e.seq > state.ackSeq);
  correction = null;
  if (previous) {
    const fresh = sampleReel(now);
    correction = { y: previous.y - fresh.y, f: previous.f - fresh.f, p: previous.p - fresh.p };
  }
}
function estimate(now) {
  return Math.max(state.tick, Math.min(state.tick + 30, (now - readyAt) * 0.06));
}
export function predictEdge(held, seq, now = performance.now()) {
  if (!state) return;
  const tick = now < readyAt ? 0 : Math.max(Math.floor(estimate(now)), (pending.at(-1)?.tick ?? -1) + 1);
  pending.push({ tick, held, seq });
  return pending.slice(-12);
}
export function sampleReel(now) {
  const s = { y: state.y, v: state.v, H: state.H, held: state.held, p: state.p };
  const time = estimate(now);
  const next = Math.floor(time);
  let i = 0,
    j = 0;
  for (let tick = state.tick; tick <= next; tick++) {
    while (j < state.edges.length && state.edges[j].tick <= tick) s.held = state.edges[j++].held;
    while (i < pending.length && pending[i].tick <= tick) s.held = pending[i++].held;
    const from = s.y;
    lift(s, s.held);
    if (tick === next) s.y = from + (s.y - from) * (time - next);
  }
  const age = (time - state.tick) / 60;
  // Coast between snapshots, easing out if the connection stalls.
  const travel = age <= 0.25 ? age : 0.25 + 0.1 * (1 - Math.exp(-(age - 0.25) / 0.1));
  s.f = state.f + state.vf * travel;
  if (correction) {
    // Reconcile only the snapshot error, never low-pass the player's motion.
    const fade = Math.exp(-Math.max(0, now - received) / 85);
    s.y += correction.y * fade;
    s.f += correction.f * fade;
    s.p += correction.p * fade;
  }
  s.y = Math.max(s.H / 2, Math.min(1 - s.H / 2, s.y));
  s.f = Math.max(0.06, Math.min(0.94, s.f));
  return s;
}
let root, band, swimmer, gauge;
export function drawColumn(el, now = performance.now()) {
  if (!state || !el || el.hidden || offline) return;
  if (root !== el) {
    root = el;
    band = el.querySelector('.band');
    swimmer = el.querySelector('.swimmer');
    gauge = el.querySelector('.gauge div');
  }
  const s = sampleReel(now);
  const inside = contains(s),
    prep = now < readyAt;
  const left = Math.ceil((45000 - Math.max(0, now - readyAt)) / 1000);
  const text = (selector, value) => {
    const node = el.querySelector(selector);
    if (node.textContent !== value) node.textContent = value;
  };
  band.style.height = s.H * 100 + '%';
  band.style.transform = 'translate3d(0,' + ((1 - s.y) / s.H - 0.5) * 100 + '%,0)';
  swimmer.style.transform = 'translate3d(0,' + (0.5 - s.f) * 100 + '%,0)';
  gauge.style.transform = 'scaleY(' + Math.min(0.999, s.p / 100) + ')';
  el.classList.toggle('outside', !inside);
  el.classList.toggle('danger', s.p < 20);
  el.classList.toggle('urgent', left <= 5);
  text('.band b', inside ? '✓' : s.f > s.y ? '↑' : '↓');
  text('.readout strong', Math.min(99, Math.floor(s.p)) + '%');
  text('.readout b', prep ? 'Chuẩn bị' : inside ? 'Đang bắt' : 'Cá thoát vùng');
  text('.readout span', prep ? Math.ceil((readyAt - now) / 100) / 10 + 's' : Math.max(0, left) + 's');
  offline = now - received >= 2500;
  text('.readout em', offline ? 'Đang nối lại…' : state.warning ? '↝ Sắp lao!' : s.p < 20 ? '⚠ Sắp mất cá' : '');
}
