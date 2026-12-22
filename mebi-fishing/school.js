// The server samples this same 900 × 500 lake only on splashdown and release.
// Clients interpolate locally, so swimming never needs a stream of positions.
export const lakeWidth = 900;
export const clamp01 = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
export function lane(w, people, key) {
  const size = w / people.length;
  return { x: (people.findIndex(p => p.key === key) + 0.5) * size, size };
}
export function landing(people, key, [u, v]) {
  const { x, size } = lane(lakeWidth, people, key);
  return [x + (u - 0.5) * 0.86 * size, 150 + v * 145];
}

export function position(member, now) {
  const { seed, slot, enter, escape } = member;
  const t = now / 1000;
  const phase = seed % 6283 / 1000;
  const rate = 0.24 + (seed % 13) * 0.009;
  const wave = t * rate + phase;
  // Overlapping home ranges and incommensurate turns keep the school dispersed.
  const center = 184 + ((slot * 7) % 10) * 59;
  let x = center + 100 * Math.sin(wave) + 40 * Math.cos(wave * 1.83);
  let y = 228 + 61 * Math.sin(wave * 1.29 + slot) + 27 * Math.cos(wave * 2.13);
  if (enter != null) {
    const u = ease(clamp01((now - enter) / 4600));
    x = mix(center < 450 ? -60 : 960, x, u);
    y = mix(180 + seed % 104, y, u);
  }
  if (escape && now < escape.at + 5500) {
    const s = Math.max(0, (now - escape.at) / 1000);
    const dash = 1 - Math.exp(-4 * s);
    const turn = Math.max(0, s - 0.55) * 2.7;
    const settle = ease(clamp01((s - 1.6) / 3.9));
    x = mix(escape.x + escape.dir * dash * (103 + 34 * Math.sin(turn)), x, settle);
    y = mix(escape.y + escape.up * dash * (39 - 34 * Math.cos(turn)), y, settle);
  }
  return { x, y };
}

export function approach(track, now) {
  const { from, to, start, duration, side } = track;
  const t = clamp01((now - start) / duration);
  const u = ease(t);
  const curve = Math.sin(Math.PI * u);
  return {
    x: mix(from.x, to[0] - side * 36, u),
    y: mix(from.y, to[1], u) + curve * (from.y > 235 ? -24 : 24),
    u,
  };
}
