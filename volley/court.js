import { drawAvatar } from './avatar.js';
import { COURT_SCALE, LENGTH, NET, RADIUS, WIDTH } from './physics.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function createCourt(canvas, scenery, map) {
  const landscape = map.createLandscape(scenery, map);
  const ctx = canvas.getContext('2d');
  let width = 1, height = 1, focal = 1, sign = 1;

  // Camera coordinates face the opposing baseline for either team.
  let eyeX = 0, eyeY = 11, eyeZ = -21 * COURT_SCALE;
  let down = 0.49, forward = Math.sqrt(1 - down ** 2);
  let following = false;
  const presets = [
    { rise: 11.5, distance: 11.5, pitch: 25, fov: 54 },
    { rise: 14.5, distance: 14, pitch: 30, fov: 54 }
  ];
  const views = presets.map(view => ({ ...view }));
  let mode = 0;
  const rad = Math.PI / 180;

  function updateCamera(player, ball, dt) {
    const blend = following ? 1 - Math.exp(-dt * 9) : 1;
    following = Boolean(player);
    if (!player) {
      eyeX = 0;
      eyeY = 11 * COURT_SCALE;
      eyeZ = -21 * COURT_SCALE;
      down = 0.49;
      forward = Math.sqrt(1 - down ** 2);
      focal = Math.min(width * 0.92, height * 1.16);
      return;
    }

    const view = views[mode];
    focal = Math.min(width * 0.97, height / (2 * Math.tan(view.fov * rad / 2)));
    const lift = clamp(ball.y - 3, 0, 9);
    const distance = view.distance + lift * 0.65;
    const rise = view.rise + lift * 0.56;
    eyeX += (player.x * sign * 0.92 - eyeX) * blend;
    eyeY += (rise - eyeY) * blend;
    // Base pitch applies at midcourt. Look farther down on approach to the net.
    const depth = Math.abs(player.z);
    const pitch = view.pitch * rad + 0.72 * (Math.atan2(rise - NET * 0.6, distance + depth)
      - Math.atan2(rise - NET * 0.6, distance + LENGTH / 2));
    down += (Math.sin(pitch) - down) * blend;
    forward = Math.sqrt(1 - down ** 2);

    // Solve the perspective bounds for the nearest safe camera position.
    // Retreat immediately at the frame edge, ease back in as play returns.
    function limit(x, y, z, margin, bottom) {
      const dy = y - eyeY;
      const horizontal = (Math.abs(x - eyeX) + margin) * focal / (width * 0.46);
      const lower = (bottom - 0.5) * height / focal;
      const depth = Math.max(1, (horizontal + dy * down) / forward,
        -(dy - margin) * (forward - lower * down) / (down + lower * forward));
      return z - depth;
    }

    // Tilt up for a high ball before fitting the player's feet.
    const ballDistance = Math.max(2, ball.z * sign - Math.max(eyeZ, player.z * sign - distance));
    const elevation = Math.atan2(ball.y + RADIUS + 0.1 - eyeY, ballDistance);
    const headroom = Math.atan(0.28 * height / focal);
    down = Math.min(down, Math.sin(Math.max(0.04, headroom - elevation)));
    forward = Math.sqrt(1 - down ** 2);
    const safeZ = Math.min(
      limit(ball.x * sign, ball.y, ball.z * sign, RADIUS + 0.08, 0.9),
      limit(player.x * sign, 0, player.z * sign, 0.45, 0.93)
    );
    const targetZ = Math.min(player.z * sign - distance, safeZ);
    eyeZ = Math.min(safeZ, eyeZ + (targetZ - eyeZ) * blend);
    // At extreme slider settings keep the far baseline on the sand.
    const maxPitch = Math.atan2(eyeY, LENGTH - eyeZ) + Math.atan(0.19 * height / focal);
    if (down > Math.sin(maxPitch)) {
      down = Math.sin(maxPitch);
      forward = Math.sqrt(1 - down ** 2);
    }
    const top = project(ball.x, ball.y + RADIUS + 0.1, ball.z);
    if (top.y < height * 0.22) focal *= height * 0.28 / (height * 0.5 - top.y);
  }

  function project(x, y, z) {
    const dy = y - eyeY;
    const dz = z * sign - eyeZ;
    const scale = focal / Math.max(0.1, dz * forward - dy * down);
    const center = following ? 0.5 : 0.57;
    return { x: width / 2 + (x * sign - eyeX) * scale, y: height * center - (dz * down + dy * forward) * scale, scale };
  }

  function ground(x, y) {
    const u = (x - width / 2) / focal;
    const v = (height * (following ? 0.5 : 0.57) - y) / focal;
    const depth = eyeY / Math.max(0.01, down - v * forward);
    return { x: (eyeX + u * depth) * sign, z: (eyeZ + depth * (forward + v * down)) * sign };
  }

  function shape(points, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    points.forEach((point, index) => ctx[index ? 'lineTo' : 'moveTo'](point.x, point.y));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function polygon(points, fill, stroke, lineWidth) {
    shape(points.map(point => project(...point)), fill, stroke, lineWidth);
  }

  function circle(x, y, radius, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function flat(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  const marks = [];
  const strides = new Map();
  let lastImpact = -1;

  function mark(x, z, kind, angle = 0) {
    if (marks.length >= 144) marks.shift();
    marks.push({ x, z, kind, angle, life: kind === 'dent' ? 6 : 3.2 });
  }

  function sandSurface(state, dt) {
    if (state.phase === 'menu' || state.phase === 'lobby') {
      marks.length = 0;
      strides.clear();
      lastImpact = -1;
    }
    if (state.phase === 'serve') lastImpact = -1;
    if ((state.phase === 'point' || state.phase === 'over') &&
        state.ball.y <= RADIUS + 0.04 && state.change !== lastImpact) {
      lastImpact = state.change;
      mark(state.ball.x, state.ball.z, 'dent');
      burst(state.ball, true);
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.life -= dt;
      if (m.life <= 0) {
        marks.splice(i, 1);
        continue;
      }
      if (m.z * sign < eyeZ + 1) continue;
      const p = project(m.x, 0, m.z);
      const dent = m.kind === 'dent';
      const rx = dent ? 0.32 : 0.083;
      const ry = dent ? 0.32 : m.kind === 'slide' ? 0.41 : 0.166;
      ctx.save();
      ctx.globalAlpha = Math.min(1, m.life);
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale * Math.min(1, eyeY * p.scale / focal));
      ctx.rotate(m.angle);
      flat(0, 0, rx, ry, '#ac563c6e');
      flat(0, ry * 0.19, rx * 0.92, ry * 0.85, '#ffd78eaa');
      if (dent) flat(0, 0, 0.2, 0.18, '#bd674759');
      ctx.restore();
    }
    const edges = [[-WIDTH, 0, -LENGTH], [WIDTH, 0, -LENGTH], [WIDTH, 0, LENGTH],
      [-WIDTH, 0, LENGTH], [-WIDTH, 0, -LENGTH]];
    ctx.lineJoin = 'round';
    const thickness = Math.max(3, height / 190);
    for (const [color, size] of [['#fff4d7', thickness + 2], [map.line, thickness]]) {
      polygon(edges, null, color, size);
      for (const z of [-LENGTH / 3, 0, LENGTH / 3]) polygon([[-WIDTH, 0, z], [WIDTH, 0, z]], null, color, size * 0.72);
    }
  }

  function net() {
    const bottom = NET - 1.2;
    polygon([[-WIDTH, bottom, 0], [WIDTH, bottom, 0], [WIDTH, NET, 0], [-WIDTH, NET, 0]], '#10243d39');
    for (let col = 0; col <= 40; col++) {
      const x = -WIDTH + col * WIDTH / 20;
      polygon([[x, bottom, 0], [x, NET, 0]], null, '#17234094', 0.75);
    }
    for (let row = 0; row <= 4; row++) {
      const y = bottom + row * 0.3;
      polygon([[-WIDTH, y, 0], [WIDTH, y, 0]], null, '#17234094', 0.8);
    }
    const post = WIDTH + 0.48;
    const tape = Math.max(2.5, project(0, NET, 0).scale * 0.095);
    for (const x of [-post, post]) {
      polygon([[x, 0, 0], [x, NET + 0.23, 0]], null, '#743e32', tape * 3.5);
      polygon([[x, 0.02, 0], [x, NET + 0.22, 0]], null, '#ba6941', tape * 2.8);
      polygon([[x + 0.045, 0.02, 0], [x + 0.045, NET + 0.22, 0]], null, '#ed9c5a', tape * 0.67);
      for (const knot of [0.25, bottom, NET]) {
        for (let i = -1; i <= 1; i++) {
          const y = knot + i * 0.064;
          polygon([[x - 0.14, y, 0], [x + 0.14, y + 0.04, 0]], null, '#ffdda2', tape * 0.68);
        }
      }
      polygon([[x, bottom, 0], [Math.sign(x) * WIDTH, bottom, 0]], null, '#ffe6bc', tape * 0.54);
    }
    polygon([[-post, NET, 0], [post, NET, 0]], null, '#ffffff', tape * 1.65);
    for (const x of [-WIDTH, WIDTH]) {
      for (let row = 0; row < 5; row++) {
        polygon([[x, NET + row * 0.14, 0], [x, NET + (row + 1) * 0.14, 0]], null, row % 2 ? '#fff3d5' : '#e57c71', 2);
      }
    }
  }

  function shadow(x, z, radius, opacity) {
    const p = project(x, 0, z);
    flat(p.x, p.y, p.scale * radius, p.scale * radius * 0.47, opacity);
  }

  function ring(x, z, size, fill, stroke) {
    const p = project(x, 0, z);
    flat(p.x, p.y, p.scale * size, p.scale * size * 0.53, fill);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return p;
  }

  const motions = new Map();

  function avatar(player, local, state, dt) {
    const mine = player === local;
    const { id, name, x, y, z, side, look } = player;
    const motion = motions.get(id) ?? { x, z, gait: 0, elapsed: 0, speed: 0, fall: 0 };
    const distance = Math.hypot(x - motion.x, z - motion.z);
    const speed = distance / Math.max(dt, 0.001);
    motion.speed += (Math.min(10, speed) - motion.speed) * (1 - Math.exp(-dt * 19));
    motion.gait += Math.min(0.6, distance) * 2.35;
    const point = state.phase === 'point' || state.phase === 'over';
    let pose = player.pose;
    if (point) pose = state.serve === side ? 'cheer' : '';
    else if (!pose && y > 0.04) pose = 'jump';
    else if (!pose && motion.speed > 0.5) pose = 'run';
    motion.elapsed = motion.pose === pose ? motion.elapsed + dt : 0;
    Object.assign(motion, { pose, x, z });
    motions.set(id, motion);
    const progress = Math.min(1, motion.elapsed / (pose === 'slide' ? 0.49 : 0.33));
    // The simulation freezes at the whistle. Finish airborne poses on the floor.
    motion.fall = point ? motion.fall + dt : 0;
    const height = Math.max(0, y - 8.5 * motion.fall ** 2);
    const feet = project(x, height, z);
    const top = project(x, height + 2, z);
    const unit = (feet.y - top.y) / 200;
    const front = !following || side !== Number(sign < 0);
    ctx.save();
    ctx.translate(feet.x, feet.y);
    ctx.scale(unit, unit);
    drawAvatar(ctx, look, side, front, performance.now() / 1000, pose, progress, motion.gait);
    ctx.restore();
    if (state.phase === 'menu') return;
    const label = project(x, height + (pose === 'cheer' ? 2.9 : 2.58), z);
    ctx.save();
    if (local) {
      const near = !mine && side === local.side
        ? clamp((7 - Math.hypot(local.x - x, local.z - z)) / 3, 0, 1) : 0;
      ctx.globalAlpha = 0.28 + near * 0.65;
    }
    ctx.font = '650 ' + clamp(width / 128, 9, 11) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nameWidth = ctx.measureText(name).width + 12;
    ctx.fillStyle = mine ? '#ffe1a8' : '#19202cda';
    ctx.beginPath();
    ctx.roundRect(label.x - nameWidth / 2, label.y - 7, nameWidth, 14, 5);
    ctx.fill();
    ctx.fillStyle = mine ? '#2b2631' : '#fff2db';
    ctx.fillText(name, label.x, label.y);
    ctx.restore();
  }

  function drawBall(ball) {
    const p = project(ball.x, ball.y, ball.z);
    const r = Math.max(3, p.scale * RADIUS);
    const light = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.35, 0, p.x, p.y, r);
    light.addColorStop(0, map.ball[0]);
    light.addColorStop(0.58, '#ffdf34');
    light.addColorStop(1, map.ball[2]);
    circle(p.x, p.y, r, light, '#112642', Math.max(1.5, r * 0.09));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((ball.x + ball.z) * 0.85);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.52, -r * 0.38, r * 0.94, r * 0.2);
      ctx.strokeStyle = '#253669';
      ctx.lineWidth = r * 0.18;
      ctx.stroke();
    }
    ctx.restore();
  }

  const previousPlayers = new Map();
  const particles = [];
  let trail = [];
  let seenContact = null;
  let shake = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function burst(origin, dust, count = dust ? 7 : 13) {
    if (particles.length > 160 && dust) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count;
      const speed = 1.4 + Math.random() * 2.5;
      particles.push({
        x: origin.x, y: origin.y, z: origin.z,
        vx: Math.cos(angle) * speed,
        vy: dust ? 0.6 + Math.random() : Math.sin(angle) * speed,
        vz: dust ? Math.sin(angle) * speed : 0,
        age: 0, life: dust ? 0.32 : 0.17, dust
      });
    }
  }

  function updateEffects({ players, contact, phase, ball }, dt, id) {
    if (!id || phase === 'serve' && contact === null && seenContact !== null) {
      previousPlayers.clear();
      particles.length = 0;
      seenContact = null;
      shake = 0;
      trail = [];
      if (!id) return;
    }
    shake = Math.max(0, shake - dt * 23);
    if (contact && contact.seq !== seenContact) {
      seenContact = contact.seq;
      trail = [];
      burst(contact, false);
      if (!reducedMotion) {
        const strong = ['block', 'spike', 'jumpServe'].includes(contact.action);
        shake = (strong ? 3.6 : 1.2) * (contact.id === id ? 1 : 0.55);
      }
    }
    for (const player of players) {
      const last = previousPlayers.get(player.id);
      if (last && player.y <= 0.04 && (phase === 'rally' || phase === 'serve')) {
        const dx = player.x - last.x, dz = player.z - last.z;
        const distance = Math.hypot(dx, dz);
        const step = strides.get(player.id) || { travel: 0, foot: 1 };
        const sliding = player.pose === 'slide';
        if (last.y > 0.04) {
          for (const offset of [-0.19, 0.19]) mark(player.x + offset, player.z, 'foot');
          burst(player, true);
          step.travel = 0;
        } else if (distance > 0 && distance < 1.7) {
          step.travel += distance;
          if (step.travel >= (sliding ? 0.33 : 0.76)) {
            const offset = sliding ? 0 : step.foot * 0.16 / distance;
            const x = player.x + dz * offset, z = player.z - dx * offset;
            mark(x, z, sliding ? 'slide' : 'foot', Math.atan2(dx, dz));
            burst({ x, y: 0.04, z }, true, sliding ? 6 : 3);
            step.foot *= -1;
            step.travel = 0;
          }
        }
        strides.set(player.id, step);
      }
      previousPlayers.set(player.id, player);
    }
    for (const point of trail) point.age += dt;
    trail = trail.filter(point => point.age < 0.14);
    if (phase === 'rally' && ['spike', 'jumpServe'].includes(contact?.action)) {
      trail.push({ x: ball.x, y: ball.y, z: ball.z, age: 0 });
    }
    if (shake) ctx.translate(shake * Math.sin(shake * 6), shake * Math.cos(shake * 8));
  }

  function drawEffects(dt) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const from = trail[i - 1], to = trail[i];
      const alpha = 1 - from.age / 0.14;
      const end = project(to.x, to.y, to.z);
      ctx.globalAlpha = alpha * 0.85;
      shape([project(from.x, from.y, from.z), end], null, '#ffe394', end.scale * 0.32 * alpha);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const part = particles[i];
      part.age += dt;
      if (part.age >= part.life) {
        particles.splice(i, 1);
        continue;
      }
      const { x, y, z, vx, vy, vz, age, life, dust } = part;
      const end = project(x + vx * age, y + vy * age, z + vz * age);
      ctx.globalAlpha = (1 - age / life) * (dust ? 0.52 : 1);
      if (dust) {
        circle(end.x, end.y, end.scale * (0.06 + age * 0.34), '#fff4d3');
      } else {
        const start = project(x + vx * age * 0.55, y + vy * age * 0.55, z);
        shape([start, end], null, '#fff6bc', Math.max(1.6, end.scale * 0.055));
      }
    }
    ctx.restore();
  }

  function render(state, side, id, aim, dt) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(2500000 / (rect.width * rect.height)));
    width = rect.width || 1;
    height = rect.height || 1;
    const pixelsX = Math.round(width * scale);
    const pixelsY = Math.round(height * scale);
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
      canvas.width = pixelsX;
      canvas.height = pixelsY;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    sign = side ? -1 : 1;
    const local = state.players.find(player => player.id === id);
    updateCamera(local, state.ball, dt);
    if (state.phase === 'menu') {
      eyeY = 2.05;
      eyeZ = -LENGTH - 3;
      down = 0.215;
      forward = Math.sqrt(1 - down ** 2);
      focal = height * 1.16;
    }
    ctx.clearRect(0, 0, width, height);
    landscape(ctx, state, project, width, height, sign, eyeZ, performance.now() / 1000, scale);
    updateEffects(state, dt, id);
    sandSurface(state, dt);
    if (aim) ring(aim.x, aim.z, 0.43, '#fff5cb35', '#fff2c5');
    const { ball, players } = state;
    const landing = state.phase === 'rally' && state.contact;
    if (landing) ring(landing.targetX, landing.targetZ, 0.72, '#22dcc45c', '#053f49');
    for (const player of players) {
      shadow(player.x, player.z, 0.43, '#22284865');
      if (player.id === id) ring(player.x, player.z, 0.53, '#ffffff22', '#ffe0a0');
    }
    if (ball) shadow(ball.x, ball.z, 0.29, '#24193490');

    for (const id of motions.keys()) {
      if (!players.some(player => player.id === id)) motions.delete(id);
    }
    const objects = players.filter(player => player.z * sign > eyeZ + 2.5)
      .map(player => ({ z: player.z, draw: () => avatar(player, local, state, dt) }));
    objects.push({ z: 0, draw: net });
    objects.sort((a, b) => (b.z - a.z) * sign).forEach(object => object.draw());
    if (landing) {
      const target = project(landing.targetX, 0, landing.targetZ);
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, target.scale * 0.69, target.scale * 0.37, 0, 0, Math.PI);
      ctx.strokeStyle = '#96ffdf';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    drawEffects(dt);
    // Keep the ball readable even when it passes behind the tape or a name.
    if (ball) drawBall(ball);
  }

  return {
    render, ground,
    get view() { return views[mode]; },
    toggleView() { mode = 1 - mode; },
    resetView() { Object.assign(views[mode], presets[mode]); },
    zoomBy(delta) {
      const view = views[mode];
      view.distance = clamp(Math.round(view.distance * Math.exp(delta * 0.001) * 10) / 10, 6, 18);
    }
  };
}
