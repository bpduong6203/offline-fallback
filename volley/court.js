import { GRAVITY, LENGTH, NET, RADIUS, WIDTH } from './physics.js';

const DOWN = 0.49;
const FORWARD = Math.sqrt(1 - DOWN ** 2);
const palettes = [
  { shirt: '#f58972', shade: '#a94d55', shorts: '#65384e', rim: '#ffc2a0' },
  { shirt: '#7ddbc0', shade: '#348477', shorts: '#2d5663', rim: '#baf4d9' }
];

export function createCourt(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 1, height = 1, focal = 1, sign = 1;

  function project(x, y, z) {
    const dy = y - 11;
    const dz = z * sign + 21;
    const scale = focal / (dz * FORWARD - dy * DOWN);
    return { x: width / 2 + x * sign * scale, y: height * 0.57 - (dz * DOWN + dy * FORWARD) * scale, scale };
  }

  function ground(x, y) {
    const u = (x - width / 2) / focal;
    const v = (height * 0.57 - y) / focal;
    const depth = Math.min(36, 11 / Math.max(0.15, DOWN - v * FORWARD));
    return { x: u * depth * sign, z: (depth * (FORWARD + v * DOWN) - 21) * sign };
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

  function backdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
    sky.addColorStop(0, '#515174');
    sky.addColorStop(0.6, '#a96f7d');
    sky.addColorStop(1, '#f1a27d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    circle(width * 0.76, height * 0.235, height * 0.094, '#ffd696');
    for (let row = 0; row < 3; row++) {
      const points = [];
      for (let i = 0; i <= 25; i++) {
        const y = 0.26 + row * 0.064 + Math.sin(i * 1.12 + row * 2) * 0.035 + Math.sin(i * 0.29 + row) * 0.032;
        points.push({ x: i * width / 25, y: height * y });
      }
      points.push({ x: width, y: height }, { x: 0, y: height });
      shape(points, ['#79627d', '#5b566e', '#484f64'][row]);
    }
    ctx.fillStyle = '#385666';
    ctx.fillRect(0, height * 0.45, width, height);
    for (let n = 0; n < 60; n++) {
      const x = (n * 109 % 557) / 557 * width;
      const y = height * (0.461 + (n * 137 % 569) / 1250);
      ctx.fillStyle = n % 2 ? '#93b2a714' : '#111e3320';
      ctx.fillRect(x, y, 3 + n % 14, 1);
    }
  }

  function floor() {
    const quad = (x1, z1, x2, z2) => [[x1, 0, z1], [x2, 0, z1], [x2, 0, z2], [x1, 0, z2]];
    polygon(quad(-7.5, -12.2, 7.5, 12.2), '#273c4c');
    polygon(quad(-7.15, -11.86, 7.15, 11.86), '#496f78', '#77979a');
    polygon(quad(-WIDTH, -LENGTH, WIDTH, 0), '#cf9070');
    polygon(quad(-WIDTH, 0, WIDTH, LENGTH), '#d69b76');

    for (let row = -8; row < 9; row++) {
      polygon([[ -WIDTH, 0, row ], [ WIDTH, 0, row ]], null, '#7b4a4321');
    }
    const outline = quad(-WIDTH, -LENGTH, WIDTH, LENGTH);
    polygon([...outline, outline[0]], null, '#fff0d2', 2);
    for (const z of [-3, 0, 3]) {
      polygon([[-WIDTH, 0, z], [WIDTH, 0, z]], null, '#fff0d2', z === 0 ? 1 : 1.6);
    }
    for (const x of [-6.3, 6.3]) {
      for (let z = -10; z <= 10; z += 2) {
        polygon([[x - 0.18, 0, z - 0.4], [x + 0.18, 0, z], [x - 0.18, 0, z + 0.4]], '#abc0ae52');
      }
    }
  }

  function net() {
    const bottom = NET - 0.86;
    polygon([[-WIDTH, bottom, 0], [WIDTH, bottom, 0], [WIDTH, NET, 0], [-WIDTH, NET, 0]], '#252b3d55');
    for (let col = 0; col <= 40; col++) {
      const x = -WIDTH + col * WIDTH / 20;
      polygon([[x, bottom, 0], [x, NET, 0]], null, '#eee2d76b', 0.75);
    }
    for (let row = 0; row <= 4; row++) {
      const y = bottom + row * 0.215;
      polygon([[-WIDTH, y, 0], [WIDTH, y, 0]], null, '#eee2d777', 0.8);
    }
    for (const x of [-4.91, 4.91]) {
      polygon([[x, 0, 0], [x, NET + 0.09, 0]], null, '#223246', 9);
      polygon([[x, 0.02, 0], [x, NET + 0.09, 0]], null, '#ead0a0', 4);
    }
    polygon([[-4.9, NET, 0], [4.9, NET, 0]], null, '#fff4d9', 3);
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

  function avatar(player, mine) {
    const { x, y, z, side, pose } = player;
    const p = project(x, y, z);
    const color = palettes[side];
    function limb(a, b, size, color) {
      ctx.lineCap = 'round';
      polygon([[x + a[0] * sign, y + a[1], z], [x + b[0] * sign, y + b[1], z]], null, color, p.scale * size);
      ctx.lineCap = 'butt';
    }
    const stride = y > 0.05 ? 0.16 : 0;
    for (const leg of [-1, 1]) {
      limb([leg * 0.2, 0.73], [leg * (0.25 + stride), 0.20 + stride], 0.24, color.shorts);
      limb([leg * (0.25 + stride), 0.17 + stride], [leg * (0.39 + stride), 0.15 + stride], 0.19, '#fff1d8');
    }
    const body = project(x, y + 1.03, z);
    flat(body.x, body.y + body.scale * 0.07, body.scale * 0.45, body.scale * 0.51, color.shade);
    flat(body.x, body.y - body.scale * 0.015, body.scale * 0.42, body.scale * 0.46, color.shirt);
    ctx.fillStyle = color.rim;
    ctx.fillRect(body.x - body.scale * 0.31, body.y - body.scale * 0.21, body.scale * 0.62, Math.max(1, body.scale * 0.105));
    for (const arm of [-1, 1]) {
      const raised = pose === 'set' || pose === 'block' || (pose === 'spike' && arm === 1);
      limb([arm * 0.36, 1.26], [arm * (pose === 'pass' ? 0.25 : 0.56), raised ? 2.02 : pose === 'pass' ? 1.12 : 0.89], 0.17, '#eeb283');
    }
    const head = project(x, y + 1.63, z);
    circle(head.x, head.y, head.scale * 0.33, '#ecb98d');
    flat(head.x, head.y - head.scale * 0.18, head.scale * 0.34, head.scale * 0.19, '#403648');
    if (side !== Number(sign < 0)) {
      for (const eye of [-1, 1]) circle(head.x + eye * head.scale * 0.105, head.y + head.scale * 0.02, head.scale * 0.036, '#403648');
    }
    const label = project(x, y + 2.23, z);
    ctx.font = (mine ? '800 ' : '650 ') + Math.max(9, Math.min(14, width / 59)) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const name = player.name;
    const nameWidth = ctx.measureText(name).width + 12;
    ctx.fillStyle = mine ? '#ffe1a8' : '#19202cda';
    ctx.beginPath();
    ctx.roundRect(label.x - nameWidth / 2, label.y - 8, nameWidth, 16, 5);
    ctx.fill();
    ctx.fillStyle = mine ? '#2b2631' : '#fff2db';
    ctx.fillText(name, label.x, label.y);
  }

  function drawBall(ball) {
    const p = project(ball.x, ball.y, ball.z);
    const r = Math.max(3, p.scale * RADIUS);
    const light = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.35, 0, p.x, p.y, r);
    light.addColorStop(0, '#fff7d6');
    light.addColorStop(1, '#e7a65e');
    circle(p.x, p.y, r, light, '#473f5b', 1);
    ctx.beginPath();
    ctx.arc(p.x - r * 0.12, p.y - r * 0.23, r * 0.73, 0.2, 1.95);
    ctx.strokeStyle = '#716184';
    ctx.lineWidth = Math.max(1, r * 0.2);
    ctx.stroke();
  }

  function render(state, side, id, aim) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(2, devicePixelRatio || 1);
    width = rect.width || 1;
    height = rect.height || 1;
    const pixelsX = Math.round(width * scale);
    const pixelsY = Math.round(height * scale);
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
      canvas.width = pixelsX;
      canvas.height = pixelsY;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    focal = Math.min(width * 0.92, height * 1.16);
    sign = side ? -1 : 1;
    backdrop();
    floor();
    if (aim) ring(aim.x, aim.z, 0.43, '#fff5cb35', '#fff2c5');
    const { ball, players } = state;
    if (ball && state.phase === 'rally') {
      const time = (ball.vy + Math.sqrt(ball.vy ** 2 + 2 * GRAVITY * Math.max(0, ball.y - RADIUS))) / GRAVITY;
      const x = ball.x + ball.vx * time;
      const z = ball.z + ball.vz * time;
      if (Math.abs(x) < 7 && Math.abs(z) < 12) {
        ring(x, z, 0.29, '#ffe18b72', '#fff0ab');
      }
    }
    for (const player of players) {
      shadow(player.x, player.z, 0.43, '#22284865');
      if (player.id === id) ring(player.x, player.z, 0.53, '#ffffff22', '#ffe0a0');
    }
    if (ball) shadow(ball.x, ball.z, 0.29, '#2c264b58');

    const objects = players.map(player => ({ ...player, draw: () => avatar(player, player.id === id) }));
    if (ball) objects.push({ z: ball.z, draw: () => drawBall(ball) });
    objects.push({ z: 0, draw: net });
    objects.sort((a, b) => (b.z - a.z) * sign).forEach(object => object.draw());
  }

  return { render, ground };
}
