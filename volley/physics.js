export const COURT_SCALE = 1.35;
export const WIDTH = 4.5 * COURT_SCALE;
export const LENGTH = WIDTH * 2;
export const NET = 3;
export const AIM_X = 7 * COURT_SCALE;
export const AIM_Z = 12 * COURT_SCALE;
const RUN_X = WIDTH + 2.3 * COURT_SCALE;
const RUN_Z = LENGTH + 2.5 * COURT_SCALE;
export const RADIUS = 0.23;
export const GRAVITY = 17;
export const STEP = 1 / 60;
const SPEED = 7 * COURT_SCALE;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const number = value => Number.isFinite(value) ? value : 0;
export const neutral = { x: 0, z: 0, aimX: 0, aimZ: 0, sprint: false };

// The green band peaks at 800 ms. Holding longer cycles the meter back down.
export function servePower(seconds) {
  return 1 - Math.abs(1 - (seconds / 0.8) % 2);
}

export function createMatch(roster) {
  const game = {
    stats: new Map(roster.map(({ id, name, side, look }) => [id, {
      id, name, side, look, points: 0, spikes: 0, blocks: 0, blockPoints: 0, saves: 0, errors: 0
    }])),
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
        x: (index % 3 - (count - 1) / 2) * 2.7 * COURT_SCALE,
        z: direction * (row ? 2.7 : 5.6) * COURT_SCALE,
        slideUntil: 0, recoverUntil: 0, y: 0, vy: 0, action: '', actionUntil: 0, jumpUntil: 0, pose: '', poseUntil: 0
      });
    });
  }
  const team = game.players.filter(player => player.side === game.serve);
  const server = team[game.turns[game.serve] % team.length];
  game.server = server.id;
  server.z = (game.serve ? 1 : -1) * (LENGTH + 0.55);
  game.phase = 'serve';
  game.event = '';
  game.contact = null;
  game.landing = null;
  game.touches = 0;
  game.lastSide = null;
  game.lastId = null;
  game.change++;
  holdBall(game, server);
}

function holdBall(game, player) {
  const direction = player.side ? -1 : 1;
  Object.assign(game.ball, { x: player.x + 0.34, y: 1.42 + player.y, z: player.z + direction * 0.36, vx: 0, vy: 0, vz: 0 });
}

export function setInput(game, id, input) {
  const player = game.players.find(entry => entry.id === id);
  if (!player || !input) return;
  player.input = {
    x: clamp(number(input.x), -1, 1), z: clamp(number(input.z), -1, 1),
    aimX: clamp(number(input.aimX), -AIM_X, AIM_X), aimZ: clamp(number(input.aimZ), -AIM_Z, AIM_Z),
    jumpHeld: input.jumpHeld === true,
    sprint: input.sprint === true
  };
  if (game.phase !== 'serve' && game.phase !== 'rally') return;
  if (player.recoverUntil > game.time) return;
  if (input.jump === true) player.jumpUntil = game.time + 0.15;
  if (!input.hit) return;

  const airborne = player.y > 0 || player.jumpUntil > game.time;
  let action = input.hit;
  if (action === 'primary') action = airborne ? 'spike' : 'pass';
  if (action === 'secondary') action = airborne ? 'block' : 'slide';
  if (game.phase === 'serve') {
    if (player.id !== game.server || !['pass', 'spike'].includes(action)) return;
    player.power = clamp(number(input.power), 0, 1);
  } else if (action === 'slide' && !airborne) {
    const moving = player.input.x || player.input.z;
    const dx = moving ? player.input.x : game.ball.x - player.x;
    const dz = moving ? player.input.z : game.ball.z - player.z;
    const length = Math.hypot(dx, dz) || 1;
    player.slideX = dx / length;
    player.slideZ = dz / length;
    player.slideUntil = game.time + 0.36;
    player.recoverUntil = game.time + 0.59;
  } else if (!['pass', 'set', 'spike', 'block'].includes(action)) return;

  // Only rewind the current flight, within the delay measured by the room.
  player.seenAt = null;
  if (game.contact && input.flight === game.contact.seq && Number.isFinite(input.seenAt)) {
    player.seenAt = clamp(input.seenAt, game.time - (player.latency || 0), game.time);
  }
  player.action = action;
  player.pressedAt = game.time;
  player.actionUntil = game.time + ({ slide: 0.42, block: 0.34, spike: 0.24 }[action] ?? 0.26);
  player.pose = action;
  player.poseUntil = game.time + (action === 'slide' ? 0.49 : 0.33);
  player.targetX = player.input.aimX;
  player.targetZ = player.input.aimZ;
}

