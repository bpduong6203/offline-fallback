import { baits, config as c, fish, rods, shines, species } from './catalog.js';

export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const clamp = (x) => Math.min(100, Math.max(0, x));
export function migration(zone, now) {
  const slot = Math.floor(now / 600000),
    start = slot * 600000;
  if (now >= start + 90000) return null;
  const visitors = fish.filter((f) => f.zone === zone && f.rank <= 1);
  return { id: visitors[(slot + zone * 3) % visitors.length].id, until: start + 90000 };
}
export function roll(zone, bait, now, tutorial = false, rng = random) {
  let roll = rng() * 100;
  const rank = tutorial ? 0 : baits[bait].odds.findIndex((x) => (roll -= x) < 0);
  const event = migration(zone, now);
  const choices = fish
    .filter((f) => f.zone === zone && f.rank === rank)
    .flatMap((f) => (f.id === event?.id ? [f, f, f] : [f]));
  const f = choices[Math.floor(rng() * choices.length)];
  const grams = f.min + Math.floor((f.max - f.min + 1) * rng() ** 2);
  let ticket = Math.floor(rng() * 1000);
  const shine = shines.findIndex((s) => (ticket -= s.chance) < 0);
  const reward = f.reward * shines[shine].multiplier;
  return { id: f.id, grams, giant: (grams - f.min) / (f.max - f.min) >= 0.95, reward, rank, shine };
}
export function cast(p, zone, point, now) {
  const rod = rods[p.level - 1];
  // Keep draws private and stable if a transaction is retried across splashdown.
  return {
    key: crypto.randomUUID(),
    version: c.version,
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
export function advance(a, p, now) {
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
    const f = roll(a.zone, a.bait, a.water, !p.tried, rng);
    p.tried = true;
    const bite = a.water + c.wait + Math.floor(c.jitter * rng());
    Object.assign(a, {
      phase: 'WAITING',
      fish: f,
      bite,
      teases: Math.floor(rng() * 3),
      expires: bite + c.reaction[f.rank] + a.rod.extra,
      strain: c.strain[f.rank],
      pull: c.pull[f.rank],
    });
    delete a.draws;
  }
  if (a.phase === 'WAITING' && now >= a.bite) a.phase = 'BITE';
  if (a.phase === 'BITE' && now >= a.expires) return ['late', a.expires];
  if (a.phase === 'REELING') {
    while (a.last + c.step <= now) {
      if (a.last >= a.input + c.heartbeat) a.held = false;
      a.last += c.step;
      const reason = step(a);
      if (reason) return [reason, a.last];
    }
  }
}
export function resume(a, ms) {
  a.paused += ms;
  for (const key of ['start', 'water', 'bite', 'expires', 'hooked', 'last']) if (a[key] != null) a[key] += ms;
  a.held = false;
}
export function snapshot(a, now, own) {
  if (!a) return { phase: 'IDLE' };
  const { phase, point, water, t, p, steps, held } = a;
  const elapsed = now - water;
  return {
    phase,
    point,
    water,
    ...(own && { castKey: a.key }),
    bob:
      phase === 'WAITING' && [1300, 3100].slice(0, a.teases).some((x) => elapsed >= x && elapsed < x + 300),
    ...(phase === 'REELING' && { ...pressure(steps), held, ...(own && { p, t, until: a.hooked + 45000 }) }),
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
  return { id, grams, giant, reward, shine, fresh: !prior, best: !!prior && best };
}
