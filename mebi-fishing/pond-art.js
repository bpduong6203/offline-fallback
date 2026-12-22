import { fish, shines } from './catalog.js';
import { swimBody, wander } from './swim.js';
import { fishModels } from './fish-models.js';

// Ten columns in catalog ID order. The same sheet serves the DOM and OffscreenCanvas.
let atlas;
export const getAtlas = () => atlas;
export function setAtlas(image) {
  atlas = image;
}

export function portrait(ctx, id, shine, width, time = 0, energy = 0, turn = 0) {
  const index = Number(id.slice(1)) - 1;
  const height = width * 0.75;
  if (shine) {
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.48);
    halo.addColorStop(0, shines[shine].color);
    halo.addColorStop(1, shines[shine].color + '00');
    ellipse(ctx, 0, 0, width / 2, height / 2, halo);
  }
  const sx = (index % 10) * 200;
  const sy = Math.floor(index / 10) * 150;
  if (energy) swimBody(ctx, atlas, sx, sy, width, fishModels[id], time, energy, turn);
  else ctx.drawImage(atlas, sx, sy, 200, 150, -width / 2, -height / 2, width, height);
  if (shine) {
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate((i - 2) * width * 0.19, (i % 2 ? -1 : 1) * height * 0.28);
      const pulse = width / 100 * (1 + 0.28 * Math.sin(time * 4 + i));
      ctx.scale(pulse, pulse);
      const color = shine === 5 ? 'hsl(' + i * 70 + ' 90% 60%)' : shines[shine].color;
      fillShape(ctx, 'M0 -8 Q1 -1 6 0 Q1 1 0 8 Q-1 1 -6 0 Q-1 -1 0 -8', color);
      fillShape(ctx, 'M0 -5 L1 -1 4 0 1 1 0 5 -1 1 -4 0 -1 -1Z', '#fff');
      ctx.restore();
    }
  }
}

const localFish = Array.from({ length: 6 }, (_, zone) =>
  fish.filter((species) => species.zone === zone && species.rank < 3).map((species) => species.id),
);

const underwaterModels = Object.fromEntries(Object.entries(fishModels).map(([id, model]) =>
  [id, { ...model, base: '#144663', accent: '#74d8d2', feature: null, markings: 'lateral' }],
));