// Count the defense only once the return is playable or wins the rally.
function creditDefense(game) {
  const contact = game.contact;
  if (!contact) return;
  const row = game.stats.get(contact.id);
  if (contact.action === 'block') row.blocks++;
  if (contact.action === 'slide') row.saves++;
}

function matchResults(game) {
  const rows = Array.from(game.stats.values(), row => ({
    ...row, rating: row.spikes + row.blockPoints + row.saves - row.errors
  }));
  rows.sort((a, b) => b.rating - a.rating || b.points - a.points || a.errors - b.errors);
  return { rows, mvp: rows[0].id };
}

function point(game, winner, event, faultId) {
  const last = game.stats.get(game.contact?.id);
  if (faultId !== undefined) {
    game.stats.get(faultId).errors++;
  } else if (last?.side === winner) {
    creditDefense(game);
    last.points++;
    if (game.contact.action === 'spike') last.spikes++;
    if (game.contact.action === 'block') last.blockPoints++;
  } else if (last) last.errors++;

  game.score[winner]++;
  if (game.serve !== winner) game.turns[winner]++;
  game.serve = winner;
  game.event = event;
  game.phase = game.score[winner] >= 11 && game.score[winner] - game.score[1 - winner] >= 2 ? 'over' : 'point';
  if (game.phase === 'over') game.results = matchResults(game);
  game.next = game.time + 1.45;
  game.change++;
}

function launch(game, player, action, quality) {
  const { ball } = game;
  const serving = game.phase === 'serve';
  const forward = player.side ? -1 : 1;
  const jumpServe = serving && player.y > 0.12;
  if (serving) {
    action = jumpServe ? 'jumpServe' : 'serve';
    player.pose = jumpServe ? 'spike' : 'pass';
    quality = player.power * (jumpServe ? 0.78 + Math.min(0.22, player.y * 0.17) : 1);
  }
  const miss = 1 - quality;
  // Off-center contacts drift in the direction of the missed sweet spot.
  const offset = clamp((ball.x - player.x) * 0.55, -0.5, 0.5);
  const targetX = player.targetX + miss * offset;
  let targetZ = player.targetZ;
  if (serving || action === 'block') targetZ = forward * clamp(targetZ * forward, 2 * COURT_SCALE, 10.5 * COURT_SCALE);
  targetZ += (ball.z - targetZ) * miss * 0.045;
  // Preserve rally tempo at equivalent court positions. The actual velocity
  // below uses world metres, so longer shots carry proportionally more power.
  const distance = Math.hypot(targetX - ball.x, targetZ - ball.z) / COURT_SCALE;
  let duration = clamp(1.2 + distance * 0.037, 1.25, 1.86) + miss * 0.13;
  if (serving) duration = 1.55 + distance * 0.011 - quality * 0.43 - (jumpServe ? 0.2 : 0);
  if (action === 'set') duration = 1.64 + Math.min(0.28, distance * 0.025) + miss * 0.12;
  if (action === 'spike') duration = clamp(0.31 + distance * 0.043, 0.46, 1.04) + miss * 0.21;
  if (action === 'block') duration = 0.58 + miss * 0.18;

  // For a cross-court shot solve y(t) at the tape for the minimum flight time.
  if (ball.z * targetZ < 0) {
    const fraction = ball.z / (ball.z - targetZ);
    const linearY = ball.y + (RADIUS - ball.y) * fraction;
    const clearance = NET + RADIUS + 0.08 - linearY;
    const minimum = Math.sqrt(Math.max(0, 2 * clearance / (GRAVITY * fraction * (1 - fraction))));
    duration = Math.max(duration, Math.min(action === 'block' ? 0.85 : 2.18, minimum));
  }
  ball.vx = (targetX - ball.x) / duration;
  ball.vz = (targetZ - ball.z) / duration;
  ball.vy = (RADIUS - ball.y) / duration + GRAVITY * duration / 2;
  if (serving) game.phase = 'rally';
  game.touches = game.lastSide === player.side ? game.touches + 1 : 1;
  game.lastSide = player.side;
  game.lastId = player.id;
  game.landing = null;
  game.contactAt = game.time;
  creditDefense(game);
  game.contact = {
    seq: game.change, id: player.id, action, quality,
    x: ball.x, y: ball.y, z: ball.z, targetX, targetZ
  };
  game.change++;
  player.actionUntil = 0;
}

