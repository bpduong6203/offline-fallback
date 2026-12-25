// One metre is 100 model units. The feet anchor every pose to the court.
const skins = ['#ffdfc0', '#efb182', '#bb7956', '#804936'];
const teams = ['#ff806f', '#58d6bf'];
const hairColors = ['#39283e', '#854632', '#34416b', '#ba693b'];
const uniforms = [
  ['#384669', '#ffefc0'], ['#fff2dc', '#36496c'],
  ['#463674', '#d3b5ff'], ['#23475a', '#ffdb66']
];

export function drawAvatar(ctx, look, side, front, time, pose = '', progress = 0, gait = 0) {
  const skin = skins[look & 3];
  const style = look >> 2 & 3;
  const hat = look >> 4 & 3;
  const kit = look >> 6 & 3;
  const hair = hairColors[style];
  const team = teams[side];
  const [shorts, trim] = uniforms[kit];
  const ink = '#342539';
  const pulse = Math.sin(Math.PI * Math.min(1, progress));
  const dive = pose === 'slide' ? Math.min(1, pulse * 2.4) : 0;
  const cheering = pose === 'cheer';
  const hop = cheering ? Math.abs(Math.sin(time * 7)) : 0;
  const airborne = pose === 'jump' || pose === 'spike' || pose === 'block';
  const stride = pose === 'run' ? Math.sin(gait) : 0;
  const breathing = Math.sin(time * 3) * 1.8;
  const crouch = pose === 'pass' ? 17 * pulse : 0;
  const bob = breathing - Math.abs(stride) * 5 + dive * 51 + crouch;
  const swing = Math.sin(gait) * 0.09;

  function oval(x, y, rx, ry, color, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function volume(x, y, rx, ry, color) {
    oval(x, y, rx, ry, color);
    const light = ctx.createRadialGradient(x - rx * 0.26, y - ry * 0.46, 0, x - rx * 0.18, y - ry * 0.24, ry * 1.28);
    light.addColorStop(0, '#fff6dc38');
    light.addColorStop(0.52, '#ffffff00');
    light.addColorStop(1, '#320d3752');
    oval(x, y, rx, ry, light);
  }
  function line(points, width, color) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.translate(0, -hop * 26);
  for (const dir of [-1, 1]) {
    const lift = Math.max(0, dir * stride) * 23 + (airborne ? 12 + dir * 6 : 0);
    const foot = dir * (18 + dive * 42 + (airborne ? 10 : 0)) + stride * 6;
    const ankle = -12 - lift;
    const hip = -50 + bob * 0.58;
    line([[dir * 14, hip], [foot, ankle]], 19, skin);
    line([[dir * 14, hip], [dir * (17 + dive * 19), hip + 13]], 26, shorts);
    line([[foot, ankle - 6], [foot, ankle]], 20, '#fcf1de');
    volume(foot, ankle + 3, 15, 9, '#fff7e7');
    line([[foot - 10, ankle + 8], [foot + 10, ankle + 8]], 4, team);
  }

  ctx.translate(0, bob);
  ctx.rotate(stride ? swing : dive * 0.32 + (cheering ? Math.sin(time * 7) * 0.1 : 0));
  function arm(dir) {
    let x = dir * 44 + stride * 12;
    let y = -54 + dir * stride * 15;
    if (pose === 'pass') {
      x = dir * (front ? 42 - 33 * pulse : 44 + 7 * pulse);
      y = -60 - 35 * pulse;
    } else if (pose === 'slide') {
      x = dir * (43 + 46 * dive);
      y = -62 - dive * 9;
    } else if (pose === 'block' || pose === 'set') {
      x = dir * (pose === 'block' ? 53 : 40);
      y = -108 - (pose === 'block' ? 103 : 83) * Math.min(1, pulse * 1.8);
    } else if (pose === 'spike' && dir === (front ? -1 : 1)) {
      x = dir * (68 - pulse * 34);
      y = -88 - pulse * 128;
    } else if (airborne || cheering) {
      x = dir * (cheering ? 72 : 64);
      y = cheering ? -148 - hop * 20 : -95 - dir * 15;
    }
    const elbow = [(x + dir * 42) / 2, (y - 81) / 2 + 6];
    if (pose === 'pass') {
      elbow[0] = dir * (39 + 21 * pulse);
      elbow[1] = -57 - 13 * pulse;
    }
    line([[dir * 26, -83], elbow, [x, y]], 16, skin);
    line([[dir * 25, -86], [dir * 35, -84 + (y + 84) * 0.17]], 22, team);
    volume(x, y, 11, 11, skin);
  }
  const armsAbove = front && ['pass', 'set', 'block', 'spike'].includes(pose);
  if (!armsAbove) { arm(-1); arm(1); }
  volume(0, -71, 35, 35, team);
  ctx.save();
  ctx.clip();
  if (kit === 0) line([[-35, -57], [35, -57]], 6, trim);
  if (kit === 1) line([[-34, -95], [-17, -49], [17, -49], [34, -95]], 15, shorts);
  if (kit === 2) {
    line([[-35, -58], [36, -91]], 25, shorts);
    line([[-35, -45], [36, -78]], 5, trim);
  }
  if (kit === 3) {
    for (const x of [-26, -13, 0, 13, 26]) line([[x, -94], [x, -41]], 6, shorts);
  }
  ctx.restore();
  if (!front) {
    oval(0, -69, 12, 12, shorts);
    line([[-6, -72], [0, -66], [6, -72]], 4, trim);
  }

  ctx.save();
  ctx.translate(0, -145 + dive * 19);
  ctx.rotate(Math.sin(time * 2) * 0.03);
  if (style === 1) {
    for (const dir of [-1, 1]) {
      volume(dir * 48, -24, 21, 23, hair);
      oval(dir * 42, -18, 8, 6, team);
    }
  }
  if (style === 2) volume(0, 3, 57, 54, hair);
  volume(0, -4, 56, 53, hair);
  for (const dir of [-1, 1]) volume(dir * 49, 10, 9, 12, skin);
  if (front) {
    volume(0, 6, 50, 45, skin);
    for (const dir of [-1, 1]) {
      oval(dir * 31, 23, 9, 5, '#f2717666');
      const x = dir * 20;
      if (cheering || time % 4.2 < 0.12) line([[x - 5, 13], [x, 9], [x + 5, 13]], 3.5, ink);
      else {
        oval(x, 10, 5.2, 8.5, ink);
        oval(x - 1, 7, 1.9, 2.4, '#fff');
      }
    }
    if (cheering) oval(0, 26, 7, 6, ink);
    else line([[-5, 24], [0, 27], [5, 24]], 2.8, ink);
    oval(0, -30, 51, 21, hair);
    if (style === 0) {
      for (const x of [-31, -10, 12, 32]) oval(x, -21, 13, 22, hair, 0.55);
    } else if (style === 1) {
      oval(-19, -22, 31, 16, hair, -0.5);
      oval(28, -21, 23, 15, hair, 0.55);
    } else if (style === 2) {
      for (const dir of [-1, 1]) oval(dir * 45, -3, 10, 32, hair);
      line([[-36, -15], [36, -15]], 18, hair);
    }
  } else {
    volume(0, 1, 54, 50, hair);
    if (style === 2) line([[-38, 38], [38, 38]], 22, hair);
    if (style === 0) for (const x of [-27, -6, 15, 29]) oval(x, 34, 10, 17, hair, 0.35);
  }
  if (style === 3) {
    for (let i = -3; i <= 3; i++) volume(i * 15, -28 + i * i * 1.5, 15, 17, hair);
  }
  oval(-20, -35, 17, 5, '#ffffff27', -0.34);
  if (hat === 1) {
    volume(0, -40, 55, 29, team);
    line([[-51, -30], [51, -30]], 13, team);
    if (front) {
      oval(0, -23, 54, 10, shorts);
      oval(0, -47, 9, 9, trim);
    } else line([[-12, -30], [12, -30]], 7, shorts);
  } else if (hat === 2) {
    volume(0, -43, 54, 31, '#ffbf5e');
    volume(0, -76, 12, 12, '#fff4db');
    line([[-49, -30], [49, -30]], 19, '#ffe3a2');
    for (let x = -43; x <= 43; x += 9) line([[x, -36], [x, -25]], 2, '#dc955f');
  } else if (hat === 3) {
    volume(0, -36, 52, 30, '#e8eace');
    for (const dir of [-1, 1]) {
      volume(dir * 35, -59, 15, 17, shorts);
      oval(dir * 35, -59, 8, 9, team);
    }
    oval(0, -24, 65, 12, '#fff6de');
    line([[-46, -36], [46, -36]], 8, team);
  }
  ctx.restore();
  if (armsAbove) { arm(-1); arm(1); }
  ctx.restore();
}
