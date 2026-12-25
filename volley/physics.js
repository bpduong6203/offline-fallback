export const WIDTH = 4.5;
export const LENGTH = 9;
export const NET = 2.43;
export const RADIUS = 0.23;
export const GRAVITY = 17;
export const STEP = 1 / 60;
const SPEED = 7;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const number = value => Number.isFinite(value) ? value : 0;
export const neutral = { x: 0, z: 0, aimX: 0, aimZ: 0, sprint: false };

export function createMatch(roster) {
  const game = {
    players: roster.map(player => ({ ...player, input: { ...neutral } })),
    ball: {}, score: [0, 0], serve: 0, turns: [0, -1], phase: 'serve',
    time: 0, change: 0, event: '', touches: 0, lastSide: null, lastId: null
  };
  resetPoint(game);
  return game;
}

function resetPoint(game) {
  for (const side of [0, 1]) {
    const team = game.players.filter(player => player.side === side);
    const direction = side ? 1 : -1;
    team.forEach((player, index) => {
      const row = Math.floor(index / 3);
      const count = Math.min(3, team.length - row * 3);
      Object.assign(player, {
        x: (index % 3 - (count - 1) / 2) * 2.7,
        z: direction * (row ? 2.7 : 5.6),
        y: 0, vy: 0, action: '', actionUntil: 0, jumpUntil: 0, pose: '', poseUntil: 0
      });
    });
  }
  const team = game.players.filter(player => player.side === game.serve);
  const server = team[game.turns[game.serve] % team.length];
  game.server = server.id;
  server.z = (game.serve ? 1 : -1) * 9.55;
  game.phase = 'serve';
  game.event = '';
  game.touches = 0;
  game.lastSide = null;
  game.lastId = null;
  game.change++;
  holdBall(game, server);
}

function holdBall(game, player) {
  const direction = player.side ? -1 : 1;
  Object.assign(game.ball, { x: player.x + 0.34, y: 1.42, z: player.z + direction * 0.36, vx: 0, vy: 0, vz: 0 });
}

export function setInput(game, id, input) {
  const player = game.players.find(entry => entry.id === id);
  if (!player || !input) return;
  player.input = {
    x: clamp(number(input.x), -1, 1), z: clamp(number(input.z), -1, 1),
    aimX: clamp(number(input.aimX), -7, 7), aimZ: clamp(number(input.aimZ), -12, 12),
    sprint: input.sprint === true
  };
  if (input.jump === true) player.jumpUntil = game.time + 0.15;
  if (['pass', 'set', 'spike', 'block'].includes(input.hit)) {
    player.action = input.hit;
    player.actionUntil = game.time + (input.hit === 'block' ? 0.32 : 0.19);
    player.pose = input.hit;
    player.poseUntil = game.time + 0.32;
  }
}

function point(game, winner, event) {
  game.score[winner]++;
  if (game.serve !== winner) game.turns[winner]++;
  game.serve = winner;
  game.event = event;
  game.phase = game.score[winner] >= 11 && game.score[winner] - game.score[1 - winner] >= 2 ? 'over' : 'point';
  game.next = game.time + 1.45;
  game.change++;
}

function launch(game, player, action, serving = false) {
  const ball = game.ball;
  const forward = player.side ? -1 : 1;
  const targetX = player.input.aimX;
  const targetZ = serving ? forward * clamp(player.input.aimZ * forward, 2, 10.5) : player.input.aimZ;
  const distance = Math.hypot(targetX - ball.x, targetZ - ball.z);
  const duration = serving ? 1.35 + distance * 0.021
    : action === 'block' ? 0.72
    : action === 'spike' ? clamp(0.30 + distance * 0.048, 0.42, 0.92)
    : action === 'set' ? clamp(1.52 + distance * 0.026, 1.55, 1.95)
    : clamp(1.12 + distance * 0.045, 1.2, 1.8);
  ball.vx = (targetX - ball.x) / duration;
  ball.vz = (targetZ - ball.z) / duration;
  ball.vy = (RADIUS - ball.y) / duration + GRAVITY * duration / 2;
  if (serving) game.phase = 'rally';
  game.touches = game.lastSide === player.side ? game.touches + 1 : 1;
  game.lastSide = player.side;
  game.lastId = player.id;
  game.contactAt = game.time;
  game.change++;
  player.actionUntil = 0;
}

function tryContact(game, player) {
  if (player.actionUntil <= game.time || game.time - game.contactAt < 0.13) return;
  const ball = game.ball;
  const action = player.action;
  const reach = action === 'block' ? 2.03 : action === 'spike' ? 1.94 : action === 'set' ? 1.8 : 1.12;
  if (Math.hypot(ball.x - player.x, ball.z - player.z) > 1.04 ||
      Math.abs(ball.y - player.y - reach) > (action === 'pass' ? 0.87 : 0.84)) return;
  if (action === 'spike' && player.y < 0.17) return;
  if (action === 'block' && (Math.abs(player.z) > 1.38 || player.y < 0.18 || ball.y < NET)) return;
  if (game.lastSide === player.side && (game.touches >= 3 || game.lastId === player.id)) {
    point(game, 1 - player.side, game.touches >= 3 ? 'Chạm bóng lần thứ tư' : 'Một người chạm bóng hai lần');
    return;
  }
  launch(game, player, action);
  if (action === 'block') {
    game.touches = 0;
    game.lastId = null;
  }
}

