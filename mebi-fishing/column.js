import { lift, contains, reelHz } from './reeling.js';
import { metrics } from './debug.js';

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
let state, sim, received, readyAt, correction, offline, lastServerTime;
let pending = [];
let cursor = 0;
const maxCatchUp = 12;
export function correctionMs(error) {
  return error < 0.005 ? 0 : error <= 0.05 ? 70 : error <= 0.15 ? 40 : 0;
}
export function invalidateReel() {
  offline = true;
  pending = [];
  unbindTrack();
}
export function syncReel(next, serverNow, sound, now = performance.now(), roundTrip = 0) {
  const same = next && state && next.castId === state.castId && next.ready === state.ready && !offline;
  if (same && (serverNow < lastServerTime || next.tick < state.tick || next.ackSeq < state.ackSeq)) return;
  const previous = same && sampleReel(now);
  if (!same) {
    pending = [];
    if (next) readyAt = now + next.ready - serverNow - Math.min(150, roundTrip / 2);
  } else if (next.returns > state.returns) sound(720);
  state = next;
  lastServerTime = serverNow;
  correction = null;
  if (!state) {
    sim = null;
    unbindTrack();
    return;
  }
  received = now;
  offline = false;
  pending = pending.filter((e) => e.seq > state.ackSeq);
  cursor = 0;
  // Restore once per snapshot. Replay only outstanding edges, not the entire
  // snapshot history on every frame. The fractional tick is the accumulator.
  sim = { ...state, fps: reelHz(state.version), edge: 0 };
  const fresh = sampleReel(now, true);
  const error = previous ? previous.y - fresh.y : 0;
  if (previous) {
    const distance = Math.abs(error);
    correction = {
      y: error,
      duration: correctionMs(distance),
      f: previous.f - fresh.f,
      p: previous.p - fresh.p,
    };
    if (distance > 0.15) console.warn('[Fishing] Reel resync', { tick: state.tick, error, roundTrip });
  }
  metrics?.snapshot(roundTrip, Math.abs(error), pending.length, correction?.duration);
}
function estimate(now) {
  return Math.max(state.tick, Math.min(state.tick + sim.fps / 2, ((now - readyAt) * sim.fps) / 1000));
}
export function predictEdge(held, seq, now = performance.now(), changed = true) {
  if (!state) return;
  const tick = now < readyAt ? 0 : Math.max(Math.floor(estimate(now)), (pending.at(-1)?.tick ?? -1) + 1);
  pending.push({ tick, held, seq });
  if (pending.length > 12) {
    pending.shift();
    cursor = Math.max(0, cursor - 1);
  }
  if (changed && now >= readyAt) metrics?.input(now);
  return pending.slice();
}
function applyEdges() {
  while (sim.edge < state.edges.length && state.edges[sim.edge].tick <= sim.tick)
    sim.held = state.edges[sim.edge++].held;
  while (cursor < pending.length && pending[cursor].tick <= sim.tick) sim.held = pending[cursor++].held;
}
export function sampleReel(now, replay = false) {
  const time = estimate(now);
  const target = Math.floor(time);
  // Limit long-frame work. A fresh snapshot will rebase after tab suspension.
  const count = Math.min(target - sim.tick, replay ? sim.fps / 2 : maxCatchUp);
  for (let i = 0; i < count; i++) {
    applyEdges();
    lift(sim, sim.held);
    sim.tick++;
  }
  applyEdges();
  const s = { y: sim.y, v: sim.v, H: sim.H, fps: sim.fps, held: sim.held, p: state.p };
  lift(s, s.held);
  s.y = sim.y + (s.y - sim.y) * Math.max(0, Math.min(1, time - sim.tick));
  const age = (time - state.tick) / sim.fps;
  const travel = age <= 0.25 ? age : 0.25 + 0.1 * (1 - Math.exp(-(age - 0.25) / 0.1));
  s.f = state.f + state.vf * travel;
  if (correction) {
    const elapsed = Math.max(0, now - received);
    if (elapsed < correction.duration) s.y += correction.y * (1 - elapsed / correction.duration);
    // Interpolate to the moving fish, not a frozen, already outdated point.
    const blend = Math.min(1, elapsed / 65);
    s.f += correction.f * (1 - blend);
    s.p += correction.p * (1 - blend);
  }
  s.y = Math.max(s.H / 2, Math.min(1 - s.H / 2, s.y));
  s.f = Math.max(0.06, Math.min(0.94, s.f));
  return s;
}
let root,
  band,
  swimmer,
  gauge,
  labels,
  trackObserver,
  trackHeight = 0;
function unbindTrack() {
  trackObserver?.disconnect();
  trackHeight = 0;
  root = band = swimmer = gauge = labels = null;
}
export function drawColumn(el, now = performance.now()) {
  if (!state || !el || el.hidden || offline) return;
  if (root !== el) {
    unbindTrack();
    root = el;
    trackObserver ??= new ResizeObserver(([entry]) => {
      if (root?.contains(entry.target)) trackHeight = entry.contentRect.height;
    });
    trackObserver.observe(el.querySelector('.glass'));
    band = el.querySelector('.band');
    band.style.height = state.H * 100 + '%';
    swimmer = el.querySelector('.swimmer');
    gauge = el.querySelector('.gauge div');
    labels = Object.fromEntries(
      ['.band b', '.readout strong', '.readout b', '.readout span', '.readout em'].map((k) => [
        k,
        el.querySelector(k),
      ]),
    );
  }
  const s = sampleReel(now);
  const inside = contains(s),
    prep = now < readyAt;
  const left = Math.ceil((45000 - Math.max(0, now - readyAt)) / 1000);
  const text = (selector, value) => {
    const node = labels[selector];
    if (node.textContent !== value) node.textContent = value;
  };
  const y = 1 - s.y - s.H / 2,
    f = 0.5 - s.f;
  band.style.transform =
    'translate3d(0,' + (trackHeight ? y * trackHeight + 'px' : (y / s.H) * 100 + '%') + ',0)';
  swimmer.style.transform = 'translate3d(0,' + (trackHeight ? f * trackHeight + 'px' : f * 100 + '%') + ',0)';
  gauge.style.transform = 'scaleY(' + Math.min(0.999, s.p / 100) + ')';
  metrics?.render(sim.tick, pending.length);
  el.classList.toggle('outside', !inside);
  el.classList.toggle('danger', s.p < 20);
  el.classList.toggle('urgent', left <= 5);
  text('.band b', inside ? '✓' : s.f > s.y ? '↑' : '↓');
  text('.readout strong', Math.min(99, Math.floor(s.p)) + '%');
  text('.readout b', prep ? 'Chuẩn bị' : inside ? 'Đang bắt' : 'Cá thoát vùng');
  text('.readout span', prep ? Math.ceil((readyAt - now) / 100) / 10 + 's' : Math.max(0, left) + 's');
  offline = now - received >= 2500;
  text(
    '.readout em',
    offline ? 'Đang nối lại…' : state.warning ? '↝ Sắp lao!' : s.p < 20 ? '⚠ Sắp mất cá' : '',
  );
}
