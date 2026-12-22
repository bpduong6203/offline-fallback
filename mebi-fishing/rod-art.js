import { skins } from './catalog.js';

// Inlays at the reel seat, drawn in the local direction of the shaft.
const crests = [
  'M-8 0Q-4 -4 2 0Q-4 4 -8 0',
  'M-12 0L-4 -2L-5 -8L0 -4L6 -8L4 -2L13 0L4 2L5 8L0 4L-5 8L-4 2Z',
  'M-9 0Q-4 -12 14 -9Q9 2 -9 0M-6 0Q1 10 8 6Q6 0 -6 0',
  'M-9 -7Q-8 2 9 0L5 -4L14 0L5 4L9 1Q-8 2 -9 7L-15 4L-10 4L-10 -4L-15 -4Z',
  'M-12 -8Q-5 -8 0 -1Q7 -10 12 -7L12 7Q7 10 0 1Q-5 8 -12 8Z',
  'M-13 0L-5 -3L-8 -10L1 -5L17 0L1 5L-8 10L-5 3Z',
  'M-12 0Q-14 -7 -5 -7Q-3 -14 4 -7Q14 -9 11 0Q14 9 4 7Q-3 14 -5 7Q-14 7 -12 0',
  'M-14 -11L-3 -5Q2 -7 13 0Q2 7 -3 5L-14 11L-9 0Z',
  'M-16 4L1 -9L-1 -3L17 -6L-4 9L-1 2Z',
  'M-16 0L-8 -4L-14 -11L-1 -6L5 -10L3 -5L17 0L3 5L5 10L-1 6L-14 11L-8 4Z',
  'M-19 -13Q-7 -12 6 -4L16 0L6 4Q-7 12 -19 13L-9 6L-15 5L-4 0L-15 -5L-9 -6Z',
  'M-17 0L-5 -3L0 -13L5 -3L17 0L5 3L0 13L-5 3Z',
  'M-14 -2L7 -2L2 -7L-6 -7L9 -12L6 -8L13 -3L19 0L13 3L6 8L9 12L-6 7L2 7L7 2L-14 2Z',
];
const paths = new Map();
function path(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  return paths.get(d);
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

// Filigree follows the first section of the shaft, leaving the tip free to flex.
const inlays = {
  0: 'M0 0Q4 -13 18 -10Q13 -3 0 0M6 -2Q14 -4 22 4Q11 5 6 -2',
  1: 'M0 0L7 -10L8 -5L24 -8L12 1Z',
  2: 'M0 0Q8 -14 26 -9Q14 -1 0 0Z',
  3: 'M0 0L18 -12L15 -5L26 -6L14 0Z',
  4: 'M0 0Q8 -18 14 -7Q26 -10 24 -4L12 0Z',
  5: 'M0 0L12 -9L10 -3L24 -7L14 0Z',
  6: 'M0 0Q5 -15 11 -5Q17 -13 21 -6Q14 1 0 0Z',
  7: 'M0 0Q17 -2 23 -14Q19 0 8 0Q18 0 22 6Q5 6 0 0Z',
  8: 'M0 0L19 -12L14 -4L32 -8L8 3L12 -4Z',
  9: 'M-2 1Q10 -17 24 -8Q31 -3 37 -10Q32 1 21 -4Q12 -9 8 0L13 -2L10 3Z',
  10: 'M0 2Q1 -8 22 -15L16 -8L32 -12Q24 -3 13 -3L21 -2Q12 3 0 2Z',
  11: 'M0 0Q17 -18 32 -5Q19 -12 10 -2L20 -4Q13 2 0 0Z',
  12: 'M0 1Q4 -14 16 -11Q8 -8 14 -6Q22 -12 29 -7Q21 -9 18 -2L23 -3Q15 4 0 1Z',
};

export function drawRod(ctx, skin, hand, tipX, tipY, bend, time, reduced, crank = time) {
  const color = skins[skin].color;
  const dx = tipX - hand[0], dy = tipY - hand[1];
  const length = Math.hypot(dx, dy);
  const metal = [3, 5, 8, 11, 12].includes(skin) ? '#c2eeff' : '#ffda81';
  const ink = skin === 0 ? '#502e21' : '#112039';
  ctx.save();
  ctx.translate(...hand);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(length / 110, length / 110);
  ctx.lineCap = ctx.lineJoin = 'round';
  const lacquer = ctx.createLinearGradient(0, 0, 110, 0);
  [ink, color, '#ffffff', color, ink, color].forEach((c, i) => lacquer.addColorStop(i / 5, c));
  const gold = ctx.createLinearGradient(0, -9, 0, 9);
  ['#875431', metal, '#fffde6', metal, '#805433'].forEach((c, i) => gold.addColorStop(i / 4, c));
  // Keep guides and bindings on the same quadratic curve as the flexible tip.
  const arc = new Path2D();
  arc.moveTo(0, -2.6);
  arc.quadraticCurveTo(55, bend - 1.3, 110, -0.45);
  arc.lineTo(110, 0.45);
  arc.quadraticCurveTo(55, bend + 1.3, 0, 2.6);
  arc.closePath();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.stroke(arc);
  ctx.fillStyle = lacquer;
  ctx.fill(arc);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(55, bend, 110, 0);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = metal;
  ctx.stroke();
  for (const u of [0.32, 0.52, 0.71, 0.87, 1]) {
    ctx.save();
    ctx.translate(110 * u, 2 * bend * u * (1 - u));
    ctx.rotate(Math.atan2(2 * bend * (1 - 2 * u), 110));
    ctx.scale(1 - 0.49 * u, 1 - 0.49 * u);
    ctx.fillStyle = ink;
    ctx.fillRect(-2.4, -3.5, 4.8, 7);
    ctx.fillStyle = metal;
    ctx.fillRect(-1, -3.5, 2, 7);
    if (u < 1) {
      disc(ctx, 0, 4.4, 2.4, metal);
      disc(ctx, 0, 4.4, 1.3, ink);
    }
    ctx.restore();
  }
  ctx.fillStyle = ink;
  ctx.fillRect(-24, -4, 32, 8);
  ctx.fillStyle = gold;
  for (let x = -21; x < 4; x += 4) ctx.fillRect(x, -3.5, 1.2, 7);
  disc(ctx, -24, 0, 5, gold);
  disc(ctx, -24, 0, 3, color);
  ctx.save();
  ctx.translate(17, bend * 0.26);
  ctx.rotate(Math.atan2(1.38 * bend, 110));
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  const crest = path(crests[skin]);
  ctx.stroke(crest);
  ctx.fillStyle = gold;
  ctx.fill(crest);
  ctx.scale(0.83, 0.72);
  ctx.fillStyle = color;
  ctx.fill(crest);
  ctx.restore();
  if (inlays[skin]) {
    ctx.save();
    ctx.translate(22, bend * 0.32);
    ctx.rotate(Math.atan2(1.2 * bend, 110));
    const ornament = path(inlays[skin]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = ink;
    ctx.stroke(ornament);
    ctx.fillStyle = gold;
    ctx.fill(ornament);
    ctx.scale(0.88, 0.72);
    ctx.fillStyle = skin ? color : '#1d988e';
    ctx.fill(ornament);
    if (skin === 9) {
      for (let i = 0; i < 3; i++) disc(ctx, 11 + i * 4, -8, 1.1, ink);
    }
    ctx.restore();
  }
  // Lacquered pommel, knotted silk cord and hanging jade pendant.
  ctx.save();
  ctx.translate(-24, 0);
  ctx.rotate(-Math.atan2(dy, dx) + (reduced ? 0 : 0.21 * Math.sin(time * 3) + bend / 80));
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.stroke(path('M0 3V12'));
  ctx.fillStyle = metal;
  ctx.fill(path('M0 8L3.8 13L0 19L-3.8 13Z'));
  ctx.fillStyle = skin ? color : '#14e4c8';
  ctx.fill(path('M0 10L2 13L0 17L-2 13Z'));
  ctx.fillStyle = '#e85542';
  ctx.fill(path('M0 17L3 27L0 25L-2 28Z'));
  ctx.restore();
  disc(ctx, 7, 6, 8.6, ink);
  disc(ctx, 7, 6, 7.4, gold);
  disc(ctx, 7, 6, 5.6, ink);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + crank;
    disc(ctx, 7 + 6.5 * Math.cos(angle), 6 + 6.5 * Math.sin(angle), 0.55, ink);
  }
  disc(ctx, 7, 6, 4.1, color);
  ctx.save();
  ctx.translate(7, 6);
  ctx.rotate(crank);
  ctx.fillStyle = metal;
  ctx.fillRect(0, -0.85, 5, 1.7);
  disc(ctx, 5, 0, 2.1, ink);
  disc(ctx, 5, 0, 1.2, '#fffce5');
  ctx.restore();
  if (skin >= 5) {
    ctx.save();
    ctx.translate(110, 0);
    ctx.rotate(Math.atan2(-2 * bend, 110));
    const tip = path(skin === 12 ? 'M-12 0L-7 -6L-1 -7L-6 -4L0 -2L5 0L0 2L-6 4L-1 7L-7 6Z'
      : skin === 11 ? 'M-10 0Q0 -12 6 -4Q-6 -6 2 4L7 3Q0 11 -10 0'
      : skin === 10 ? 'M3 0Q-1 -7 -14 -8L-8 -4L-17 -4Q-8 2 3 0'
      : 'M-12 0L-5 -4L4 0L-5 4Z');
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.stroke(tip);
    ctx.fillStyle = gold;
    ctx.fill(tip);
    ctx.restore();
  }
  disc(ctx, 6, 4.8, 1.7, '#fffde2');
  disc(ctx, 110, 0, 3.5, metal);
  disc(ctx, 110, 0, 2.1, color);
  if (skin >= 5 && !reduced) {
    for (let i = 0; i < 4; i++) {
      const u = (time * 0.45 + i / 4) % 1;
      const along = (30 + 80 * u) / 110;
      ctx.save();
      ctx.translate(110 * along, 2 * bend * along * (1 - along) + 7 * Math.sin(i * 4 + time * 3));
      ctx.globalAlpha *= Math.sin(Math.PI * u);
      ctx.fillStyle = i % 2 ? color : '#fffcde';
      ctx.fill(path('M-4 0L-1 -1L0 -5L1 -1L4 0L1 1L0 5L-1 1Z'));
      ctx.restore();
    }
  }
  ctx.restore();
}

export function rodCard(canvas, skin) {
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(200, 90, 2, 200, 90, 225);
  bg.addColorStop(0, skins[skin].color + '70');
  bg.addColorStop(1, '#09182e');
  ctx.fillStyle = '#11263c';
  ctx.fillRect(0, 0, 400, 180);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 400, 180);
  drawRod(ctx, skin, [91, 121], 372, 34, -12, 1, false);
}
