import { drawRod } from './rod-art.js';
import { clamp01 } from './school.js';
import { config } from './catalog.js';

const { sin, cos, PI } = Math;
const ease = x => clamp01(x) ** 2 * (3 - 2 * clamp01(x));
const ink = '#14253f', gold = '#ffd579', pearl = '#fff9df';
const paths = new Map();

// Local coordinates start between the boots. Pose, line and rod share the
// same grip and tip on both the main thread and the lake worker.
export function fishingPose(m, now, reduced) {
  const t = reduced ? 0 : now / 1000;
  const casting = m.phase === 'CASTING';
  const pull = m.phase === 'REELING';
  const bite = m.phase === 'BITE';
  const cast = casting ? clamp01(1 + (now - m.water) / config.flight) : 1;
  const age = m.phase === 'IDLE' && m.result ? (now - m.result.at) / 1000 : Infinity;
  const landed = !!m.result?.id && age >= 0 && age < 2.25;
  const returning = !landed && age >= 0 && age < 0.65 && m.result?.reason !== 'cancel';
  const flight = reduced ? cast : ease((cast - 0.52) / 0.48);
  const wind = reduced ? 0 : ease(cast / 0.32) * (1 - ease((cast - 0.32) / 0.34));
  const snap = reduced ? 0 : casting ? ease((cast - 0.32) / 0.34)
    : m.phase === 'WAITING' ? 1 - ease((now - m.water) / 340) : 0;
  const since = (now - (m.hooked ?? m.water)) / 1000;
  const strike = pull && !reduced ? ease(since / 0.15) * (1 - ease((since - 0.15) / 0.39)) : 0;
  const haul = landed && !reduced ? 1 - ease((age - 1.45) / 0.8) : 0;
  const lift = haul * ease(age / 0.34);
  const recover = returning && !reduced ? 1 - ease(age / 0.65) : 0;
  const pump = pull ? (reduced ? 0.5 : 0.5 + 0.5 * sin(since * 5.6)) : 0;
  const tension = pull ? 0.46 + pump * 0.29 + (m.held ? 0.06 : 0) : 0;
  const brace = tension + 0.56 * strike + 0.58 * haul + 0.38 * recover;
  const dip = bite ? (reduced ? 0.4 : 0.65 + sin(t * 22) * 0.28) : 0;
  const lean = 0.055 + snap * 0.29 + dip * 0.16 - 0.24 * wind - brace * 0.28;
  const hips = [-5 * brace - 3 * wind, -64 + 6 * tension + 4 * snap + sin(t * 2.6) * 0.65];
  const grip = [28 + snap * 9 - 13 * wind - 11 * brace, hips[1] - 23 - wind * 31
    - 17 * brace - 9 * strike - 11 * lift + 8 * dip + 5 * snap + sin(t * 2.6)];
  const angle = -0.66 - wind * 1.65 + 0.38 * snap - tension * 0.56 - 0.55 * strike
    + 0.28 * dip - 0.42 * haul - 0.28 * lift - 0.39 * recover + 0.025 * sin(t * 2.6);
  const length = 126 + m.skin * 1.25;
  const tip = [grip[0] + cos(angle) * length, grip[1] + sin(angle) * length];
  const bend = -7 - tension * 29 - strike * 15 - dip * 22 - haul * (1 - lift) * 26
    + wind * 13 + snap * 17 * cos((cast - 0.54) * 8);
  const crank = reduced ? 0 : pull ? since * 11 : landed ? Math.min(age, 0.6) * 15 : 0;
  return { t, hips, grip, angle, tip, bend, crank, lean, flight, wind, snap,
    age, landed, returning, brace, lift, strike, tension, length };
}

// Solve a two-link chain with an explicit bend direction. Hands follow the
// reel and grip while the ankles stay planted during the cast and hook set.
function joint(a, b, upper, lower, direction) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.max(0.01, Math.hypot(dx, dy));
  const along = (d * d + upper * upper - lower * lower) / (2 * d);
  const height = direction * Math.sqrt(Math.max(0, upper * upper - along * along));
  return [a[0] + (dx * along - dy * height) / d, a[1] + (dy * along + dx * height) / d];
}

