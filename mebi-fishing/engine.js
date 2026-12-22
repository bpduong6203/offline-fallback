import { config as c, fish, rankOdds, rods, shines, shinePool, shineWeights, species } from './catalog.js';
import { startReel, reelStep, reelSnapshot, resetInput, reelHz } from './reeling.js';
import { reelBandHeight, reelConfig } from './reel-config.js';

export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const clamp = (x) => Math.min(100, Math.max(0, x));
export function migration(zone, now) {
  const slot = Math.floor(now / 600000),
    start = slot * 600000;
  if (now >= start + 90000) return null;
  const visitors = fish.filter((f) => f.zone === zone && f.rank <= 1);
  return { id: visitors[(slot + zone * 3) % visitors.length].id, until: start + 90000 };
}
export function rollShine(skin, draw) {
  let ticket = Math.floor(draw * shinePool);
  return shineWeights[skin].findIndex((weight) => (ticket -= weight) < 0);
}
export function roll(zone, bait, now, level, tutorial = false, rng = random, skin = 0) {
  const odds = rankOdds(bait, level);
  let roll = rng() * 100;
  let rank = 0;
  if (!tutorial) while (rank < odds.length - 1 && (roll -= odds[rank]) >= 0) rank++;
  const event = migration(zone, now);
  const choices = fish
    .filter((f) => f.zone === zone && f.rank === rank)
    .flatMap((f) => (f.id === event?.id ? [f, f, f] : [f]));
  const f = choices[Math.floor(rng() * choices.length)];
  return specimen(f, skin, rng);
}
function specimen(f, skin, rng) {
  const rank = f.rank;
  const grams = f.min + Math.floor((f.max - f.min + 1) * rng() ** 2);
  const shine = rollShine(skin, rng());
  const reward = f.reward * shines[shine].multiplier;
  return { id: f.id, grams, giant: (grams - f.min) / (f.max - f.min) >= 0.95, reward, rank, shine };
}
export function cast(p, zone, point, now) {
  const rod = rods[p.level - 1];
  // Keep draws private and stable if a transaction is retried across splashdown.
  return {
    key: crypto.randomUUID(),
    version: c.version,
    reelVersion: reelConfig.version,
    motionSeed: crypto.getRandomValues(new Uint32Array(1))[0],
    tutorial: !p.guide && !p.tried,
    zone,
    point,
    bait: p.bait,
    skin: p.skin,
    rod,
    draws: Array.from({ length: 6 }, random),
    phase: 'CASTING',
    start: now,
    water: now + c.flight,
    paused: 0,
    input: 0,
    held: false,
    last: now,
  };
}
export function hook(a, now) {
  if (a.reelVersion >= 2) {
    a.phase = 'REELING';
    a.hooked = now;
    a.ready = a.last = now + (a.tutorial ? 2000 : a.reelVersion === 2 ? 800 : 200);
    const height = reelBandHeight(a.rod.height, a.reelVersion, a.fish.rank);
    a.reel = startReel(a.fish.id, a.fish.rank, height, a.motionSeed, reelHz(a.reelVersion), a.reelVersion);
    return;
  }
  // Old casts carry the original rod multipliers until they settle.
  Object.assign(a, {
    phase: 'REELING',
    hooked: now,
    last: now,
    steps: 0,
    t: 30,
    p: 10,
    high: 0,
    low: 0,
    held: false,
  });
}
export function pressure(steps) {
  const phase = steps % 80;
  return {
    dash: phase >= 60,
    warn: phase >= 48 && phase < 60,
    direction: Math.floor((steps + 20) / 80) % 2 ? 1 : -1,
  };
}
export function step(a) {
  const { dash } = pressure(a.steps);
  const held = a.held,
    rate = held ? (a.strain + (dash ? 23 : 0)) * a.rod.strain : dash ? -12 : -28;
  a.t = clamp(a.t + rate * 0.05);
  a.p = clamp(a.p + (held ? a.pull * a.rod.pull * (a.t >= 15 && a.t <= 80 ? 1 : 0.25) : -2) * 0.05);
  a.high = a.t === 100 ? a.high + 1 : 0;
  a.low = a.t === 0 ? a.low + 1 : 0;
  a.steps++;
  if (a.high >= 12) return 'broken';
  if (a.low >= 30) return 'loose';
  if (a.p >= 100) return 'landed';
  if (a.steps >= 900) return 'timeout';
}
// Advance to the authoritative timestamp before accepting any input.
export function advance(a, p, now, select) {
  if (
    !['CASTING', 'WAITING', 'BITE', 'REELING'].includes(a.phase) ||
    (a.used && (!a.fish || !Object.hasOwn(species, a.fish.id))) ||
    (a.phase === 'REELING' && (!a.rod || !Number.isFinite(a.last)))
  )
    return ['fault', now];
  if (a.phase === 'CASTING' && now >= a.water) {
    if (!p.stock[a.bait]) return ['fault', now];
    p.stock[a.bait]--;
    a.used = true;
    let i = 0;
    const rng = () => a.draws?.[i++] ?? random();
    // Already airborne before the upgrade gates shipped: preserve the original pool.
    const level = a.version >= 3 ? a.rod.level : rods.length;
    const f = select && a.version >= 5
      ? specimen(select(!p.tried, rng), a.skin, rng)
      : roll(a.zone, a.bait, a.water, level, !p.tried, rng, a.version >= 4 ? a.skin : 0);
    p.tried = true;
    const { track } = a;
    const distance = track ? Math.hypot(track.from.x - track.to[0], track.from.y - track.to[1]) : 0;
    const duration = a.version >= 5
      ? c.wait + Math.floor(c.jitter * rng() + distance * 6)
      : 4000 + Math.floor(5000 * rng());
    // Share the swim time only. The final nibble delay stays on the server.
    if (track) track.duration = c.wait + Math.floor(distance * 6);
    const bite = (track?.start ?? a.water) + duration;
    Object.assign(a, {
      phase: 'WAITING',
      fish: f,
      bite,
      teases: track ? 0 : Math.floor(rng() * 3),
      expires: bite + c.reaction[f.rank] + a.rod.extra,
      ...(!a.reelVersion && { strain: 11 + f.rank * 2, pull: 20 - f.rank * 2 }),
    });
    delete a.draws;
  }
  if (a.phase === 'WAITING' && now >= a.bite) a.phase = 'BITE';
  if (a.phase === 'BITE' && now >= a.expires) return ['late', a.expires];
  if (a.phase === 'REELING') {
    if (a.reel) a.reel.fps ??= reelHz(a.reelVersion);
    const buffered = a.reelVersion >= 4;
    const commitAt = buffered ? now - reelConfig.inputWindowMs : now;
    const stepMs = buffered ? 1000 / reelConfig.networkHz : c.step;
    while (a.last + stepMs <= commitAt) {
      if (a.last >= a.input + c.heartbeat) resetInput(a);
      a.last += stepMs;
      if (a.reel) {
        const steps = (a.reel.fps * stepMs) / 1000;
        for (let i = 0; i < steps; i++) {
          const end = reelStep(a.reel);
          if (end) return [end, a.last - ((steps - 1 - i) * 1000) / a.reel.fps];
        }
        continue;
      }
      const reason = step(a);
      if (reason) return [reason, a.last];
    }
  }
}
export function resume(a, ms) {
  a.paused += ms;
  if (a.track) a.track.start += ms;
  for (const key of ['start', 'water', 'bite', 'expires', 'hooked', 'ready', 'last'])
    if (a[key] != null) a[key] += ms;
  resetInput(a);
}
export function snapshot(a, now, own) {
  if (!a) return { phase: 'IDLE' };
  const { phase, point, water, t, p, steps, held } = a;
  const elapsed = now - water;
  return {
    phase,
    point,
    water,
    ...(a.landing && { landing: a.landing }),
    ...(a.track && { track: a.track }),
    ...(own && { castKey: a.key }),
    bob:
      phase === 'WAITING' && [1300, 3100].slice(0, a.teases).some((x) => elapsed >= x && elapsed < x + 300),
    ...(phase === 'REELING' &&
      (a.reel
        ? {
            hooked: a.hooked,
            held: a.reel.held,
            direction: a.reel.vf < 0 ? -1 : 1,
            ...(own && { reelSnapshot: reelSnapshot(a, now) }),
          }
        : { ...pressure(steps), held, ...(own && { p, t, until: a.hooked + 45000 }) })),
  };
}
export function record(p, a, at) {
  const { id, grams, giant, reward, shine = 0 } = a.fish,
    prior = p.book[id],
    best = !prior || grams > prior.grams;
  p.book[id] = {
    ...prior,
    first: prior?.first ?? at,
    count: (prior?.count || 0) + 1,
    ...(best
      ? { grams, at, skin: a.skin, zone: a.zone }
      : { grams: prior.grams, at: prior.at, skin: prior.skin, zone: prior.zone }),
  };
  const perfect = !!a.reel?.perfect;
  if (perfect) p.book[id].perfect = (prior?.perfect || 0) + 1;
  if (shine) {
    const entry = p.book[id];
    entry.variants ??= {};
    entry.variants[shine] = (entry.variants[shine] ?? 0) + 1;
    const shown = entry.showcase;
    if (!shown || shine > shown.shine || (shine === shown.shine && grams > shown.grams))
      entry.showcase = { shine, grams, at };
  }
  if (!prior && fish.filter((f) => f.zone === a.zone).every((f) => p.book[f.id])) p.badges[a.zone] ??= at;
  if (Object.keys(p.book).length === fish.length) p.legend ??= at;
  return { id, grams, giant, reward, shine, perfect, fresh: !prior, best: !!prior && best };
}
