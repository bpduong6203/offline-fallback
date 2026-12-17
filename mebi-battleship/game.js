import { aim, check, config, randomFleet, validate, quota, resolve, sunk, rules } from './rules.js';

const uuid = () => crypto.randomUUID();
export const pair = (fn) => [fn(0), fn(1)];
export function series(code, players, { rule, format, level, stake = 0 }, now, first = null) {
  check(
    Object.hasOwn(rules, rule) &&
      typeof rule === 'string' &&
      [1, 3].includes(format) &&
      [0, 1, 2].includes(level),
    'Cấu hình không hợp lệ',
  );
  const g = {
    code,
    players,
    rule,
    format,
    level,
    stake: players[1]?.bot ? 0 : stake,
    first,
    version: config.version,
    seriesId: uuid(),
    matchId: uuid(),
    score: [0, 0],
    records: [],
    phase: 'waiting',
    deadline: now + 600000,
    seq: 1,
    started: now,
    votes: [],
  };
  if (players.length === 2) place(g, now);
  return g;
}
export function place(g, now) {
  const bot = g.players[1].bot;
  Object.assign(g, {
    phase: 'placing',
    matchId: uuid(),
    started: now,
    deadline: bot ? 0 : now + config.placement,
    fleets: pair(() => randomFleet()),
    shots: [[], []],
    ready: [false, !!bot],
    draft: [0, 0],
    votes: [],
    miss: [0, 0],
    turn: 0,
    side: null,
    paused: 0,
    offline: [0, 0],
    budget: [config.disconnect, config.disconnect],
    gear: g.players.map((p) => p.gear),
    seq: g.seq + 1,
  });
}
function turn(g, side, now) {
  g.side = side;
  g.turn++;
  g.deadline = g.players[1].bot
    ? side
      ? now + 450 + Math.floor(Math.random() * 451)
      : 0
    : now + (g.rule === 'classic' ? 30000 : 60000);
}
function start(g, now) {
  g.first ??= Math.random() < 0.5 ? 0 : 1;
  g.phase = 'playing';
  turn(g, (g.first + g.records.length) % 2, now);
}
export const count = (g, i) => quota(g.rule, g.shots[i], g.shots[1 - i]);
function end(g, winner, reason, now, whole = false) {
  const played = g.phase === 'playing';
  if (played && winner != null) {
    g.score[winner]++;
    g.records.push({
      matchId: g.matchId,
      assetVersion: 1,
      winner,
      reason,
      first: (g.first + g.records.length) % 2,
      seconds: Math.floor((now - g.started) / 1000),
      fleets: g.fleets,
      shots: g.shots,
      gear: g.gear,
      coins: g.shots.map((s) => sunk(s).length * config.sink),
    });
  }
  g.paused = 0;
  g.votes = [];
  if (!whole && played && g.score[winner] < Math.ceil(g.format / 2)) {
    g.phase = 'between';
    g.deadline = g.players[1].bot ? 0 : now + 15000;
  } else {
    g.phase = winner == null ? 'cancelled' : 'finished';
    g.winner = winner;
    g.reason = reason;
    g.deadline = g.players[1]?.bot ? 0 : now + 30000;
  }
}
function leave(g, i, now, reason) {
  end(g, g.phase === 'playing' || g.records.length ? 1 - i : null, reason, now, true);
}
function fire(g, i, targets, now) {
  check(g.side === i, 'Chưa đến lượt bạn');
  const shots = g.shots[i];
  const volley = resolve(g.fleets[1 - i], shots, targets, count(g, i), g.rule);
  shots.push(...volley.map((s) => ({ ...s, turn: g.turn })));
  g.miss[i] = 0;
  if (sunk(shots).length === 5) end(g, i, 'Đã đánh chìm cả hạm đội', now);
  else {
    const keepTurn = g.version >= 3 && volley.some((shot) => shot.result !== 'MISS');
    turn(g, keepTurn ? i : 1 - i, now);
  }
}
export function action(g, i, b, now) {
  check(b.matchId === g.matchId, 'Ván đã thay đổi');
  const phase = g.phase;
  if (phase === 'finished' || phase === 'cancelled') {
    check(
      b.op === 'again' && g.players.length === 2 && (!g.deadline || now < g.deadline),
      'Trận đã kết thúc',
    );
    g.votes[i] = true;
    if (g.players[1].bot || g.votes[1 - i])
      return series(
        g.code,
        g.players,
        g,
        now,
        g.first == null ? null : 1 - ((g.first + Math.max(0, g.records.length - 1)) % 2),
      );
  } else if (b.op === 'leave') leave(g, i, now, 'Rời trận');
  else if (phase === 'between' && b.op === 'next') {
    g.votes[i] = true;
    if (g.players[1].bot || g.votes[1 - i]) place(g, now);
  } else {
    check(!g.paused, 'Đang chờ kết nối lại');
    if (phase === 'placing' && ['save', 'ready'].includes(b.op)) {
      check(!g.ready[i] && b.draft === g.draft[i], 'Đội hình đã khóa hoặc thay đổi');
      g.fleets[i] = validate(b.fleet, b.op === 'ready');
      g.draft[i]++;
      g.ready[i] = b.op === 'ready';
      if (g.ready.every(Boolean)) start(g, now);
    } else {
      check(phase === 'playing' && b.turn === g.turn, 'Lượt đã kết thúc');
      if (b.op === 'giveup') end(g, 1 - i, 'Đầu hàng', now);
      else {
        check(b.op === 'fire', 'Lệnh không hợp lệ');
        fire(g, i, b.targets, now);
      }
    }
  }
  g.seq++;
  return g;
}
// Heartbeats use server time. Freeze at the first missed lease, charging each absent seat separately.
export function tick(g, now) {
  const { phase, deadline } = g;
  if (['finished', 'cancelled'].includes(phase)) return;
  if (['playing', 'placing'].includes(phase) && !g.players[1].bot) {
    g.players.forEach((p, i) => {
      if (!g.offline[i] && now >= p.seen + 6000 && (g.paused || p.seen + 6000 < deadline)) {
        g.offline[i] = p.seen + 6000;
        g.paused = Math.min(g.paused || Infinity, g.offline[i]);
        g.seq++;
      }
    });
    if (g.paused) {
      const expired = g.offline.map((t, i) => !!t && now - t >= g.budget[i]);
      if (expired.every(Boolean)) end(g, null, 'Hai bên mất kết nối', now, true);
      else if (expired.some(Boolean) && !g.offline.every(Boolean))
        leave(g, expired.indexOf(true), now, 'Mất kết nối');
      else return;
      g.seq++;
      return;
    }
  }
  if (!deadline || now < deadline) return;
  if (phase === 'waiting') end(g, null, 'Mã phòng hết hạn', now, true);
  if (phase === 'between') place(g, now);
  if (phase === 'placing') {
    g.fleets = g.fleets.map((f, i) => (g.ready[i] ? f : randomFleet(Math.random, f)));
    g.ready = [true, true];
    start(g, now);
  }
  if (phase === 'playing') {
    if (g.players[1].bot) fire(g, 1, aim(g.shots[1], count(g, 1), g.level), now);
    else if (++g.miss[g.side] >= 2) end(g, 1 - g.side, 'Hết giờ hai lượt', now);
    else turn(g, 1 - g.side, now);
  }
  g.seq++;
}
export function connect(g, i, now) {
  g.players[i].seen = now;
  if (!g.paused || !g.offline[i]) return;
  g.budget[i] = Math.max(0, g.budget[i] - now + g.offline[i]);
  g.offline[i] = 0;
  if (!g.offline.some(Boolean)) {
    g.deadline += now - g.paused;
    g.paused = 0;
  }
  g.seq++;
}
export function view(g, i) {
  const {
    code,
    phase,
    rule,
    level,
    format,
    seriesId,
    matchId,
    score,
    seq,
    turn,
    side,
    ready,
    deadline,
    reason,
    winner,
    stake,
    gear,
    votes,
    records,
  } = g;
  const active = ['playing', 'placing'].includes(phase);
  return {
    code,
    phase,
    rule,
    level,
    format,
    seriesId,
    matchId,
    score,
    seq,
    turn,
    side,
    ready,
    deadline,
    reason,
    winner,
    stake,
    gear,
    votes,
    records,
    me: i,
    players: g.players.map(({ name, bot }) => ({ name, bot })),
    ...(active && {
      paused: g.paused,
      offline: g.offline,
      budget: g.budget,
      fleet: g.fleets[i],
      draft: g.draft[i],
      shots: g.shots,
      quota: count(g, i),
    }),
  };
}
