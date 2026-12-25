import { COURT_SCALE } from './physics.js';
import { beachArt } from './beach-art.js';
import { createInstances } from './instances.js';

export function createBeach(canvas, map) {
  const { atlas, sprites } = beachArt(map);
  const batch = createInstances(canvas, atlas);
  const props = map.props.map(prop => [...prop]);
  for (const { x, z, dx, dz, count } of map.audience) {
    for (let i = 0; i < count; i++) {
      props.push(['fan' + ((i * 2 + props.length) % 8), x + i * dx, z + i * dz, 1.24]);
    }
  }
  for (const prop of props) {
    prop[1] *= COURT_SCALE;
    prop[2] *= COURT_SCALE;
    if (!prop[0].startsWith('fan')) prop[3] *= 1.16;
  }
  props.sort((a, b) => b[2] - a[2]);
  let cheerStart = -10;
  let lastPoint = -1;

  return function render(ctx, state, project, width, height, sign, eyeZ, time, scale) {
    batch.begin(width, height, Math.min(scale, 1.25));
    const beach = Math.max(height * 0.28, project(0, 0, sign * map.shore * COURT_SCALE).y);
    const horizon = height * 0.2;
    const sunSize = horizon * 0.94;
    batch.draw(sprites.sky, 0, 0, width, horizon + 1);
    batch.draw(sprites.sun, width * map.sun - sunSize / 2, horizon * 0.26, sunSize, sunSize);
    for (let i = 0; i < 7; i++) {
      const w = width * (0.11 + (i % 3) * 0.042);
      const x = (i * width * 0.217 + time * (3 + i % 3)) % (width + w) - w;
      batch.draw(sprites.cloud, x, horizon * (0.08 + (i * 13 % 8) * 0.08), w, w * 0.048);
    }
    batch.draw(sprites.sea, 0, horizon, width, beach - horizon + 1);
    batch.draw(sprites.sand, 0, beach, width, height - beach);
    for (let i = 0; i < 5; i++) {
      const w = width * 0.29;
      const y = beach + Math.sin(time * 1.6 + i) * 2;
      batch.draw(sprites.wave, (i - 0.7) * w, y - 10, w + 1, 19);
    }
    for (let i = 0; i < 13; i++) {
      const x = (i * 0.274 % 1) * width + 14 * Math.sin(time + i);
      const y = horizon + (beach - horizon) * (0.1 + (i * 0.14 % 0.76));
      batch.draw(sprites.wave, x, y + Math.sin(time * 2 + i) * 2, width * 0.09, 6);
    }

    if (state.phase === 'point' || state.phase === 'over') {
      if (lastPoint !== state.change) cheerStart = time;
      lastPoint = state.change;
    } else lastPoint = -1;

    let board;
    for (const [name, x, z, size, mirror] of props) {
      if (z - eyeZ < 4) continue;
      const foot = project(sign * x, 0, sign * z);
      foot.y = Math.max(foot.y, beach);
      const sprite = sprites[name];
      const h = size * foot.scale;
      const w = h * sprite[2] / sprite[3];
      if (foot.x + w / 2 < 0 || foot.x - w / 2 > width || foot.y - h > height) continue;
      const fan = name.startsWith('fan');
      const elapsed = time - cheerStart - (x + z) % 0.2;
      const jump = fan && elapsed > 0 && elapsed < 1.2 ? Math.abs(Math.sin(elapsed * Math.PI * 2.5)) * h * 0.37 : 0;
      const sway = name === 'palm' ? Math.sin(time * 1.35 + x) * h * 0.038 : 0;
      const top = foot.y - h + (fan ? h * 0.07 : 0);
      batch.draw(sprites.shadow, foot.x - w * 0.4, foot.y - h * 0.04, w * 0.74, h * 0.095);
      if (fan) batch.draw(sprites.seat, foot.x - w / 2, top + h * 220 / 300, w, h * 80 / 300);
      batch.draw(sprite, foot.x - w / 2, top - jump, w, h, sway, mirror);
      if (name === 'board') board = { x: foot.x, y: top, w, h };
    }
    batch.end();
    if (board) {
      ctx.fillStyle = '#fff9d9';
      ctx.font = '900 ' + board.h * 0.31 + 'px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const team of [0, 1]) {
        ctx.fillText(state.score[team], board.x + (team ? 1 : -1) * board.w * 0.23, board.y + board.h * 0.37, board.w * 0.34);
      }
    }
  };
}
