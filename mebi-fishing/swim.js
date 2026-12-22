import { fishModels } from './fish-models.js';

// Joint angles travel down the spine. Each segment keeps its length in 3D,
// with lateral displacement projected onto the water as the camera looks down.
const ordinary = { rate: 7, bend: 0.55, lag: 4.4, shoulder: 0.32 };
const flowing = { rate: 5.3, bend: 0.73, lag: 5.5, shoulder: 0.23 };
const ribbon = { rate: 5, bend: 0.87, lag: 7.2, shoulder: 0.17 };
const compact = { rate: 9.2, bend: 0.42, lag: 3.8, shoulder: 0.46 };
const hovering = { rate: 4.5, bend: 0.23, lag: 3.6, shoulder: 0.42 };
const byProfile = {
  eel: ribbon, ribbon, loach: ribbon, dragon: flowing, koi: flowing,
  fan: flowing, lionfish: flowing, gourami: flowing, butterfly: flowing,
  disc: compact, puffer: compact, goby: compact, minnow: compact,
  ray: hovering, sawfish: hovering, seahorse: hovering,
};

export function swimBody(ctx, sheet, sx, sy, width, model, time, energy, turn) {
  const rig = byProfile[model.profile] ?? ordinary;
  const beat = time * rig.rate + 0.55 * Math.sin(time * 1.9);
  const strength = energy * (0.85 + 0.15 * Math.sin(time * 2.3));
  const count = width > 135 ? 25 : 16;
  const step = width / count;
  const sourceStep = 200 / count;
  const height = width * 0.75;
  const tilt = 0.58;
  let x = -width / 2;
  let lateral = 0;
  let y = 0;

  // Keep the skull rigid. The caudal joints swing further, with a delay
  // that lets the tail finish the preceding stroke while the hips reverse.
  const skull = Math.floor(count * rig.shoulder);
  ctx.drawImage(sheet, sx, sy, sourceStep * skull, 150, x, -height / 2, step * skull, height);
  x += step * skull;
  for (let i = skull; i < count; i++) {
    const u = (i + 1 - skull) / (count - skull);
    const wave = Math.sin(beat - rig.lag * u);
    const yaw = strength * u * (rig.bend * wave + 0.34 * turn);
    const dx = step * Math.cos(yaw);
    lateral += step * Math.sin(yaw);
    const nextY = tilt * lateral;
    const depth = 1 + lateral * 0.45 / width;
    const roll = 1 - 0.1 * Math.sin(yaw) ** 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(dx / step, (nextY - y) / step, 0, depth * roll, 0, 0);
    // A subpixel overlap covers antialiased seams between adjacent joints.
    const overlap = Math.min(0.7, step * 0.15);
    ctx.drawImage(sheet, sx + i * sourceStep - overlap * 200 / width, sy,
      sourceStep + overlap * 200 / width, 150, -overlap, -height / 2, step + overlap, height);
    ctx.restore();
    x += dx;
    y = nextY;
  }
}

// Each canvas owns its school. These positions are decorative and local.
const schools = new WeakMap();
const randomBetween = (min, max) => min + Math.random() * (max - min);

export function wander(canvas, w, h, time, ids, tank, reduced) {
  const key = ids.join(',');
  const margin = tank ? 68 : Math.min(w * 0.15, 62);
  const top = tank ? 60 : h * 0.29;
  const bottom = tank ? h - 60 : h * 0.68;
  let school = schools.get(canvas);
  if (!school || school.key !== key || school.w !== w || school.h !== h) {
    const members = ids.map((id, i) => {
      const rig = byProfile[fishModels[id].profile] ?? ordinary;
      return {
        x: margin + (w - margin * 2) * (i + randomBetween(0.2, 0.8)) / ids.length,
        y: randomBetween(top, bottom),
        angle: randomBetween(-Math.PI, Math.PI),
        pace: randomBetween(32, 54) * Math.sqrt(rig.rate / 7),
        speed: 0,
        clock: randomBetween(0, 20),
        next: -1,
      };
    });
    school = { key, w, h, members, time };
    schools.set(canvas, school);
  }
  const dt = Math.max(0, Math.min(0.1, time - school.time));
  school.time = time;
  if (reduced || !dt) return school.members;

  for (const fish of school.members) {
    if (time >= fish.next || Math.hypot(fish.tx - fish.x, fish.ty - fish.y) < 22) {
      fish.tx = randomBetween(margin, w - margin);
      fish.ty = randomBetween(top, bottom);
      const roll = Math.random();
      fish.cruise = roll < 0.16 ? 0.16 : roll > 0.84 ? 1.7 : randomBetween(0.65, 1.1);
      fish.next = time + (roll < 0.16 ? randomBetween(0.5, 1.4) : randomBetween(2, 6));
    }
    let dx = fish.tx - fish.x, dy = fish.ty - fish.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    dx /= distance;
    dy /= distance;
    for (const other of school.members) {
      if (other === fish) continue;
      const gap = Math.hypot(fish.x - other.x, fish.y - other.y);
      const repel = Math.max(0, 1 - gap / (tank ? 108 : 76)) * 2 / Math.max(1, gap);
      dx += (fish.x - other.x) * repel;
      dy += (fish.y - other.y) * repel;
    }
    const delta = Math.atan2(dy, dx) - fish.angle;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    fish.angle += Math.max(-2.6, Math.min(2.6, turn * 3)) * dt;
    const wanted = fish.pace * fish.cruise * (0.28 + 0.72 * Math.max(0, Math.cos(turn)));
    fish.speed += (wanted - fish.speed) * (1 - Math.exp(-3 * dt));
    fish.clock += dt * (0.55 + 0.55 * fish.speed / fish.pace);
    fish.x = Math.max(margin, Math.min(w - margin, fish.x + Math.cos(fish.angle) * fish.speed * dt));
    fish.y = Math.max(top, Math.min(bottom, fish.y + Math.sin(fish.angle) * fish.speed * dt));
  }
  return school.members;
}