const contactZones = {
  pass:  { height: 1.1,  vertical: 0.91, radius: 1.32 },
  set:   { height: 1.8,  vertical: 0.96, radius: 1.27 },
  spike: { height: 1.98, vertical: 0.93, radius: 1.41 },
  block: { height: 2.08, vertical: 0.89, radius: 1.32 },
  slide: { height: 0.63, vertical: 0.69, radius: 1.55 }
};

function tryContact(game, player) {
  if (player.actionUntil <= game.time || game.time - game.contactAt < 0.09) return;
  const { ball } = game;
  const { action } = player;
  const zone = contactZones[action];
  const distance = Math.hypot(ball.x - player.x, ball.z - player.z);
  const vertical = Math.abs(ball.y - player.y - zone.height);
  if (distance > zone.radius || vertical > zone.vertical) return;
  if (action === 'spike' && player.y < 0.1) return;
  if (action === 'block') {
    if (Math.abs(player.z) > 1.38 || player.y < 0.1 || ball.y < NET || game.lastSide === player.side) return;
  } else if (ball.z * (player.side ? 1 : -1) < 0) return;
  if (game.lastSide === player.side && (game.touches >= 3 || game.lastId === player.id)) {
    point(game, 1 - player.side, game.touches >= 3 ? 'Chạm bóng lần thứ tư' : 'Một người chạm bóng hai lần', player.id);
    return;
  }
  const delay = game.time - player.pressedAt;
  const timing = Math.max(0, delay - 0.055) * 2.2 + vertical / zone.vertical * 0.42;
  const quality = clamp(1.18 - timing - 0.24 * distance / zone.radius, 0, 1);
  launch(game, player, action, quality);
  if (action === 'block') {
    game.touches = 0;
    game.lastId = null;
  }
}

export function flightPosition(ball, seconds) {
  return {
    x: ball.x + ball.vx * seconds,
    y: ball.y + (ball.vy - GRAVITY * seconds / 2) * seconds,
    z: ball.z + ball.vz * seconds
  };
}

function checkDelayedHit(game, player) {
  const seen = player.seenAt;
  player.seenAt = null;
  const current = game.landing?.time ?? game.time - STEP;
  if (seen == null || seen >= current || seen < game.contactAt + 0.09) return;
  const ball = game.ball;
  const sample = flightPosition(ball, seen - current);
  if (sample.y <= RADIUS || sample.z * ball.z < 0) return;
  const change = game.change;
  game.ball = { ...ball, ...sample };
  tryContact(game, player);
  if (game.change === change || game.phase !== 'rally') game.ball = ball;
}

export function movePlayer(game, player, dt = STEP) {
  const { input } = player;
  const magnitude = Math.max(1, Math.hypot(input.x, input.z));
  const speed = (input.sprint ? SPEED * 1.35 : SPEED) * (player.y > 0 ? 0.85 : 1);
  const sliding = player.recoverUntil > game.time;
  const glide = Math.max(0, player.slideUntil - game.time) * 45 * COURT_SCALE;
  const vx = sliding ? player.slideX * glide : input.x * speed / magnitude;
  const vz = sliding ? player.slideZ * glide : input.z * speed / magnitude;
  player.x = clamp(player.x + vx * dt, -RUN_X, RUN_X);
  const direction = player.side ? 1 : -1;
  const serving = game.phase === 'serve' && player.id === game.server;
  player.z = direction * clamp((player.z + vz * dt) * direction, serving ? LENGTH + 0.28 : 0.44, RUN_Z);
  if (player.jumpUntil > game.time && player.y === 0 && !sliding) {
    player.vy = 7.9;
    player.rising = true;
    player.jumpUntil = 0;
  }
  // Releasing early ends the assisted ascent for this jump.
  if (!input.jumpHeld || player.vy <= 0) player.rising = false;
  const gravity = player.vy > 0 && !player.rising ? GRAVITY * 2.15 : GRAVITY;
  player.vy -= gravity * dt;
  player.y = Math.max(0, player.y + player.vy * dt);
  if (player.y === 0) player.vy = 0;
}