const tau = Math.PI * 2;
const tails = {
  fork: 'M5 0 Q-5 -4 -21 -11 L-14 0 L-21 11 Q-5 4 5 0Z',
  round: 'M5 0 C-10 -9 -21 -14 -23 -3 C-30 13 -12 13 5 0Z',
  fan: 'M5 0 Q-13 -4 -28 -18 Q-39 1 -23 18 Q-10 5 5 0Z',
  ribbon: 'M6 -2 C-8 -8 -19 -13 -34 -7 Q-23 -4 -19 1 Q-28 6 -34 12 Q-12 9 6 2Z',
  crescent: 'M4 -1 Q-11 -7 -28 -18 Q-25 -7 -17 0 Q-25 7 -27 17 Q-11 6 4 1Z',
  whip: 'M7 -3 Q-25 -3 -43 4 Q-34 -4 -22 -6 L7 2Z',
  coil: 'M6 -2 Q-10 4 -14 18 Q-19 35 -30 27 Q-37 21 -27 15 Q-34 23 -25 23 Q-20 20 -21 11 Q-16 3 6 -2Z',
};
const fins = {
  soft: 'M9 3 Q6 13 -7 14 L-5 6Z',
  spine: 'M15 3 L9 10 L4 9 L0 15 L-6 13 L-14 14 L-17 6Z',
  veil: 'M17 3 Q10 16 -1 14 Q-9 20 -19 10 L-15 6Z',
  wing: 'M13 2 Q3 21 -23 21 Q-12 12 -10 3Z',
  plume: 'M18 2 L15 13 L10 12 L6 21 L1 17 L-7 23 L-7 17 L-19 20 L-11 6Z',
  ray: 'M21 1 Q12 10 -14 31 Q-17 16 -27 8 L-17 2Z',
  sail: 'M18 3 Q21 25 3 23 Q-9 22 -23 6Z',
};
const paths = new Map();
function fillShape(ctx, shape, color) {
  if (!paths.has(shape)) paths.set(shape, new Path2D(shape));
  ctx.fillStyle = color;
  ctx.fill(paths.get(shape));
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function markings(ctx, motif, accent) {
  switch (motif) {
    case 'bars':
    case 'stripes':
    case 'slashes':
    case 'lightning': {
      const slant = ['slashes', 'lightning'].includes(motif);
      const count = motif === 'lightning' ? 2 : motif === 'stripes' ? 8 : 4;
      for (let i = 0; i < count; i++) {
        const x = 10 - i * 32 / count;
        ctx.beginPath();
        ctx.moveTo(x - (slant ? 9 : 2), -14);
        ctx.lineTo(x + (slant ? 4 : 0), -1);
        ctx.lineTo(x - (motif === 'lightning' ? 3 : 0), 1);
        ctx.lineTo(x + (slant ? 7 : 2), 13);
        ctx.strokeStyle = accent;
        ctx.lineWidth = motif === 'stripes' ? 1.4 : 2.8;
        ctx.stroke();
      }
      break;
    }
    case 'stripe':
    case 'lateral':
    case 'ribbon':
      ctx.beginPath();
      ctx.moveTo(-28, 2);
      ctx.quadraticCurveTo(2, motif === 'ribbon' ? -12 : 5, 25, -1);
      ctx.lineWidth = motif === 'lateral' ? 1.4 : 3;
      ctx.strokeStyle = accent;
      ctx.stroke();
      break;
    case 'mask':
    case 'eyespot':
    case 'eclipse':
      ellipse(ctx, motif === 'mask' ? 13 : -10, 0, 7, 9, accent);
      ellipse(ctx, motif === 'mask' ? 15 : -8, 0.5, 4, 6, '#24253f');
      break;
    case 'patches':
      ellipse(ctx, -11, -4, 9, 6, accent);
      ellipse(ctx, 8, 5, 9, 6, accent);
      ellipse(ctx, 21, -5, 5, 4, accent);
      break;
    case 'scales':
      break;
    case 'stars':
    case 'lanterns':
    case 'petals':
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.translate(9 - i * 4.8, Math.sin(i * 2.4) * 4);
        ctx.rotate(i * 0.7);
        if (motif === 'petals') {
          fillShape(ctx, 'M0 0 Q-5 -1 -3 -5 Q1 -4 0 0 M0 0 Q4 -3 4 1 Q2 4 0 0', accent);
        } else if (motif === 'stars') {
          fillShape(ctx, 'M0 -3 L.7 -.7 3 0 .7 .7 0 3 -.7 .7 -3 0 -.7 -.7Z', accent);
        } else ellipse(ctx, 0, 0, 2.5, 2.5, accent + '66');
        ellipse(ctx, 0, 0, 0.95, 0.95, '#ffffd7');
        ctx.restore();
      }
      break;
    default: {
      const layered = motif === 'speckles';
      const radius = motif === 'mottle' ? 3.8 : motif === 'speckles' ? 1 : 2;
      for (let i = 0; i < (layered ? 12 : 7); i++) {
        const x = 15 - i * (layered ? 3 : 5);
        const y = (i % 2 ? 1 : -1) * (3 + (i % 3) * 1.4);
        ellipse(ctx, x, y, motif === 'plates' ? 3.8 : radius,
          radius, accent);
      }
    }
  }
}

