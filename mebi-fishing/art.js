import { skins, species, signals, shines } from './catalog.js';
const pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos;
let ctx;
function line(color, w, ...pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let n = 2; n < pts.length; n += 2) ctx.lineTo(pts[n], pts[n + 1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
function oval(color, x, y, a, b = a, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, a, b, angle, 0, pi * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function ring(x, y, r, color, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.36, 0, 0, 2 * pi);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function rect(color, x, y, w, h, r = 0) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}
function grad(y, end, ...colors) {
  const g = ctx.createLinearGradient(0, y, 0, end);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function shape(color, path) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(path));
}
function move(x, y, scale = 1, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(angle);
}
const hues = [
  36, 189, 320, 13, 47, 92, 21, 161, 193, 204, 48, 344, 166, 9, 219, 38, 26, 170, 83, 346, 44, 218, 54, 119,
  19, 190, 57, 155, 217, 333, 2, 277, 209, 180, 201, 187, 226, 208, 191, 239, 194, 260, 189, 300, 57, 209,
  346, 264, 187, 310, 87, 194, 234, 27, 334, 203, 51, 138, 14, 194, 165, 92, 45, 358, 282, 34, 8, 160, 257,
  51, 174, 211, 235, 105, 14, 342, 190, 198, 155, 37, 221, 215, 263, 274, 155, 319, 249, 176, 201, 285,
];
function creature(index, x, y, scale, angle = 0, shine = 0, time = 0) {
  move(x, y, scale, angle);
  const glow = shines[shine].color;
  if (shine) {
    const halo = ctx.createRadialGradient(-8, 0, 8, -8, 0, 54);
    halo.addColorStop(0, glow);
    halo.addColorStop(1, glow + '00');
    ctx.save();
    ctx.scale(1.55, 1);
    oval(halo, -8, 0, 54);
    ctx.restore();
  }
  const h = hues[index],
    ink = 'hsl(' + h + ' 58% 29%)',
    base = 'hsl(' + h + ' 77% 55%)',
    pale = 'hsl(' + ((h + 24) % 360) + ' 93% 80%)';
  let body = grad(-30, 30, ink, base, pale, '#fff3d1');
  if (shine === 5)
    body = grad(-26, 26, '#f35b76', '#ff9b3f', '#ffea64', '#53e19d', '#47c9ff', '#5855f5', '#cc68ff');
  else if (shine === 6) body = grad(-26, 26, '#bb85ff', '#371464', '#08071f', '#6126a9', '#86fff8');
  else if (shine) body = grad(-26, 26, ink, glow, glow, '#fff');
  const n = index % 8;
  ctx.scale(1, [0.88, 0.77, 1.05, 1, 0.82, 0.68, 0.96, 1.12][n]);
  if ([23, 35, 38, 43, 46, 47].includes(index)) ctx.scale(1, 0.58);
  if (index === 31) shape(ink, 'M-36 0 Q0 -90 31 0 Q0 90 -36 0M-18 0L-84 6L-18 -6');
  shape(
    ink,
    n % 3 === 0
      ? 'M-23 0Q-49 -1 -69 -31Q-83 -2 -66 28Q-48 3 -23 0'
      : 'M-26 1Q-52 -24 -77 -20L-62 0L-77 23Q-50 20 -26 1',
  );
  shape(base, n % 2 ? 'M-26 -12L-37 -33Q6 -43 25 -16L-19 -9' : 'M-28 -14Q0 -51 22 -12L22 -4L-20 0');
  if (n > 4) {
    shape(pale, 'M-42 -2Q-80 -48 -90 -19Q-71 -27 -42 3M-41 0Q-66 45 -86 26Q-74 31 -41 -3');
    shape(base, 'M-15 15Q-22 36 -41 35Q-39 15 -21 5');
  }
  oval(body, 2, 0, 52, 26);
  {
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 3 + (index % 4); i++) {
      const u = -35 + i * 15;
      if (n === 1 || n === 6 || index === 24) oval(index === 24 ? '#fff5d8' : pale, u, -4, 5, 37, -0.18);
      else if (n === 3 || n === 7) oval(index === 7 ? '#f4d158' : ink, u, -10 + sin(i * 3) * 11, 10, 11);
      else for (let j = 0; j < 3; j++) oval(n === 2 ? '#ffe29d' : ink, u + j * 4, -15 + j * 10, 2 + n / 4);
    }
    ctx.restore();
    oval('#fff7dc', 10, 18, 24, 4, -0.16);
    oval(base, 0, 8, 16, 8, -0.47);
    oval('#fffbdd', 33, -6, 10);
    oval('#112f44', 35, -6, 7);
    oval('#ffffff', 37, -9, 2.7);
    oval('#ff9973', 35, 8, 6, 3);
    line(ink, 2, 46, 6, 50, 7, 54, 5);
    if ([4, 7, 15, 47].includes(index)) line(pale, 2, 51, 6, 60, 10, 53, 21);
    if (index === 38 || index === 39) shape(ink, 'M44 -5L89 -10L45 2');
    if (index === 44) for (let j = 0; j < 9; j++) oval(pale, cos(j * 2) * 46, sin(j * 2) * 25, 4);
    if (index === 45) {
      line(pale, 2, 15, -20, 28, -37, 44, -33);
      oval('#faff79', 45, -32, 6);
    }
  }
  if (shine) {
    for (let j = 0; j < 7; j++) {
      const light = shine === 6 ? '#80ffff' : shine === 5 ? 'hsl(' + j * 51 + ' 100% 63%)' : glow;
      move(-68 + 21 * j, (j % 2 ? -1 : 1) * (24 + 6 * sin(j * 9)), 0.8 + 0.25 * sin(time * 5 + j * 2));
      shape(light, 'M0 -13 Q2 -2 11 0 Q2 2 0 13 Q-2 2 -11 0 Q-2 -2 0 -13');
      shape(shine === 6 ? '#2e094c' : '#fff', 'M0 -8 L2 -2 7 0 2 2 0 8 -2 2 -7 0 -2 -2Z');
      ctx.restore();
    }
  }
  ctx.restore();
}
const icons = new Map();
export function icon(id, shine = 0) {
  const key = id + ':' + shine;
  if (!icons.has(key)) {
    const c = document.createElement('canvas');
    c.width = 380;
    c.height = 220;
    ctx = c.getContext('2d');
    creature(species[id].i, 209, 110, 2.05, 0, shine);
    icons.set(key, c.toDataURL());
  }
  return icons.get(key);
}
const palettes = [
  ['#6bbad2', '#fff1bb', '#74daca', '#148e9e', '#10527a', '#327b71'],
  ['#85c9ad', '#fff4ca', '#7cc8bb', '#348f88', '#1c5867', '#346659'],
  ['#669999', '#ffdd9e', '#88b493', '#267769', '#144654', '#294c4a'],
  ['#4faeef', '#fff4ce', '#8bf3e8', '#129fd4', '#1752a1', '#216998'],
  ['#34285d', '#ea94a1', '#928cce', '#474e9b', '#192e63', '#292856'],
  ['#161443', '#6a61bb', '#4468ac', '#244884', '#0c2047', '#292753'],
];
function scenery(w, h, z, t, light) {
  const [sky, sun, top, water, low, land] = palettes[z],
    horizon = h * 0.235;
  rect(grad(0, horizon, sky, sun), 0, 0, w, horizon);
  const x = w * 0.72;
  oval('#fffada44', x, h * 0.129, h * 0.114);
  oval('#fff9d7', x, h * 0.129, h * 0.076);
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 211 + t * 4) % (w + 150)) - 80,
      y = h * (0.05 + (i % 3) * 0.04);
    oval('#fffdee77', cx, y, 50, 5);
    oval('#fffdee88', cx + 5, y - 4, 24, 9);
  }
  for (let j = 0; j < 2; j++) {
    ctx.globalAlpha = 0.32 + j * 0.38;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let i = 0; i <= w + 3; i += 3)
      ctx.lineTo(
        i,
        horizon -
          h * (0.034 + 0.018 * sin(i * 0.018 + j * 2) + 0.018 * cos(i * 0.042 + j) + 0.052 * (1 - i / w)),
      );
    ctx.lineTo(w, horizon);
    ctx.fillStyle = land;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  rect(grad(horizon, h, top, water, low), 0, horizon, w, h - horizon);
  for (let i = 0; i < 160; i++) {
    const mx = ((i * 173.5 + t * (z === 1 ? 40 : 7)) % (w + 80)) - 40,
      my = horizon + ((i * 91.35) % (h - horizon));
    oval(i % 3 ? '#ffffff26' : '#0738521c', mx, my + sin(i + t) * 3, 4 + (i % 25), 1 + (i % 2));
  }
  for (let i = 0; i < 24; i++)
    oval('#fffbd855', x + sin(i * 5 + t) * 32, horizon + i * 3, 4 + 12 * (1 + sin(i + t)), 1.3);
  for (const edge of [0, w]) {
    move(edge, horizon);
    if (edge) ctx.scale(-1, 1);
    for (let i = 0; i < 8; i++) {
      const u = i * 18,
        v = sin(i) * 7;
      if (z === 2) for (let k = -1; k <= 1; k++) line('#603f33', 6, u, -32, u + k * 18, 20 + v);
      oval(land, u, v - 14, 26, 25);
      oval(z >= 4 ? '#65538a' : '#4a9a72', u, v - 29, 22, 16);
      oval(z >= 4 ? '#7e6aa0' : '#92c762', u + 3, v - 39, 17, 8);
      if (z === 1 || z === 2) {
        line(land, 6, u, 5, u - 7, -110);
        for (let j = 0; j < 4; j++) oval('#3c7952', u - 6, -50 - j * 13, 18, 4, 0.3 * sin(i + j + t));
      }
      oval(z === 1 ? '#99a799' : land, u, 6 + v, 22, 7);
    }
    ctx.restore();
  }
  move(w * 0.84, horizon + 1, 0.9);
  shape('#fef3d8', 'M-11 0L-6 -64H6L11 0Z');
  shape('#e9734c', 'M-9 -22L-8 -36H8L9 -22Z M-12 -67L0 -79L12 -67Z');
  rect('#27415a', -8, -66, 16, 13);
  rect('#ffdf71', -5, -65, 10, 8);
  if (light || z >= 4) {
    move(0, -60, 1, 0.2 * sin(t));
    shape('#ffec9644', 'M0 -2L-166 -21L-166 22L0 3');
    ctx.restore();
  }
  for (let j = 0; j < 4; j++) rect(j < light ? '#fff792' : '#523b42', -2, -10 - j * 10, 4, 6);
  oval(land, 0, 0, 37, 6);
  ctx.restore();
  if (z === 3) {
    move(w * 0.34, horizon + 14 + sin(t) * 2);
    oval('#a2603f', 0, 0, 32, 11);
    oval('#f4be63', 0, -4, 32, 7);
    oval('#73413d', 0, -5, 28, 5);
    line('#875037', 3, -24, -14, 22, 9);
    ctx.restore();
  }
  for (let i = 0; i < 20; i++) {
    const u = (i % 2 ? w : 0) + (i % 2 ? -1 : 1) * (15 + (i % 5) * 17),
      v = h * (0.35 + ((i * 11) % 17) / 28) + sin(t + i) * 3;
    if (z === 0) {
      oval('#085b6877', u, v + 3, 23, 11);
      oval('#50b574', u, v, 23, 10);
      oval('#8dce72', u, v - 2, 19, 7);
      if (i % 3 === 0) {
        for (let k = -2; k <= 2; k++) oval(k % 2 ? '#ff95ad' : '#ffe0df', u + k * 4, v - 9, 5, 11, k * 0.43);
        oval('#ffc945', u, v - 3, 6, 3);
      }
    }
    if (z === 3 || z === 5) {
      const col = z === 3 ? ['#ff8265', '#ffcf73', '#ff97ae'][i % 3] : '#68dfff';
      ctx.globalAlpha = 0.68;
      for (let j = -1; j <= 1; j++)
        line(col, 5, u, v, u + j * 11, v - 19, u + j * 11 + sin(i + t) * 3, v - 32);
      ctx.globalAlpha = 1;
    }
    if (z === 5) rect('#25285d77', u, v, 16, 47, 4);
    if (z === 1) oval('#747f76', u, v, 16, 9);
    if (z === 2 || z === 5) oval('#fff99d', u + sin(i + t) * 20, v + sin(i + t) * 20, 2 + sin(t + i));
  }
  if (z === 4)
    for (let i = 0; i < 90; i++) {
      const u = (i * 231 - t * 88 + w * 10000) % w,
        v = (t * 235 + i * 43) % h;
      line('#d0e1ff55', 1, u, v, u - 5, v + 10);
    }
}

