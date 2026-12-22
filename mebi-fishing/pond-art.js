import { fish, shines } from './catalog.js';
import { fishModels } from './fish-models.js';

const localFish = Array.from({ length: 6 }, (_, zone) =>
  fish.filter((species) => species.zone === zone && species.rank < 3).map((species) => species.id),
);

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
    default: {
      const layered = ['scales', 'speckles', 'stars', 'lanterns'].includes(motif);
      const radius = motif === 'mottle' ? 3.8 : motif === 'petals' ? 3 : motif === 'speckles' ? 1 : 2;
      for (let i = 0; i < (layered ? 12 : 7); i++) {
        const x = 15 - i * (layered ? 3 : 5);
        const y = (i % 2 ? 1 : -1) * (3 + (i % 3) * 1.4);
        ellipse(ctx, x, y, motif === 'plates' ? 3.8 : radius,
          motif === 'petals' ? 4.3 : motif === 'scales' ? 1 : radius, accent);
      }
    }
  }
}

function face(ctx, model, accent, top) {
  const feature = model.feature;
  const eyeX = feature === 'hammer' ? 28 : 17;
  const eyeY = feature === 'hammer' ? 8 : 5;
  const eyeSize = feature === 'bigEyes' ? 3.8 : 2.6;
  for (const side of top ? [-1, 1] : [-1]) {
    ellipse(ctx, eyeX, eyeY * side, eyeSize, eyeSize * 0.90, '#f4daa3');
    ellipse(ctx, eyeX + 0.6, eyeY * side, eyeSize * 0.55, eyeSize * 0.64, '#111b2b');
    ellipse(ctx, eyeX + 1, eyeY * side - 0.65, 0.7, 0.7, '#fff9e9');
    if (['whiskers', 'feelers', 'horns'].includes(feature)) {
      ctx.beginPath();
      ctx.moveTo(19, 4 * side);
      ctx.quadraticCurveTo(31, 5 * side, (feature === 'horns' ? 30 : 36), 12 * side);
      ctx.strokeStyle = accent;
      ctx.lineWidth = feature === 'horns' ? 2.7 : 1;
      ctx.stroke();
    }
  }
  if (feature === 'lure') ellipse(ctx, 36, -13, 3.4, 2.7, accent);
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

export function pondFish(ctx, x, y, angle, size, id, time, energy = 1, shine = 0, top = true) {
  const model = fishModels[id];
  const accent = shine === 6 ? '#9865d8' : shine ? shines[shine].color : model.accent;
  const speed = model.tail === 'ribbon' || model.tail === 'whip' ? 5.5 : 7;
  const hips = Math.sin(time * speed) * 3 * energy;
  const tail = hips + Math.sin(time * speed - 1.2) * 7 * energy;
  const finAngle = Math.sin(time * speed + 1) * 0.22 * energy;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size * model.length, size * model.depth * (top ? 0.82 : 1));
  if (top) ellipse(ctx, -3, 5, 29, 10, '#00091840');

  ctx.save();
  ctx.translate(-26, tail);
  ctx.rotate((tail - hips) * -0.052);
  fillShape(ctx, tails[model.tail], accent);
  ctx.restore();

  for (const side of top ? [-1, 1] : [-1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.rotate(finAngle);
    ctx.globalAlpha *= 0.82;
    fillShape(ctx, fins[model.fin], accent);
    ctx.restore();
  }

  const brow = model.brow * 14;
  const taper = model.taper * 8;
  const scales = ctx.createLinearGradient(0, -14, 0, 14);
  const colors = shine === 5
    ? ['#633d91', '#468dba', '#4ab9a4', '#e8ce6d', '#e77d9c']
    : shine === 6
      ? ['#18112e', '#331d50', '#472465', '#9865d8']
      : ['#182839', model.base, model.base, accent];
  colors.forEach((color, i) => scales.addColorStop(i / (colors.length - 1), color));
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.bezierCurveTo(28, -brow, -2, -14, -15, hips - taper);
  ctx.quadraticCurveTo(-23, tail - 2, -28, tail - 2);
  ctx.lineTo(-28, tail + 2);
  ctx.quadraticCurveTo(-23, tail + 2, -15, hips + taper);
  ctx.bezierCurveTo(-2, top ? 14 : 16, 28, brow * 0.83, 27, 0);
  ctx.fillStyle = scales;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.globalAlpha *= 0.8;
  markings(ctx, model.markings, accent);
  ctx.beginPath();
  ctx.moveTo(-16, hips - 3);
  ctx.quadraticCurveTo(2, -9, 13, -7);
  ctx.strokeStyle = '#fff7e441';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  const head = headShapes[model.feature];
  if (head) fillShape(ctx, head, model.base);
  face(ctx, model, accent, top);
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
  const count = exhibits?.length ?? 6;
  for (let i = 0; i < count; i++) {
    const phase = (i * 2.399 + time * (0.32 + i * 0.017));
    const rx = w * (0.19 + (i % 3) * 0.062);
    const ry = h * (0.17 + (i % 2) * 0.09);
    const x = w / 2 + Math.cos(phase) * rx;
    const y = h * (exhibits ? 0.49 : 0.40) + Math.sin(phase) * ry;
    const scale = Math.min(w / 420, h / 230, 1.25) * (0.7 + (i % 3) * 0.17);
    const exhibit = exhibits?.[i];
    ctx.save();
    ctx.globalAlpha = exhibits ? 1 : 0.58 + (i % 3) * 0.12;
    pondFish(ctx, x, y, Math.atan2(Math.cos(phase) * ry, -Math.sin(phase) * rx), scale,
      exhibit?.id ?? pondFishId(zone, i), time + i, reduced ? 0 : 1, exhibit?.shine);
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