function gradient(ctx, x1, y1, x2, y2, ...colors) {
  const paint = ctx.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

function stroke(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

const ribs = new Map();
function membrane(ctx, shape, base, accent, tail = false) {
  const paint = tail
    ? gradient(ctx, 1, 0, -26, 0, base, accent, accent + 'a8', '#fff8ceee')
    : gradient(ctx, 0, 3, 0, 20, base, accent, accent + 'bb', '#fffadcdd');
  fillShape(ctx, shape, paint);
  const outline = paths.get(shape);
  stroke(ctx, outline, '#0b253c99', 0.65);
  ctx.save();
  ctx.clip(outline);
  if (!ribs.has(shape)) {
    const fan = new Path2D();
    for (let i = -8; i <= 8; i++) {
      fan.moveTo(tail ? 2 : 10, tail ? 0 : 3);
      if (tail) fan.quadraticCurveTo(-10, i * 0.8, -35, i * 3.6);
      else fan.quadraticCurveTo(i * 2, 12, i * 5 - 14, 26);
    }
    ribs.set(shape, fan);
  }
  stroke(ctx, ribs.get(shape), '#32193950', 0.8);
  stroke(ctx, ribs.get(shape), '#fff6cda8', 0.34);
  stroke(ctx, outline, '#fffad47d', 1.45);
  ctx.restore();
}

// Draw the scale lattice in two passes, including on the worker.
let lattice;
function scales(ctx, accent) {
  if (!lattice) {
    lattice = new Path2D();
    for (let row = -4; row <= 4; row++) {
      for (let i = 0; i < 9; i++) {
        const x = 11 - i * 3.8 - (row % 2) * 1.9;
        const y = row * 2.5;
        lattice.moveTo(x, y - 2.4);
        lattice.quadraticCurveTo(x - 4, y, x, y + 2.4);
      }
    }
  }
  stroke(ctx, lattice, '#0a192e66', 0.54);
  ctx.translate(0.35, 0.34);
  stroke(ctx, lattice, accent + 'a6', 0.4);
}

const cheek = 'M11 -8 Q6 -2 11 7 Q18 10 26 2 L27 0 Q22 -9 11 -8Z';
const gill = 'M12 -7 Q4 -1 12 7 Q8 1 12 -7Z';
const feather = 'M9 1 C5 3 -2 5 -11 14 Q-3 15 3 12 Q9 9 9 1Z';
const barb = 'M15 -5 Q19 -12 11 -16 L17 -14 L16 -20 Q25 -14 20 -5Z';
function face(ctx, model, accent, top) {
  const feature = model.feature;
  const eyeX = feature === 'hammer' ? 28 : 17.8;
  const eyeY = feature === 'hammer' ? 8 : top ? 6.2 : 3.1;
  const eyeSize = feature === 'bigEyes' ? 3.85 : top ? 2.05 : 2.85;
  ctx.save();
  ctx.scale(1, Math.min(1.13, model.brow + 0.14));
  fillShape(ctx, cheek, gradient(ctx, 18, -8, 18, 9, model.base, accent + '85', '#ffedb898'));
  fillShape(ctx, gill, '#091d39c9');
  ctx.translate(0.8, 0);
  fillShape(ctx, gill, '#fffad4aa');
  ctx.restore();
  if (headShapes[feature]) fillShape(ctx, headShapes[feature], model.base);
  if (feature === 'horns') fillShape(ctx, barb, gradient(ctx, 12, -20, 16, -6, '#fff5b0', accent, model.base));
  for (const side of top ? [-1, 1] : [-1]) {
    ctx.save();
    ctx.translate(eyeX, eyeY * side);
    ctx.scale(eyeSize, eyeSize);
    ellipse(ctx, 0, 0, 1.18, 1.16, '#091b2e');
    ellipse(ctx, 0, 0, 1, 1, gradient(ctx, 0, -1, 0, 1, '#fffaca', accent, '#e38a32'));
    ellipse(ctx, 0.13, 0, 0.65, 0.78, '#061326');
    ellipse(ctx, 0.34, -0.37, 0.26, 0.26, '#fff');
    ellipse(ctx, -0.32, 0.36, 0.11, 0.11, '#d3ffff');
    ctx.restore();
    if (['whiskers', 'feelers', 'horns'].includes(feature)) {
      ctx.beginPath();
      ctx.moveTo(24, side);
      ctx.bezierCurveTo(43, side * 3, 28, side * 18, 18, side * 14);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.88;
      ctx.stroke();
    }
  }
  if (!top) {
    fillShape(ctx, 'M20 1 Q25 3 28 0 Q27 5 20 1', '#2d192a');
    fillShape(ctx, 'M22 3 Q26 4 27 2 Q27 5 22 3', '#fff4c6');
  }
  if (feature === 'lure') {
    ellipse(ctx, 36, -13, 5, 5, accent + '44');
    ellipse(ctx, 36, -13, 3, 3, accent);
    ellipse(ctx, 36, -14, 1.4, 1.4, '#fffde4');
  }
}
const headShapes = {
  bill: 'M21 -3 L45 -1 L23 2Z',
  snout: 'M20 -4 L37 -1 L22 3Z',
  saw: 'M18 -4 L27 -3 L28 -5 L31 -2 L36 -3 L37 -1 L41 0 L37 1 L36 3 L31 2 L28 5 L27 3 L18 4Z',
  hammer: 'M23 -5 Q23 -12 30 -11 Q34 0 30 11 Q23 12 23 5Z',
  beak: 'M21 -4 Q31 -4 29 2 L23 4Z',
  jaw: 'M16 -5 Q39 -13 38 2 Q31 12 14 7 L25 1Z',
  crown: 'M17 0 Q14 -19 21 -19 L25 -14 L27 -18 L30 -13 L37 -12 L37 -8 L28 -8 L24 0Z',
  lure: 'M12 -6 Q23 -27 36 -14 L37 -11 Q24 -23 16 -6Z',
};

export function pondFish(ctx, x, y, angle, size, id, time, energy = 1, shine = 0, top = true, submerged = false) {
  // At the end of a pass the side profile turns edge-on. Blend through
  // the dorsal model so the fish retains volume as it changes direction.
  const sideView = top ? Math.min(1, Math.abs(Math.cos(angle)) / 0.42) : 1;
  const blend = sideView * sideView * (3 - 2 * sideView);
  if (atlas && !submerged && blend > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= blend;
    const pitch = Math.sin(time * 3.1) * 0.036 * energy;
    if (top) {
      // Keep the dorsal fin upright while the fish turns.
      const heading = Math.cos(angle);
      const bank = Math.sin(angle) * Math.min(1, Math.abs(heading) * 3);
      ctx.rotate(bank * Math.sign(heading) * 0.42 + pitch);
      const facing = Math.sign(heading) * (0.45 + 0.55 * Math.tanh(2.5 * Math.abs(heading)));
      ctx.scale(-facing, 1 - 0.13 * Math.abs(bank));
    } else {
      ctx.rotate(angle + pitch);
      ctx.scale(-1, 1);
    }
    portrait(ctx, id, shine, size * (top ? 84 : 94), time, energy, top ? Math.sin(angle) : 0);
    ctx.restore();
    if (blend === 1) return;
  }
  const model = submerged ? underwaterModels[id] : fishModels[id];
  const accent = shine === 6 ? '#9865d8' : shine ? shines[shine].color : model.accent;
  const speed = model.tail === 'ribbon' || model.tail === 'whip' ? 5.5 : 7;
  const hips = Math.sin(time * speed) * 3 * energy;
  const tail = hips + Math.sin(time * speed - 1.2) * 7 * energy;
  const finAngle = Math.sin(time * speed + 1) * 0.22 * energy;

  ctx.save();
  if (atlas && !submerged) ctx.globalAlpha *= 1 - blend;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size * model.length, size * model.depth * (top ? 0.82 : 1));
  if (top) ellipse(ctx, -3, 5, 29, 10, '#00091840');

  ctx.save();
  ctx.translate(-26, tail);
  ctx.rotate((tail - hips) * -0.052);
  membrane(ctx, tails[model.tail], model.base, accent, true);
  ctx.restore();

  for (const side of top ? [-1, 1] : [-1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.rotate(finAngle);
    membrane(ctx, fins[model.fin], model.base, accent);
    ctx.restore();
  }

  if (!top && model.fin !== 'ray') {
    membrane(ctx, 'M-2 5 Q-8 17 -22 16 L-16 4Z', model.base, accent);
  }
  const brow = model.brow * 14;
  const taper = model.taper * 8;
  const bodyPaint = ctx.createLinearGradient(0, -14, 0, 14);
  const colors = shine === 5
    ? ['#633d91', '#468dba', '#4ab9a4', '#e8ce6d', '#e77d9c']
    : shine === 6
      ? ['#18112e', '#331d50', '#472465', '#9865d8']
      : ['#0b2239', model.base, accent, model.base, '#ffefce'];
  colors.forEach((color, i) => bodyPaint.addColorStop(i / (colors.length - 1), color));
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.bezierCurveTo(28, -brow, -2, -14, -15, hips - taper);
  ctx.quadraticCurveTo(-23, tail - 2, -28, tail - 2);
  ctx.lineTo(-28, tail + 2);
  ctx.quadraticCurveTo(-23, tail + 2, -15, hips + taper);
  ctx.bezierCurveTo(-2, top ? 14 : 16, 28, brow * 0.83, 27, 0);
  ctx.fillStyle = bodyPaint;
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = '#0c253ca8';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.clip();
  ctx.globalAlpha *= 0.86;
  markings(ctx, model.markings, accent);
  if (!['shark', 'hammer', 'catfish', 'eel', 'ray', 'loach'].includes(model.profile)) {
    ctx.save();
    scales(ctx, accent);
    ctx.restore();
  }
  const sheen = gradient(ctx, 0, -11, 0, 11, '#071d344a', '#fffbc573', '#ffffff00', '#08133355', '#fff3bdab');
  ctx.fillStyle = sheen;
  ctx.fillRect(-30, -18, 60, 36);
  fillShape(ctx, 'M-18 -3 Q-4 -10 11 -7 Q-1 -7 -18 -3', '#fffbd9a8');
  ctx.restore();
  if (!top && model.fin !== 'ray') {
    ctx.save();
    ctx.rotate(finAngle * 0.5);
    membrane(ctx, feather, model.base, accent);
    ctx.restore();
  }
  face(ctx, model, accent, top);
  if (shine) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(i * 14 - 29, (i % 2 ? -1 : 1) * (12 + i));
      const pulse = 0.9 + 0.35 * Math.sin(time * 4 + i * 7);
      ctx.scale(pulse, pulse);
      fillShape(ctx, 'M0 -5 Q0 -1 4 0 Q0 1 0 5 Q0 1 -4 0 Q0 -1 0 -5', '#fffbd8');
      ctx.restore();
    }
  }
  ctx.restore();
}

