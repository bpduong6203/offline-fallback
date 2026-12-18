import { advanceFish, lift, reelHz, swim, updateProgress } from './reeling.js';
import { reelConfig } from './reel-config.js';
import { metrics } from './debug.js';

let state, sim, received, readyAt, correction, offline, lastServerTime;
let pending = [];
let cursor = 0;
const maxCatchUp = 12;
export function correctionMs(error) {
  return error < 0.005 ? 0 : error <= 0.05 ? 70 : error <= 0.15 ? 40 : 0;
}
export function invalidateReel() {
  offline = true;
}
export function syncReel(next, serverNow, sound, now = performance.now(), roundTrip = 0) {
  const sameCast = next && state && next.castId === state.castId && next.ready === state.ready;
  if (sameCast && (serverNow < lastServerTime || next.tick < state.tick || next.ackSeq < state.ackSeq)) return;
  const same = sameCast && !offline;
  // A slow response must not pause local input or rewind a second of motion.
  if (same && next.version >= 4 && localTick(now) - next.tick > reelConfig.maxReplaySteps) return;
  const previous = same && sampleReel(now, true);
  if (!same) {
    if (!sameCast) pending = [];
    if (next) readyAt = now + next.ready - serverNow - Math.min(150, roundTrip / 2);
  } else if (next.returns > state.returns) sound(720);
  state = next;
  lastServerTime = serverNow;
  correction = null;
  if (!state) {
    sim = null;
    return;
  }
  received = now;
  offline = false;
  pending = pending.filter((e) => e.seq > state.ackSeq);
  cursor = 0;
  // Restore once per snapshot. Replay only outstanding edges, not the entire
  // snapshot history on every frame. The fractional tick is the accumulator.
  sim = { ...state, ...state.motion, fps: reelHz(state.version), edge: 0 };
  const fresh = sampleReel(now, true);
  const comparable = previous && Math.abs(previous.renderTick - fresh.renderTick) < 0.01;
  const error = comparable ? previous.y - fresh.y : 0;
  if (comparable) {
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
  const tick = localTick(now);
  return state.version >= 4 ? tick : Math.min(state.tick + sim.fps / 2, tick);
}
function localTick(now) {
  return Math.max(state.tick, (now - readyAt) * sim.fps / 1000);
}
export function predictEdge(held, seq, now = performance.now(), changed = true) {
  if (!state) return;
  if (state.version >= 4 && !changed) return pendingInputs();
  const tick = Math.max(sim.tick, Math.floor(estimate(now)), (pending.at(-1)?.tick ?? -1) + 1,
    (state.edges.at(-1)?.tick ?? -1) + 1);
  pending.push({ tick, held, seq, at: Math.round(now) });
  if (state.version < 4 && pending.length > 12) {
    pending.shift();
    cursor = Math.max(0, cursor - 1);
  }
  if (changed && now >= readyAt) metrics?.input(now);
  return pendingInputs();
}
export function pendingInputs() {
  return pending.slice(0, reelConfig.inputBatch);
}
function applyEdges() {
  while (sim.edge < state.edges.length && state.edges[sim.edge].tick <= sim.tick)
    sim.held = state.edges[sim.edge++].held;
  while (cursor < pending.length && pending[cursor].tick <= sim.tick) sim.held = pending[cursor++].held;
  if (state.practice && cursor) {
    pending.splice(0, cursor);
    cursor = 0;
  }
}
export function sampleReel(now, replay = false) {
  const time = estimate(now);
  const target = Math.floor(time);
  // Limit long-frame work. A fresh snapshot will rebase after tab suspension.
  const cap = state.version >= 4
    ? (replay ? reelConfig.maxReplaySteps : reelConfig.maxFrameSteps)
    : (replay ? sim.fps / 2 : maxCatchUp);
  const count = Math.min(target - sim.tick, cap);
  for (let i = 0; i < count; i++) {
    applyEdges();
    lift(sim, sim.held);
    if (state.version >= 4) {
      if (state.practice === 'local' || state.practice === 'plain') advanceFish(sim);
      else swim(sim);
      updateProgress(sim);
    }
    sim.tick++;
  }
  applyEdges();
  const s = { ...sim };
  const alpha = Math.max(0, Math.min(1, time - sim.tick));
  s.renderTick = sim.tick + alpha;
  lift(s, sim.held);
  s.y = sim.y + (s.y - sim.y) * alpha;
  if (state.version >= 4) {
    swim(s);
    s.f = sim.f + (s.f - sim.f) * alpha;
  } else {
    const age = (time - state.tick) / sim.fps;
    const travel = age <= 0.25 ? age : 0.25 + 0.1 * (1 - Math.exp(-(age - 0.25) / 0.1));
    s.f = state.f + state.vf * travel;
  }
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
export function reelStatus(now) {
  if (!state || offline) return;
  return { state, tick: sim.tick, readyAt, pending: pending.length,
    disconnected: !state.practice && now - received >= 2500 };
}