export function drawAngler(g, pose, skin, own, reduced) {
  const { t, hips, grip, tip, lean, bend, angle, crank, length, brace, snap, wind } = pose;
  const sea = own ? '#128f98' : '#6055a4';
  const gem = own ? '#62fff0' : '#f6abff';
  const shadow = own ? '#124466' : '#34295f';
  function paint(d, fill, stroke, width = 1) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    const path = paths.get(d);
    if (fill) { g.fillStyle = fill; g.fill(path); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(path); }
  }
  function dot(x, y, rx, ry, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, PI * 2);
    g.fill();
  }
  function silk(y, end, ...colors) {
    const v = g.createLinearGradient(0, y, 0, end);
    colors.forEach((c, i) => v.addColorStop(i / (colors.length - 1), c));
    return v;
  }
  function segment(a, b, width, color) {
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  }
  function limb(a, b, width, color) {
    segment(a, b, width + 2, ink);
    segment(a, b, width, color);
    segment([a[0] + 2, a[1]], [b[0] + 2, b[1]], width * 0.23, '#ffffff38');
  }
  function bodyPoint(x, y) {
    return [hips[0] + cos(lean) * x - sin(lean) * y, hips[1] + sin(lean) * x + cos(lean) * y];
  }
  function handle(x, y) {
    return [grip[0] + (x * cos(angle) - y * sin(angle)) * length / 110,
      grip[1] + (x * sin(angle) + y * cos(angle)) * length / 110];
  }
  const reel = handle(7 + 5 * cos(crank), 6 + 5 * sin(crank));
  function arm(shoulder, wrist, near) {
    const elbow = joint(shoulder, wrist, 26, 26, 1);
    limb(shoulder, elbow, 10, near ? sea : shadow);
    limb(elbow, wrist, 8, ink);
    const sleeve = [0.55 * shoulder[0] + 0.45 * elbow[0], 0.55 * shoulder[1] + 0.45 * elbow[1]];
    limb(shoulder, sleeve, 14, near ? pearl : '#b3cbde');
    segment(sleeve, [sleeve[0] * 0.85 + 0.15 * elbow[0], sleeve[1] * 0.85 + 0.15 * elbow[1]], 12, gold);
    segment(elbow, wrist, 1.5, gold);
    dot(...sleeve, 5.2, 5.2, shadow);
    dot(...sleeve, 3.9, 3.9, gold);
    dot(...sleeve, 2.6, 2.6, sea);
    dot(sleeve[0] - 0.5, sleeve[1] - 1, 1.2, 1.2, gem);
    const cuff = [wrist[0] * 0.73 + elbow[0] * 0.27, wrist[1] * 0.73 + elbow[1] * 0.27];
    segment(cuff, [cuff[0] * 0.75 + wrist[0] * 0.25, cuff[1] * 0.75 + wrist[1] * 0.25], 8.5, gold);
    dot(...wrist, 5.1, 4.8, ink);
    dot(...wrist, 4, 3.7, '#ffd9b2');
  }
  g.lineJoin = g.lineCap = 'round';
  dot(0, 0, 36, 6, '#35193655');
  for (const s of [1, -1]) {
    const hip = [hips[0] + s * 6, hips[1]];
    const ankle = [s * 17, -7 - s * 2];
    const knee = joint(hip, ankle, 29, 31, -1);
    limb(hip, knee, 12, '#253257');
    limb(knee, ankle, 9, shadow);
    g.save();
    g.translate(...ankle);
    paint('M-6 -6L4 -6Q7 0 14 2L15 6H-7Z', ink, ink);
    paint('M-7 5H14L15 7H-7ZM-6 -5L4 -2L7 -4L5 0L-6 -2Z', gold);
    g.restore();
    segment([knee[0] - 3, knee[1] + 1], [ankle[0] - 3, ankle[1] - 3], 1.3, gold);
    dot(...knee, 6.5, 4, gold);
    dot(...knee, 5.2, 3, sea);
  }
  arm(bodyPoint(7, -33), grip, false);
  g.save();
  g.translate(...hips);
  g.rotate(lean);
  const breeze = 0.08 * sin(t * 3.2) + 0.16 * snap - wind * 0.1;
  const lining = silk(-12, 42, shadow, sea, '#78e4db');
  const white = silk(-38, 26, '#fffefa', '#fff1d3', '#abc9dc');
  // Split coat tails and suspended sash.
  g.save();
  g.rotate(breeze);
  paint('M-10 -16Q-14 12 -46 37L-23 34L-14 48Q5 26 5 -5Z', lining, ink, 1.5);
  paint('M-7 -6Q-15 22 -42 35L-22 31L-14 45Q-11 33 -5 25L-15 38L-20 28L-30 30Z', gold);
  paint('M-13 4L-18 25L-23 23Z', pearl);
  paint('M-10 -8Q-26 5 -48 6L-42 9L-53 14Q-22 12 -7 0Z', '#ef6652', gold);
  g.restore();
  paint('M-15 -34Q-9 -44 5 -40L14 -34L12 -10L23 17L7 23L-8 18L-26 25L-14 -7Z', white, ink, 1.5);
  paint('M-13 -32L3 -20L11 -34L10 -8L17 14L6 19L-5 10L-19 20L-10 -7Z', shadow);
  paint('M-10 -26L1 -19L10 -30L5 -11L-3 -8Z', sea);
  paint('M-13 -14L3 -9L12 -13L13 -5L1 -2L-15 -8Z', ink, gold);
  paint('M-9 -13L-4 -8L-10 -2L-15 -9Z', gem, gold, 1.6);
  paint('M-5 -2L-8 12L-17 18M7 -3L12 12L8 16', null, gold, 1.6);
  paint('M-9 -46L5 -50L7 -36L-7 -33Z', '#f2b690', ink);
  paint('M-16 -42Q-5 -34 12 -43L11 -34L-3 -29L-18 -36Z', '#df4f44', ink);
  paint('M-16 -40Q-3 -34 10 -41', null, '#ffb363', 2);
  // High ponytail and two streaming scarf ends trail the upper body.
  g.save();
  g.translate(-11, -60);
  g.rotate(breeze + 0.12 * brace);
  paint('M0 20Q-23 22 -35 31T-62 33L-52 38L-57 44Q-40 43 -30 36T0 27Z', '#dd4542', ink);
  paint('M0 23Q-26 26 -33 35T-56 39', null, '#ffae67', 1.6);
  paint('M1 0C-34 -17 -20 26 -53 19Q-41 27 -30 19Q-36 29 -48 28C-14 37 -23 7 4 10Z',
    silk(-6, 31, '#264775', shadow, sea, gem), ink, 1.3);
  paint('M-3 2Q-18 -5 -23 11T-44 24Q-28 24 -21 13T-3 2', '#7de5e58c');
  g.restore();
  g.translate(0, -56);
  g.rotate(-lean * 0.6 + 0.04 * sin(t * 2));
  paint('M-12 -9Q6 -22 16 -7L16 1L19 4L16 5L15 11L11 14L2 12L-9 7Z', '#ffdbb9', '#63364a', 1.1);
  paint('M-9 -5L14 -8L10 -4L4 0L1 11L-9 7Z', '#eea27c');
  paint('M8 -2Q12 -4 15 -1L14 4Q11 6 9 3Z', '#fffdf7');
  if (reduced || t % 4.3 > 0.12) {
    dot(13, 1.5, 2.2, 3.3, shadow);
    dot(13, 3, 1.5, 1.4, sea);
    dot(12.5, 0, 0.9, 0.9, pearl);
    paint('M6 -4Q11 -2 16 -2L15 0Q11 -2 9 1Z', ink);
  } else paint('M8 1Q12 3 15 1', null, ink, 1.3);
  paint('M13 8L16 7', null, '#a54e50');
  const hair = silk(-21, 18, '#527ca2', '#263766', shadow, sea);
  paint('M-13 15C-11 5 -26 -6 -12 -17Q-1 -25 11 -16Q18 -14 20 -4L14 -7L16 -4L7 -11Q9 -4 3 1L5 14L-1 9L-3 18L-9 10L-16 16Z', hair, ink, 1.4);
  paint('M-16 -5Q-10 -20 8 -15L-4 -13L-1 -10L-9 -11Z M-5 1L-4 12L-1 5Z', '#97ecfc72');
  paint('M-9 -14Q-19 -26 -21 -22Q-21 -13 -15 -8L-25 -10L-19 -2L-10 -6Z', pearl, gold, 1.3);
  paint('M-14 -13L-9 -7L-14 0L-20 -7Z', gem, gold, 1.8);
  paint('M-14 -2L-15 10L-12 13L-10 10Z', gold);
  paint('M-3 -7Q-8 -2 -7 5M8 -13L14 -9', null, '#78ccd9', 1.1);
  g.restore();
  drawRod(g, skin, grip, ...tip, bend, t, reduced, crank);
  arm(bodyPoint(-7, -33), reel, true);
}
