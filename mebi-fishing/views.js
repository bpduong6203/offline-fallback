// Bake a small set of bank angles on demand. A curved cross section exposes
// the far flank as we look down on the back. Both sides use the same markings.
const cache = new Map();
const steps = 8;
const backs = new Map();
function surface() {
  const sheet = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(200, 150) : document.createElement('canvas');
  sheet.width = 200;
  sheet.height = 150;
  return sheet;
}

export function bankView(atlas, sx, sy, model, bank) {
  const level = Math.round(bank * steps);
  const key = sx + sy * 2000 + level;
  if (cache.has(key)) return cache.get(key);
  const sheet = surface();
  const g = sheet.getContext('2d');
  const roll = level / steps;
  const fold = Math.max(0, (roll - 0.25) / 0.75);
  const scale = 1 - 0.47 * roll;
  g.globalAlpha = 1 - fold;
  g.drawImage(atlas, sx, sy, 200, 150, 0, 75 * (1 - scale), 200, 150 * scale);
  if (fold) {
    if (!backs.has(model)) {
      if (backs.size >= 24) backs.delete(backs.keys().next().value);
      backs.set(model, dorsal(atlas, sx, sy, model));
    }
    g.globalAlpha = fold;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(backs.get(model), 0, 0);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-atop';
  const light = g.createLinearGradient(0, 0, 0, 150);
  light.addColorStop(0, '#05234155');
  light.addColorStop(0.34, '#e0fffa22');
  light.addColorStop(0.48, '#fff9be40');
  light.addColorStop(0.55, '#d6fff508');
  light.addColorStop(0.89, '#00234170');
  light.addColorStop(1, '#a2ffff38');
  g.fillStyle = light;
  g.fillRect(0, 0, 200, 150);
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(key, sheet);
  return sheet;
}

function dorsal(atlas, sx, sy, model) {
  const sheet = surface();
  const g = sheet.getContext('2d', { willReadFrequently: true });
  const breadth = model.fin === 'ray' ? 1.12 : Math.min(0.93, 0.61 + model.depth * 0.14);
  // Follow the continuous core through each column, independently of long
  // fins and whiskers. Fold the two flanks around this spine at high bank.
  g.drawImage(atlas, sx, sy, 200, 150, 0, 0, 200, 150);
  const src = g.getImageData(0, 0, 200, 150).data;
  const out = g.createImageData(200, 150);
  let spine = 75;
  for (let x = 0; x < 200; x++) {
    const opaque = y => src[4 * (200 * y + x) + 3] > 80;
    let first, last, best = -Infinity;
    for (let y = 0; y < 150; y++) {
      if (!opaque(y)) continue;
      const start = y;
      while (y < 149 && opaque(y + 1)) y++;
      const score = (y - start) * 0.44 - Math.abs((start + y) / 2 - spine);
      if (score > best) {
        best = score;
        first = start;
        last = y;
      }
    }
    if (first == null) continue;
    const mid = (first + last) / 2;
    spine += Math.max(-2, Math.min(2, mid - spine));
    const u = x / 200;
    const half = (last - first) / 2;
    const trunk = 29 * Math.sqrt(Math.max(0, 1 - ((u - 0.32) / 0.37) ** 2));
    const tail = 32 * Math.sin(Math.PI * Math.max(0, u - 0.63) / 0.37);
    const fin = Math.exp(-(((u - 0.36) / 0.07) ** 2)) * 13;
    const radius = (Math.max(6, trunk, tail) + fin) * breadth * Math.min(1, x / 16, (200 - x) / 18);
    if (!radius) continue;
    for (let y = Math.ceil(75 - radius); y <= 75 + radius; y++) {
      const v = (y - 75) / radius;
      const source = Math.round(mid + half * (-0.59 + 1.52 * Math.abs(v)));
      const a = 4 * (source * 200 + x), b = 4 * (y * 200 + x);
      const light = 1.12 - 0.45 * v * v;
      out.data[b] = src[a] * light;
      out.data[b + 1] = src[a + 1] * light;
      out.data[b + 2] = src[a + 2] * light;
      out.data[b + 3] = 255 * Math.min(1, radius * (1 - Math.abs(v)));
    }
  }
  g.putImageData(out, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  for (const sign of [-1, 1]) {
    const y = 75 + sign * 9;
    for (const [r, color] of [[4, '#ffe6a4'], [3, '#112539'], [1, '#fff']]) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(r === 1 ? 28 : 29, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  return sheet;
}
