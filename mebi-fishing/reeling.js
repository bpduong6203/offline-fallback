import { calmerFish, reelConfig, reelDifficulty } from './reel-config.js';

// Versions 2 and 3 retain their original integration for casts already in flight.
export const physics = {
  fps: 120,
  up: 5.5,
  down: 4.8,
  braking: 12,
  maxUp: 1.25,
  maxDown: 1.2,
  bounce: 0.12,
  minBounce: 0.4,
};
export const reelHz = (version) => (version >= 4 ? reelConfig.fps : version === 2 ? 60 : physics.fps);
// Swim durations are stored as 60 Hz units to preserve the seeded paths.
export const motion = [
  [0.2, 96, 144, 14, 8],
  [0.29, 78, 120, 13, 9],
  [0.38, 66, 102, 12, 10],
  [0.49, 54, 90, 11, 11],
  [0.6, 48, 78, 10, 12],
];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const contains = (s) => Math.abs(s.f - s.y) <= s.H / 2 + 0.000001 + Number.EPSILON;
export function acceleration(s, held) {
  if (s.version >= 8) {
    const direction = held ? 1 : -1;
    // Brake quickly on a reversal, then ease into motion inside the catch zone.
    if (direction * s.v < 0) return direction * 12;
    return direction * (contains(s) ? 2.4 : 4.8);
  }
  return (held ? 1 : -1) * reelConfig.acceleration * (contains(s) ? reelConfig.insideMultiplier : 1);
}
export function lift(s, held) {
  if (s.version >= 4) {
    const dt = 1 / s.fps;
    const { maxVelocity, minimumBounceVelocity, bottomBounce, topBounce } = reelConfig;
    s.v = clamp(s.v + acceleration(s, held) * dt, -maxVelocity, maxVelocity);
    s.y += s.v * dt;
    const low = s.H / 2, high = 1 - low;
    if (s.y <= low && s.v < 0) {
      s.y = low;
      s.v = s.version < 8 && s.v < -minimumBounceVelocity ? -s.v * bottomBounce : 0;
    } else if (s.y >= high && s.v > 0) {
      s.y = high;
      s.v = s.version < 8 && s.v > minimumBounceVelocity ? -s.v * topBounce : 0;
    }
    return;
  }
  const legacy = s.fps === 60;
  const dt = 1 / (s.fps ?? physics.fps);
  const reversing = held ? s.v < 0 : s.v > 0;
  // Brake only for the part of the step before crossing zero.
  const brakingTime = reversing ? Math.min(dt, Math.abs(s.v) / physics.braking) : 0;
  const change = physics.braking * brakingTime + (held ? physics.up : physics.down) * (dt - brakingTime);
  s.v = legacy
    ? clamp(s.v + (held ? 3.2 : -2.6) * dt, -1.1, 1.1)
    : clamp(s.v + (held ? change : -change), -physics.maxDown, physics.maxUp);
  s.y += s.v * dt;
  if (s.y < s.H / 2) {
    s.y = s.H / 2;
    s.v = s.v < -(legacy ? 0.35 : physics.minBounce) ? -s.v * (legacy ? 0.26 : physics.bounce) : 0;
  } else if (s.y > 1 - s.H / 2) {
    s.y = 1 - s.H / 2;
    s.v = 0;
  }
}
export function initialReel(id, rank, H, seed, fps = physics.fps, version) {
  return {
    ...(version && { version }),
    fps,
    y: 0.28,
    f: 0.28,
    v: 0,
    vf: 0,
    H,
    p: 35,
    tick: 0,
    perfect: true,
    seed,
    rank,
    pattern: ((Number(id.slice(1)) - 1) % 8) + 1,
    move: 0,
    remaining: 0,
    warning: 0,
    edges: [],
    held: false,
    outside: 0,
    returns: 0,
  };
}
function target(s) {
  const random = () => (s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a, b) => a + random() * (b - a);
  const [, min, max] = motion[s.rank];
  const duration = Math.floor(range(min, max + 1));
  const multiplier = s.version >= 7 ? calmerFish.segmentMultiplier : s.version === 6 ? calmerFish.v6SegmentMultiplier : 1;
  const segment = Math.round(duration * multiplier);
  s.remaining = segment * (s.fps / 60);
  const third = ++s.move % 3 === 0;
  const open = s.f <= 0.5 ? 1 : -1;
  const walk = (max) => s.f + (random() < 0.5 ? -1 : 1) * range(0.12, max);
  switch (s.pattern) {
    case 2:
    case 6:
      s.goal = third ? range(0.52, 0.7) : range(0.06, 0.48);
      break;
    case 3:
    case 5:
      s.goal = third ? range(0.3, 0.48) : range(0.52, 0.94);
      break;
    case 7:
      s.goal = s.move % 2 ? range(0.65, 0.9) : range(0.1, 0.35);
      break;
    case 8:
      s.goal = third ? s.f + open * range(0.38, 0.56) : walk(0.22);
      if (third) s.warning = s.fps / 4;
      break;
    default:
      s.goal = walk(0.26);
  }
  s.goal = clamp(s.goal, 0.06, 0.94);
  if (Math.abs(s.goal - s.f) < 0.1) s.goal = s.f + open * 0.15;
}
// Client and server integrate the current segment with the same fixed step.
// Only the server can select the next segment.
export function swim(s) {
  const [speed] = motion[s.rank];
  const difficulty = s.version >= 5 ? reelDifficulty[s.rank].speed : reelConfig.fishSpeedMultiplier;
  const max = speed * difficulty * (s.version >= 6 ? calmerFish.speedMultiplier : 1);
  const desired = s.warning || s.goal == null ? 0 : clamp((s.goal - s.f) * reelConfig.fishApproach, -max, max);
  if (s.warning) s.warning--;
  else if (s.remaining > 0) s.remaining--;
  s.vf += (desired - s.vf) * reelConfig.fishSmoothing;
  const next = clamp(s.f + s.vf / s.fps, 0.06, 0.94);
  if ((next === 0.06 && s.vf < 0) || (next === 0.94 && s.vf > 0)) s.vf = 0;
  s.f = next;
}
export function updateProgress(s) {
  const { gain, loss } = progressRates(s);
  s.p = clamp(s.p + (contains(s) ? gain : -loss) / s.fps, 0, 100);
}
function progressRates(s) {
  if (s.version >= 5) return reelDifficulty[s.rank];
  const [, , , gain, loss] = motion[s.rank];
  return { gain, loss };
}
export function advanceFish(s) {
  if (!s.remaining && !s.warning) target(s);
  swim(s);
}
export function reelStep(s) {
  while (s.edges.length && s.edges[0].tick <= s.tick) s.held = s.edges.shift().held;
  lift(s, s.held);
  const [speed] = motion[s.rank];
  const { gain, loss } = progressRates(s);
  if (s.version >= 4) advanceFish(s);
  else {
    if (!s.remaining) target(s);
    if (s.warning) {
      s.warning--;
      s.vf = 0;
    } else {
      s.remaining--;
      s.vf = clamp((s.goal - s.f) * s.fps, -speed, speed);
      s.f += s.vf / s.fps;
      if (s.f === s.goal) s.vf = 0;
    }
  }
  if (contains(s)) {
    if (s.outside >= s.fps * 0.3) s.returns++;
    s.outside = 0;
    s.p = Math.min(100, s.p + gain / s.fps);
  } else {
    s.perfect = false;
    s.outside++;
    s.p = Math.max(0, s.p - loss / s.fps);
  }
  s.tick++;
  if (s.p >= 100 - 1e-9) return 'landed';
  if (s.p <= 1e-9) return 'lostTrack';
  if (s.tick >= 45 * s.fps) return 'timeout';
}
// Reject passive paths before play. The chosen path never depends on live input.
export function startReel(id, rank, H, seed, fps = physics.fps, version) {
  for (let attempt = 0; attempt < 64; attempt++) {
    const start = initialReel(id, rank, H, seed, fps, version);
    const passiveWin = [false, true].some((held) => {
      const probe = { ...start, held };
      let outcome;
      while (!outcome) outcome = reelStep(probe);
      return outcome === 'landed';
    });
    if (!passiveWin) return start;
    seed = (seed + 0x9e3779b9) >>> 0;
  }
  return initialReel(id, rank, H, seed, fps, version);
}
export function inputEdge(a, b, now) {
  const s = a.reel;
  a.input = now;
  a.seq = b.seq;
  if (!s) {
    a.held = b.held;
    return;
  }
  if (now < a.ready && a.reelVersion < 4) {
    s.held = b.held;
    return;
  }
  const last = s.edges.at(-1);
  if ((last?.held ?? s.held) === b.held) return;
  // Never rewrite simulated time. Separate press and release even in one network frame.
  const wallTick = Math.max(0, Math.floor(((now - a.ready) * s.fps) / 1000));
  const latest = a.reelVersion >= 4 ? Math.max(s.tick, wallTick + 1) : s.tick + s.fps / 20 - 1;
  const estimate = Number.isSafeInteger(b.tick) ? b.tick : a.reelVersion >= 4 ? wallTick : s.tick;
  const tick = Math.max(last ? last.tick + 1 : s.tick, clamp(estimate, s.tick, latest));
  s.edges.push({ tick, held: b.held });
}
export function resetInput(a) {
  a.held = false;
  if (a.reel) {
    a.reel.held = false;
    a.reel.edges = [];
  }
}
export function reelSnapshot(a, now) {
  const { y, v, H, f, vf, p, tick, warning, held, returns } = a.reel;
  return {
    castId: a.key,
    version: a.reelVersion,
    tick,
    ackSeq: a.seq || 0,
    y,
    v,
    H,
    f,
    vf,
    p,
    held,
    returns,
    edges: a.reel.edges,
    warning: warning > 0,
    ...(a.reelVersion >= 4 && {
      motion: { goal: a.reel.goal, remaining: a.reel.remaining, warning, rank: a.reel.rank },
    }),
    ready: a.ready,
    at: a.last,
    until: a.ready + 45000,
    preparing: now < a.ready,
    remainingMs: Math.max(0, a.ready + 45000 - Math.max(now, a.ready)),
  };
}
