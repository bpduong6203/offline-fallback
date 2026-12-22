import { fish, skins, species, signals } from './catalog.js';
import { fishModels } from './fish-models.js';
import { getAtlas, portrait, pondFish, pondFishId, swimPond } from './pond-art.js';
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
function creature(index, x, y, scale, angle = 0, shine = 0, time = 0) {
  pondFish(ctx, x, y, angle, scale * 1.29, fish[index].id, time, time ? 1 : 0, shine, false);
}
const icons = new Map();
export function icon(id, shine = 0) {
  const key = id + ':' + shine;
  if (!icons.has(key)) {
    const c = document.createElement('canvas');
    c.width = getAtlas() ? 200 : 380;
    c.height = getAtlas() ? 150 : 220;
    ctx = c.getContext('2d');
    if (getAtlas()) {
      ctx.translate(100, 75);
      portrait(ctx, id, shine, 200);
      icons.set(key, c.toDataURL());
      return icons.get(key);
    }
    const model = fishModels[id];
    const back = { whip: 70, coil: 58, fan: 63, ribbon: 61, crescent: 55 }[model.tail] ?? 51;
    const front = model.feature === 'bill' ? 46 : 42;
    const height = model.fin === 'ray' ? 64 : model.tail === 'coil' ? 72 : 51;
    const scale = Math.min(350 / ((front + back) * model.length), 198 / (height * model.depth));
    const center = 190 + (back - front) * model.length * scale / 2;
    pondFish(ctx, center, 110, 0, scale, id, 0, 0, shine, false);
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
function angler(m, x, y, scale, target, t, now, own, reduced, pondSpecies) {
  const { phase, skin } = m,
    col = skins[skin].color,
    active = phase !== 'IDLE';
  const arc = phase === 'CASTING' ? Math.max(0, Math.min(1, 1 - (m.water - now) / 600)) : 1;
  const pulling = phase === 'REELING';
  const force = pulling ? (m.held ? 0.75 : 0.25) + (m.dash ? 0.35 : 0) : 0;
  const sway = sin(t * 2) * 1.2;
  const sceneWidth = ctx.canvas.width / ctx.getTransform().a;
  const side = x > sceneWidth * 0.7 ? -1 : 1;
  const hand = [x + side * 25 * scale, y - (37 + 15 * force + 18 * (1 - arc)) * scale];
  const angle = -0.75 - force * 0.57 - (1 - arc) * 1.5;
  const tipX = hand[0] + scale * (side * 78 * cos(angle) + (pulling ? m.direction * 7 : 0));
  const tipY = hand[1] + scale * (78 * sin(angle) + force * 15);
  const bite = phase === 'BITE';
  const elapsed = reduced ? 0 : Math.max(0, (now - (m.water ?? now)) / 1000);
  const hooked = bite || pulling;
  const strain = reduced || !hooked ? 0 : bite || m.dash ? 1 : m.held ? 0.45 : 0.75;
  const fx = tipX + (target[0] - tipX) * arc + strain * (14 * sin(elapsed * 5) + 4 * sin(elapsed * 13));
  const fy = tipY + (target[1] - tipY) * arc - 240 * arc * (1 - arc) + strain * 6 * cos(elapsed * 7);
  const floatY = fy + (bite ? 8 : m.bob ? 5 : 0) + sin(t * 3) * 2;
  if (active) {
    if (pondSpecies && arc === 1) {
      // Keep the species hidden until landing. Anchor the mouth to the line,
      // then rotate the whole body around that point as the fish struggles.
      const approach = reduced || hooked ? 0 : Math.max(0, 1 - elapsed / 1.55);
      const gap = hooked ? 0 : m.bob ? 2 : 7 + 85 * approach ** 2 + 6 * sin(3 * elapsed);
      const facing = (target[0] > sceneWidth / 2 ? 0 : pi)
        + 0.24 * sin(elapsed * 2.4) + strain * 0.47 * sin(elapsed * 8);
      const fishScale = (own ? 1.14 : 0.86) * (1 - 0.35 * approach);
      const distance = 27 * fishModels[pondSpecies].length * fishScale + gap;
      const fishX = fx - cos(facing) * distance;
      const fishY = floatY - sin(facing) * distance;
      ctx.save();
      ctx.globalAlpha = (hooked ? 0.96 : 0.73) * (1 - approach);
      pondFish(ctx, fishX, fishY, facing, fishScale, pondSpecies,
        elapsed * (hooked ? 1.8 : 1), reduced ? 0 : 0.75 + strain, 0, true, true);
      ctx.restore();
      if (strain) {
        const wakeX = fishX - 28 * fishScale * cos(facing);
        const wakeY = fishY - 28 * fishScale * sin(facing);
        for (let i = 0; i < 3; i++) {
          const age = (elapsed * 1.7 + i / 3) % 1;
          ring(wakeX, wakeY, 5 + 25 * age, 'rgba(221,255,252,' + (1 - age) * strain + ')', 1.6);
        }
      }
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
  ctx = canvas.getContext('2d', { alpha: !!room && !preview });
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const t = settings.reduced ? 0 : now / 1000;
  const task = room?.task;
  const pond = !!room && !preview;
  if (pond) {
    ctx.clearRect(0, 0, canvas.width / ratio, canvas.height / ratio);
    const tint = ['#00394d14', '#164b3855', '#48362655', '#0f75bf44', '#40206377', '#061041aa'];
    rect(tint[room.zone], 0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = w * ((i * 0.618) % 1) + 8 * sin(t + i);
      const y = h * (0.25 + (i * 0.241) % 0.48);
      oval('#ecffff55', x, y, 4 + 3 * sin(t * 1.7 + i), 0.8);
    }
    swimPond(ctx, w, h, t, null, room.zone, settings.reduced);
    const light = task?.done ? 4 : task && now < task.end ? Math.min(3, Math.floor((4 * task.progress) / task.goal)) : 0;
    if (light) {
      const glow = ctx.createRadialGradient(w / 2, h * 0.77, 5, w / 2, h * 0.77, 80 + light * 29);
      glow.addColorStop(0, '#ffd58b9c');
      glow.addColorStop(1, '#ffd58b00');
      rect(glow, 0, 0, w, h);
    }
  } else scenery(w, h, room?.zone || 0, t, 0);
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
  for (const [seat, player] of room.people.entries()) {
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
      preview ? 'F07' : own || settings.others ? pondFishId(room.zone, seat + Math.floor((m.water || 0) / 1000)) : undefined,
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
      const index = species[m.result.id].i;
      const lift = settings.reduced ? 0 : sin(f * pi);
      if (pond) {
        pondFish(ctx, x, 286 - lift * 55, -0.4 - lift * 0.5, Math.min(2.2, size / 98),
          m.result.id, t * 2, lift * 1.5, m.result.shine, false);
      } else {
        creature(index, x, 286 - lift * 55, Math.min(0.78, size / 162), -0.4, m.result.shine, t);
      }
    }
    if (settings.signals && m.signal && now - m.signal.at < 2300) {
      ctx.font = '28px sans-serif';
      ctx.fillText(signals[m.signal.value], x, 290);
    }
  }
}