export function removePlayer(game, id) {
  game.players = game.players.filter(player => player.id !== id);
  if (game.server !== id || game.phase !== 'serve') return;
  const team = game.players.filter(player => player.side === game.serve);
  const replacement = team[game.turns[game.serve] % team.length];
  game.server = replacement.id;
  replacement.z = (game.serve ? 1 : -1) * (LENGTH + 0.55);
  replacement.actionUntil = 0;
  holdBall(game, replacement);
}

export function stepMatch(game, dt = STEP) {
  if (game.phase === 'over') return;
  game.time += dt;
  if (game.phase === 'point') {
    if (game.time >= game.next) resetPoint(game);
    return;
  }

  for (const player of game.players) movePlayer(game, player, dt);

  if (game.phase === 'serve') {
    const server = game.players.find(player => player.id === game.server);
    holdBall(game, server);
    if (server.actionUntil > game.time) launch(game, server, 'pass', server.power);
    return;
  }

  for (const player of game.players) {
    checkDelayedHit(game, player);
    if (game.phase !== 'rally') return;
    if (!game.landing) tryContact(game, player);
    if (game.phase !== 'rally') return;
  }

  if (game.landing) {
    const { until, winner, event } = game.landing;
    if (game.time >= until) point(game, winner, event);
    return;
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
    const winner = inside ? Number(ball.z < 0) : 1 - game.lastSide;
    const event = inside ? 'Bóng chạm sân' : 'Bóng ra ngoài';
    const grace = Math.max(...game.players.map(player => player.latency || 0));
    if (grace) {
      ball.vy += GRAVITY * dt * (1 - fraction);
      game.landing = { time: game.time - dt * (1 - fraction), until: game.time + grace, winner, event };
    } else point(game, winner, event);
  }
}

export function snapshot(game, viewerId) {
  const { ball, phase, score, serve, server, event, change, touches, lastSide } = game;
  return {
    results: game.results, time: game.time, landed: Boolean(game.landing), contact: game.contact, ball: { ...ball }, phase, score: [...score], serve, server, event, change, touches, lastSide,
    players: game.players.map(player => {
      const { id, name, side, x, y, z, pose, poseUntil } = player;
      const view = { id, name, side, x, y, z, look: player.look ?? 0, pose: poseUntil >= game.time ? pose : '' };
      if (id === viewerId) {
        const { vy, rising, jumpUntil, slideX, slideZ, slideUntil, recoverUntil, input, ack } = player;
        view.motion = { vy, rising, jumpUntil, slideX, slideZ, slideUntil, recoverUntil, input, ack };
      }
      return view;
    })
  };
}

export function botInput(game, id) {
  const bot = game.players.find(player => player.id === id);
  const ball = game.ball;
  const input = { ...neutral, aimX: Math.sin(game.time * 2.7) * 2.6 * COURT_SCALE, aimZ: (bot.side ? -5.1 : 5.1) * COURT_SCALE };
  if (game.phase === 'serve' && game.server === id) {
    if (game.time > (game.next || 0) + 0.85) input.hit = 'pass';
    return input;
  }
  const onSide = ball.z > 0 && ball.vz >= -0.5;
  const incoming = ball.vz > 0 && ball.z + ball.vz * 1.1 > 0;
  const seconds = clamp((ball.vy + Math.sqrt(ball.vy ** 2 + 2 * GRAVITY * Math.max(0, ball.y - 1.2))) / GRAVITY, 0, 2);
  const targetX = onSide || incoming ? clamp(ball.x + ball.vx * seconds, -WIDTH - 0.2, WIDTH + 0.2) : 0;
  const targetZ = onSide || incoming ? clamp(ball.z + ball.vz * seconds, 0.6, LENGTH + 0.3) : 5 * COURT_SCALE;
  input.x = clamp((targetX - bot.x) * 3, -1, 1);
  input.z = clamp((targetZ - bot.z) * 3, -1, 1);
  if (game.phase === 'rally' && game.lastId !== id && ball.z > 0 && ball.vy < 0 &&
      Math.hypot(ball.x - bot.x, ball.z - bot.z) < 0.95 && ball.y < 1.85) input.hit = 'pass';
  return input;
}