export function pondWater(ctx, w, h, time, zone = 0) {
  const shallow = ['#418474', '#466d64', '#416a68', '#397c84', '#575579', '#41466f'][zone];
  const water = ctx.createRadialGradient(w * 0.45, h * 0.34, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
  water.addColorStop(0, shallow);
  water.addColorStop(0.47, '#1e525a');
  water.addColorStop(1, '#0a263c');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 26; i++) {
    const x = w * ((i * 0.618) % 1);
    const y = h * ((i * 0.419) % 1);
    ellipse(ctx, x, y, 9 + (i % 8) * 5, 3 + (i % 6) * 3, i % 2 ? '#a6d7c317' : '#062d4233');
  }
  for (let i = 0; i < 12; i++) {
    const x = w * ((i * 0.568 + 0.13) % 1);
    const y = h * ((i * 0.273) % 1) + Math.sin(time * 0.55 + i) * 7;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.quadraticCurveTo(x, y - 5, x + 18, y - 1);
    ctx.strokeStyle = '#b8f4dd2b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const x = w * (i < 5 ? 0.035 + i * 0.038 : 0.965 - (i - 5) * 0.04);
    const y = h * (0.14 + ((i * 0.147) % 0.48));
    const radius = 8 + (i % 4) * 3;
    ellipse(ctx, x + 2, y + 4, radius + 1, radius * 0.72, '#082f3966');
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, radius, radius * 0.74, i, 0.36, tau - 0.21);
    ctx.closePath();
    ctx.fillStyle = i % 3 ? '#587e60' : '#789367';
    ctx.fill();
    if (i === 2 || i === 6) {
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * tau / 5;
        ellipse(ctx, x + 4 * Math.cos(angle), y + 3 * Math.sin(angle), 3, 2, '#dfb2a7');
      }
      ellipse(ctx, x, y, 2, 1.5, '#fff1ba');
    }
  }
}