export function stepMatch(game, dt = STEP) {
  if (game.phase === 'over') return;
  game.time += dt;
  if (game.phase === 'point') {
    if (game.time >= game.next) resetPoint(game);
    return;
  }

  for (const player of game.players) {
    const { input } = player;
    const magnitude = Math.max(1, Math.hypot(input.x, input.z));
    const speed = (input.sprint ? SPEED * 1.35 : SPEED) * (player.y > 0 ? 0.85 : 1);
    player.x = clamp(player.x + input.x * speed * dt / magnitude, -6.8, 6.8);
    const direction = player.side ? 1 : -1;
    const serving = game.phase === 'serve' && player.id === game.server;
    player.z = direction * clamp((player.z + input.z * speed * dt / magnitude) * direction, serving ? 9.28 : 0.44, 11.5);
    if (player.jumpUntil > game.time && player.y === 0 && !serving) {
      player.vy = 7.1;
      player.jumpUntil = 0;
    }
    player.vy -= GRAVITY * dt;
    player.y = Math.max(0, player.y + player.vy * dt);
    if (player.y === 0) player.vy = 0;
  }

  if (game.phase === 'serve') {
    const server = game.players.find(player => player.id === game.server);
    holdBall(game, server);
    if (server.actionUntil > game.time) launch(game, server, 'pass', true);
    return;
  }

  for (const player of game.players) {
    tryContact(game, player);
    if (game.phase !== 'rally') return;
  }

  const ball = game.ball;
  const oldZ = ball.z;
  const oldY = ball.y;
  const oldX = ball.x;
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.y += (ball.vy - GRAVITY * dt / 2) * dt;
  ball.vy -= GRAVITY * dt;
  if (oldZ * ball.z <= 0 && oldZ !== ball.z) {
    const fraction = oldZ / (oldZ - ball.z);
    const crossingX = oldX + (ball.x - oldX) * fraction;
    const crossingY = oldY + (ball.y - oldY) * fraction;
    if (Math.abs(crossingX) > WIDTH || crossingY - RADIUS < NET) {
      point(game, 1 - game.lastSide, Math.abs(crossingX) > WIDTH ? 'Bóng ngoài ăng-ten' : 'Bóng chạm lưới');
      return;
    }
    game.touches = 0;
    game.lastId = null;
  }
  if (ball.y <= RADIUS) {
    const fraction = clamp((oldY - RADIUS) / (oldY - ball.y), 0, 1);
    ball.x = oldX + (ball.x - oldX) * fraction;
    ball.z = oldZ + (ball.z - oldZ) * fraction;
    ball.y = RADIUS;
    const inside = Math.abs(ball.x) <= WIDTH && Math.abs(ball.z) <= LENGTH;
    point(game, inside ? Number(ball.z < 0) : 1 - game.lastSide, inside ? 'Bóng chạm sân' : 'Bóng ra ngoài');
  }
}

export function snapshot(game) {
  const { ball, phase, score, serve, server, event, change, touches, lastSide } = game;
  return {
    ball: { ...ball }, phase, score: [...score], serve, server, event, change, touches, lastSide,
    players: game.players.map(({ id, name, side, x, y, z, pose, poseUntil }) => ({
      id, name, side, x, y, z, pose: poseUntil >= game.time ? pose : ''
    }))
  };
}

export function botInput(game, id) {
  const bot = game.players.find(player => player.id === id);
  const ball = game.ball;
  const input = { ...neutral, aimX: Math.sin(game.time * 2.7) * 2.6, aimZ: bot.side ? -5.1 : 5.1 };
  if (game.phase === 'serve' && game.server === id) {
    if (game.time > (game.next || 0) + 0.85) input.hit = 'pass';
    return input;
  }
  const onSide = ball.z > 0 && ball.vz >= -0.5;
  const incoming = ball.vz > 0 && ball.z + ball.vz * 1.1 > 0;
  const seconds = clamp((ball.vy + Math.sqrt(ball.vy ** 2 + 2 * GRAVITY * Math.max(0, ball.y - 1.2))) / GRAVITY, 0, 2);
  const targetX = onSide || incoming ? clamp(ball.x + ball.vx * seconds, -4.7, 4.7) : 0;
  const targetZ = onSide || incoming ? clamp(ball.z + ball.vz * seconds, 0.6, 9.3) : 5;
  input.x = clamp((targetX - bot.x) * 3, -1, 1);
  input.z = clamp((targetZ - bot.z) * 3, -1, 1);
  if (game.phase === 'rally' && game.lastId !== id && ball.z > 0 && ball.vy < 0 &&
      Math.hypot(ball.x - bot.x, ball.z - bot.z) < 0.95 && ball.y < 1.85) input.hit = 'pass';
  return input;
}