// Rasterize the static pier once per canvas and resolution. Browsers with
// accelerated Canvas 2D can composite it without a pixel readback.
const piers = new WeakMap();
function dock(w, h) {
  const main = ctx, canvas = main.canvas, ratio = main.getTransform().a;
  let layer = piers.get(canvas);
  const y = Math.floor((h * 0.81 - 36) * ratio);
  if (!layer || layer.width !== canvas.width || layer.height !== canvas.height - y) {
    if (typeof document === 'undefined') {
      layer = new OffscreenCanvas(canvas.width, canvas.height - y);
    } else {
      layer = document.createElement('canvas');
      layer.width = canvas.width;
      layer.height = canvas.height - y;
    }
    ctx = layer.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, -y);
    ctx.lineCap = ctx.lineJoin = 'round';
    drawPier(w, h);
    ctx = main;
    piers.set(canvas, layer);
  }
  main.drawImage(layer, 0, y / ratio, layer.width / ratio, layer.height / ratio);
}
function drawPier(w, h) {
  const top = h * 0.81;
  rect('#7a4534', 0, top, w, h * 0.2);
  for (let i = -1; i < w / 60 + 1; i++) {
    const x = i * 60;
    rect(i % 2 ? '#dd9359' : '#f0ac69', x, top, 57, h * 0.21, 4);
    rect('#ffd398', x, top, 57, 6, 3);
    oval('#694439', x + 9, top + 11, 2);
    oval('#694439', x + 48, top + 11, 2);
    line('#a2593755', 2, x + 14, top + 20, x + 16, top + 38, x + 14, h);
    oval('#ac5a3644', x + 27, top + 43, 5, 13);
  }
  for (const x of [23, w - 23]) {
    rect('#864e3c', x - 15, top - 24, 30, 53, 5);
    oval('#ffc581', x, top - 24, 15, 7);
    ring(x, top - 24, 9, '#ad6841');
    for (let i = 0; i < 3; i++) rect('#f7dc98', x - 17, top - 10 + i * 6, 34, 5, 3);
  }
}
function angler(m, x, y, scale, target, t, now, own, reduced) {
  const { phase, skin } = m,
    col = skins[skin].color,
    active = phase !== 'IDLE';
  const arc = phase === 'CASTING' ? Math.max(0, Math.min(1, 1 - (m.water - now) / 600)) : 1;
  const pulling = phase === 'REELING';
  const force = pulling ? (m.held ? 0.75 : 0.25) + (m.dash ? 0.35 : 0) : 0;
  const sway = sin(t * 2) * 1.2;
  const side = x > (ctx.canvas.width / ctx.getTransform().a) * 0.7 ? -1 : 1;
  const hand = [x + side * 25 * scale, y - (37 + 15 * force + 18 * (1 - arc)) * scale];
  const angle = -0.75 - force * 0.57 - (1 - arc) * 1.5;
  const tipX = hand[0] + scale * (side * 78 * cos(angle) + (pulling ? m.direction * 7 : 0));
  const tipY = hand[1] + scale * (78 * sin(angle) + force * 15);
  const fx = tipX + (target[0] - tipX) * arc,
    fy = tipY + (target[1] - tipY) * arc - 240 * arc * (1 - arc);
  const bite = phase === 'BITE',
    floatY = fy + (bite ? 12 : m.bob ? 5 : 0) + sin(t * 3) * 2;
  if (active) {
    if (pulling && !reduced) {
      move(fx + m.direction * 20, floatY + 8, m.direction === 1 ? 0.58 : -0.58);
      oval('#0b385e77', 0, 0, 40, 13);
      shape('#0b385e77', 'M-20 0L-54 -14L-53 12Z');
      ctx.restore();
    }
    if (arc === 1) {
      for (let i = 0; i < 2; i++) {
        const f = (i * 0.5 + t * (bite || m.dash ? 1.4 : 0.55)) % 1;
        ring(fx, fy, 8 + f * (bite ? 46 : 22), 'rgba(255,255,241,' + (1 - f) + ')', 2.5);
      }
      if (!reduced && (now - m.water < 420 || m.dash || bite))
        for (let i = 0; i < 10; i++)
          oval(
            '#e6fffb',
            fx + sin(i * 8) * (15 + 8 * sin(i + t * 4)),
            fy - 10 - 18 * sin(t * 5 + i),
            2,
            4,
            i,
          );
    }
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + fx) / 2, (tipY + fy) / 2 + (pulling ? 3 : 20), fx, floatY);
    ctx.strokeStyle = skin >= 9 ? col : '#fffde0';
    ctx.lineWidth = 1.9;
    ctx.stroke();
    if (!bite) {
      line('#24384c', 2, fx, floatY - 16, fx, floatY + 5);
      oval('#fffceb', fx, floatY, 7, 9);
      oval(skin ? col : '#ed573b', fx, floatY - 4, 7, 5);
      if ([2, 4].includes(skin)) oval('#80bf54', fx + 3, floatY - 12, 6, 3, -0.4);
      if (skin === 3)
        line('#f4bb53', 2, fx - 6, floatY, fx, floatY + 7, fx + 6, floatY, fx, floatY + 4, fx, floatY - 8);
      if (skin === 6) rect('#ffcb54', fx - 5, floatY - 11, 10, 3);
      if (skin === 11) ring(fx, floatY - 4, 12, '#e6c5ff');
      if (skin === 9 || skin === 12) ring(fx, floatY, 18 + sin(t * 4) * 5, col);
      if (skin === 10 && pulling) oval('#ffe674', fx, floatY - 10, 4, 9, sin(t * 10));
    }
  } else if (own) {
    ring(target[0], target[1], 19 + sin(t) * 3, '#fffbe2', 3);
    oval('#ffe163', target[0], target[1], 5);
  }
  move(x, y, scale);
  ctx.scale(side, 1);
  oval('#43292955', 0, 3, 34, 10);
  rect('#183c53', -18, -10, 37, 15, 6);
  rect(own ? '#f48a39' : '#436f95', -19, -44, 38, 39, 12);
  rect(own ? '#ffbb48' : '#95c4cd', -12, -36, 24, 25, 7);
  rect('#5f3a2b', -19, -62 + sway, 38, 26, 10);
  oval('#ffc880', 19, -49 + sway, 6, 7);
  oval('#b96132', 0, -61 + sway, 34, 13);
  oval('#ffda78', 0, -65 + sway, 34, 13);
  oval('#e69a4d', 0, -70 + sway, 21, 14);
  oval(own ? '#ee5837' : '#4584ac', 0, -71 + sway, 21, 12);
  oval('#ffce68', 0, -76 + sway, 20, 12);
  line('#183c53', 3, -14, -37, -10, -17, 10, -17, 14, -37);
  ctx.restore();
  line(own ? '#ffad43' : '#4c7fa6', 12 * scale, x + side * 13 * scale, y - 32 * scale, hand[0], hand[1]);
  ctx.beginPath();
  ctx.moveTo(...hand);
  ctx.quadraticCurveTo(
    (hand[0] + tipX) / 2 - side * 10 * scale,
    (hand[1] + tipY) / 2 - (10 + 24 * force) * scale,
    tipX,
    tipY,
  );
  ctx.lineWidth = 5 * scale;
  ctx.strokeStyle = '#523c34';
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.2 * scale;
  ctx.setLineDash(skin % 2 ? [6, 2] : [15, 2]);
  ctx.stroke();
  ctx.setLineDash([]);
  oval('#27384b', hand[0] - 2, hand[1] + 4, 8 * scale);
  oval('#ffe2b2', ...hand, 6 * scale);
  if (skin === 8 && phase === 'CASTING' && !reduced)
    line('#fffab9', 3, tipX, tipY, tipX - 12, tipY + 10, tipX, tipY + 12, tipX - 12, tipY + 24);
  if (skin === 12)
    for (const d of [-1, 1]) line(col, 3, tipX, tipY + 5, tipX + d * 6, tipY + 1, tipX + d * 6, tipY - 8);
  if (skin === 7 || skin === 10)
    for (let j = -1; j <= 1; j++)
      oval(j === 0 ? '#fff4be' : col, hand[0] - 10, hand[1] + 11 + j * 4, 14, 4, -0.4 + j * 0.35);
  if (skin > 4 && !reduced)
    for (let i = 0; i < 4; i++) oval(col, tipX + sin(i + t) * 8, tipY - 5 - 8 * cos(i + t), 2);
  if (m.name) {
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    const name = (m.away ? '◌ ' : '') + m.name.slice(0, 13);
    const width = Math.min(ctx.measureText(name).width + 20, 114, scale * 103);
    rect(m.frame ? '#ac671c' : own ? '#115e5c' : '#143851', x - width / 2, y + 9, width, 24, 11);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, x, y + 26, width - 10);
  }
}
const sizes = new WeakMap();
const observed = new Set();
function cacheSize(canvas, width, height) {
  sizes.set(canvas, { w: Math.max(360, (500 * width) / Math.max(1, height)), h: 500 });
}
const resize = typeof document !== 'undefined' ? new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) cacheSize(target, contentRect.width, contentRect.height);
}) : null;
export function releaseCanvases() {
  resize.disconnect();
  observed.clear();
}
export function dimensions(canvas) {
  if (!observed.has(canvas)) {
    for (const old of observed)
      if (!old.isConnected) {
        resize.unobserve(old);
        observed.delete(old);
      }
    cacheSize(canvas, canvas.clientWidth, canvas.clientHeight);
    observed.add(canvas);
    resize.observe(canvas);
  }
  return sizes.get(canvas);
}
function lane(w, people, me, k) {
  const ordered = people.filter((x) => x.key !== me);
  ordered.splice(
    Math.floor(people.length / 2),
    0,
    people.find((x) => x.key === me),
  );
  const i = ordered.findIndex((x) => x.key === k),
    size = w / (people.length % 2 ? people.length : people.length + 1);
  return { x: w / 2 + size * (i - Math.floor(people.length / 2)), size };
}
export function pointAt(canvas, room, e) {
  const { w } = dimensions(canvas),
    box = canvas.getBoundingClientRect(),
    { x, size } = lane(w, room.people, room.me, room.me);
  const u = (((e.clientX - box.left) / box.width) * w - x) / size + 0.5,
    v = ((e.clientY - box.top) / box.height - 0.3) / 0.29;
  if (u >= 0.07 && u <= 0.93 && v >= 0 && v <= 1) return [(u - 0.07) / 0.86, v];
}
export function paint(canvas, room, point, now, settings, preview = false, peers) {
  const reeling = room?.people.some((m) => m.key === room.me && m.reelSnapshot);
  const ratio = Math.min(reeling ? 1.25 : 2, devicePixelRatio);
  paintScene(canvas, dimensions(canvas), ratio, room, point, now, settings, preview, peers);
}
export function paintScene(canvas, { w, h }, ratio, room, point, now, settings, preview = false, peers) {
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const t = settings.reduced ? 0 : now / 1000;
  const task = room?.task;
  scenery(
    w,
    h,
    room?.zone || 0,
    t,
    task?.done ? 4 : task && now < task.end ? Math.min(3, Math.floor((4 * task.progress) / task.goal)) : 0,
  );
  if (!room) {
    dock(w, h);
    angler(
      { phase: 'WAITING', skin: 0, water: 0 },
      w * 0.81,
      421,
      w < 700 ? 1.37 : 1.75,
      [w * 0.52, 315],
      t,
      now,
      false,
      false,
    );
    for (let i = 0; i < 3; i++) ring(w * 0.57, 298, 52 + i * 23, '#cfffe4aa', 4);
    for (let i = 0; i < 14; i++) oval('#defcf3', w * 0.57 + sin(i) * 115, 256 + cos(i * 7) * 48, 4, 8, i);
    creature(6, w * 0.57, 234 + sin(t * 2) * 6, 1.62, -0.54);
    return;
  }
  if (room.event)
    for (let i = 0; i < 8; i++) {
      const u = (t * 40 + i * 33) % w,
        v = h * 0.42 + sin(i * 3 + t) * 24;
      oval('#123a7350', u, v, 19, 6);
      line('#123a7350', 4, u - 12, v, u - 26, v + 4 * sin(i + 6 * t));
    }
  dock(w, h);
  for (const player of room.people) {
    const m = peers ? peers.display(player, now) : player;
    const { x, size } = lane(w, room.people, room.me, m.key);
    const own = m.key === room.me;
    if (own && m.phase === 'IDLE' && !preview) {
      ctx.strokeStyle = '#ffffff8c';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 7]);
      ctx.strokeRect(x - size * 0.43, h * 0.3, size * 0.86, h * 0.29);
      ctx.setLineDash([]);
    }
    const [u, v] = m.phase === 'IDLE' ? point : m.point;
    const target = [x + (u - 0.5) * 0.86 * size, h * (0.3 + v * 0.29)];
    angler(
      m,
      x,
      h * 0.86,
      Math.min(1.32, size / 110),
      target,
      t,
      now,
      own,
      settings.reduced || (!own && !settings.others),
    );
    if (!own && m.phase === 'REELING') {
      rect('#063b50', x - 32, h * 0.67, 64, 19, 9);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText('Đang kéo', x, h * 0.67 + 13);
    }
    if (m.result?.perfect && now - m.result.at < 1400)
      ring(x, 288, settings.reduced ? 45 : 22 + (now - m.result.at) / 25, '#ffda52', 4);
    if (m.result?.id && now - m.result.at < 2400) {
      const f = Math.min(1, (now - m.result.at) / 900);
      creature(
        species[m.result.id].i,
        x,
        286 - (!settings.reduced ? sin(f * pi) * 55 : 0),
        Math.min(0.78, size / 162),
        -0.4,
        m.result.shine,
        settings.reduced ? 0 : t,
      );
    }
    if (settings.signals && m.signal && now - m.signal.at < 2300) {
      ctx.font = '28px sans-serif';
      ctx.fillText(signals[m.signal.value], x, 290);
    }
  }
}