export function pondFishId(zone, i) {
  const list = localFish[zone];
  return list[i % list.length];
}

export function swimPond(ctx, w, h, time, exhibits, zone = 0, reduced = false) {
  const ids = exhibits ? exhibits.map((item) => item.id) : localFish[zone].slice(0, 6);
  const members = wander(ctx.canvas, w, h, time, ids, !!exhibits, reduced);
  for (const [i, member] of members.entries()) {
    const { x, y, angle, clock, speed, pace } = member;
    const effort = reduced ? 0 : 0.42 + 0.58 * speed / pace;
    const scale = exhibits
      ? 1.25 + 0.08 * (i % 3)
      : Math.min(w / 420, h / 230, 1.25) * (0.76 + (i % 3) * 0.17);
    const exhibit = exhibits?.[i];
    ctx.save();
    ctx.globalAlpha = exhibits ? 1 : 0.76 + (i % 3) * 0.10;
    pondFish(ctx, x, y, angle, scale, ids[i], clock, effort, exhibit?.shine);
    ctx.restore();
  }
}

export function paintAquarium(canvas, exhibits, time, reduced) {
  const w = 640, h = 260;
  const ratio = Math.min(devicePixelRatio, 1.5);
  const width = Math.round(w * ratio), height = Math.round(h * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  const t = reduced ? 0 : time / 1000;
  pondWater(ctx, w, h, t, 4);
  swimPond(ctx, w, h, t, exhibits, 4, reduced);
}
