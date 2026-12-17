import test from 'node:test';
import assert from 'node:assert/strict';
import { localMerit } from '../scripts/local-merit.mjs';
import { localServer } from '../scripts/local-server.mjs';
import { dispatch } from '../src/bank-store.js';
import {
  types,
  body,
  rotateShip,
  validate,
  randomFleet,
  resolve,
  sunk,
  quota,
  aim,
  rules,
  quote,
  validStake,
} from '../mebi-battleship/rules.js';
import { series, action, tick, view, connect } from '../mebi-battleship/game.js';
import { catalog } from '../mebi-battleship/catalog.js';
import { Harbor } from '../mebi-battleship/server.js';
import { DatabaseSync } from 'node:sqlite';

const fleet = types.map((type, i) => ({ type, at: [0, 9, 22, 56, 98][i], step: [1, 10, 1, 10, 1][i] }));
const seed = (n) => () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const options = { format: 3, rule: 'classic', level: 1 };
function start(format = 3, rule = 'classic') {
  const players = [0, 1].map((id) => ({ id, seen: 1000, gear: [0, 0, 0, 0, 0, 0] }));
  const g = series('TEST', players, { ...options, rule, format }, 1000, 0);
  ready(g);
  return g;
}
function ready(g) {
  for (const i of [0, 1]) action(g, i, { matchId: g.matchId, op: 'ready', draft: 0, fleet }, 1100);
}
const command = (g, i, op, targets) => action(g, i, { op, targets, matchId: g.matchId, turn: g.turn }, 1200);
test('1000 reproducible fleets, overlap, edge, duplicate and direction', () => {
  for (let n = 0; n < 1000; n++) assert.equal(validate(randomFleet(seed(n))).flatMap(body).length, 17);
  for (const invalid of [{ at: 8 }, { step: 11 }, { at: 22 }, { type: types[1] }, { at: -1 }]) {
    assert.throws(() => validate([{ ...fleet[0], ...invalid }, ...fleet.slice(1)]));
  }
  assert.throws(() => validate(fleet.slice(1)));
  validate([{ ...fleet[0], at: 10 }, ...fleet.slice(1)]);
});
test('four clockwise turns preserve the pivot and restore each hull exactly', () => {
  for (const type of types) {
    const size = body({ type, at: 0, step: 1 }).length;
    const start = { type, at: 44 - Math.floor((size - 1) / 2), step: 1 };
    let ship = start;
    for (const step of [10, -1, -10, 1]) {
      ship = rotateShip(ship);
      assert.equal(ship.step, step);
      const line = body(ship).sort((a, b) => a - b);
      assert.equal(line[Math.floor((size - 1) / 2)], 44);
      if (step === -1) assert.deepEqual(body(ship), body(start).reverse());
      assert.deepEqual(validate([ship], false), [ship]);
    }
    assert.deepEqual(ship, start);
  }
});
test('rotation rejects edges and collisions without moving the original ship', () => {
  const carrier = { type: 'CARRIER', at: 42, step: 1 };
  assert.throws(() => rotateShip({ ...carrier, at: 0 }), /mép biển/);
  assert.throws(() => rotateShip({ ...carrier, at: 20, step: 10 }), /mép biển/);
  assert.throws(() => body({ ...carrier, at: 40, step: -1 }), /mép biển/);
  assert.throws(() => body({ ...carrier, at: 24, step: -10 }), /mép biển/);
  const blocker = { type: 'DESTROYER', at: 24, step: 1 };
  assert.throws(() => validate([rotateShip(carrier), blocker], false), /đã có tàu/);
  assert.deepEqual(body(carrier), [42, 43, 44, 45, 46]);
});
test('classic keeps the shooter after hits and sinks, passes on misses and stops at victory', () => {
  const g = start(1);
  assert.throws(() => ready(g));
  const shots = resolve(fleet, [], [10, 98, 99], 3, 'classic');
  assert.deepEqual(
    shots.map((s) => s.result),
    ['MISS', 'HIT', 'SUNK'],
  );
  assert.deepEqual(shots[2].line, [98, 99]);
  assert.equal(shots[1].type, 'DESTROYER');
  command(g, 0, 'fire', [33]);
  assert.equal(g.side, 1);
  command(g, 1, 'fire', [33]);
  assert.equal(g.side, 0);
  for (const at of fleet.flatMap(body)) {
    const turn = g.turn;
    command(g, 0, 'fire', [at]);
    assert.equal(g.side, 0);
    assert.equal(g.turn, turn + Number(g.phase === 'playing'));
  }
  assert.equal(g.phase, 'finished');
  assert.equal(g.records[0].coins[0], 50);
  assert.equal(g.bonus, undefined);
  assert.throws(() => command(g, 0, 'fire', [33]));
  assert.deepEqual(g.score, [1, 0]);
});
test('Salvo keeps one fresh turn for a mixed volley, then passes after all misses', () => {
  for (const rule of ['salvo', 'secret']) {
    const g = start(1, rule);
    command(g, 0, 'fire', [98, 99, 10, 11, 12]);
    assert.equal(g.side, 0);
    assert.equal(g.turn, 2);
    assert.equal(g.deadline, 61200);
    assert.throws(() => command(g, 1, 'fire', [10, 11, 12, 13]), /Chưa đến lượt/);
    command(g, 0, 'fire', [0, 13, 14, 15, 16]);
    assert.equal(g.side, 0);
    command(g, 0, 'fire', [40, 41, 42, 43, 44]);
    assert.equal(g.side, 1);
    assert.equal(view(g, 1).quota, 4);
  }
});
test('a bot hit schedules another shot and existing v2 series keep their original turn rules', () => {
  const g = start(1);
  g.players[1].bot = true;
  // Leave the bot only two untried cells, both on the remaining destroyer.
  g.shots[1] = resolve(fleet, [], Array.from({ length: 98 }, (_, i) => i), 98, 'classic');
  command(g, 0, 'fire', [33]);
  const due = g.deadline;
  tick(g, due);
  assert.equal(g.side, 1);
  assert.equal(g.shots[1].at(-1).result, 'HIT');
  assert.ok(g.deadline > due);
  tick(g, g.deadline);
  assert.equal(g.winner, 1);
  const legacy = start(1);
  legacy.version = 2;
  command(legacy, 0, 'fire', [0]);
  assert.equal(legacy.side, 1);
});
test('Salvo is atomic, resolves two sinks, secret hits have no identifying properties', () => {
  const f = validate([
    ...fleet.slice(0, 2),
    { type: types[2], at: 71, step: 1 },
    fleet[3],
    { type: types[4], at: 32, step: 10 },
  ]);
  const first = resolve(f, [], [42, 52, 62, 72, 82], 5, 'secret');
  assert.deepEqual(
    first.map((s) => s.result),
    ['HIT', 'MISS', 'MISS', 'HIT', 'MISS'],
  );
  assert.deepEqual(first[3], { at: 72, result: 'HIT' });
  assert.equal(quota('secret', [], first), 5);
  const second = resolve(f, first, [32, 71, 73, 11, 12], 5, 'secret');
  assert.deepEqual(second[0], { at: 32, type: 'DESTROYER', result: 'SUNK' });
  assert.equal(sunk(second).length, 2);
  assert.equal(quota('secret', [], second), 3);
  assert.equal(quota('salvo', Array(98), second), 2);
  const g = start(1, 'salvo');
  for (const targets of [[0, 1, 2, 3, 100], [0, 0, 2, 3, 4], [0]])
    assert.throws(() => command(g, 0, 'fire', targets));
  assert.equal(g.shots[0].length, 0);
});
test('three difficulties × three rules × 20 seeds finish with unique targets and public observations', () => {
  for (const level of [0, 1, 2])
    for (const rule of Object.keys(rules))
      for (let n = 1; n <= 20; n++) {
        const rng = seed(n),
          hidden = randomFleet(rng),
          shots = [];
        while (shots.length < 100 && sunk(shots).length < 5) {
          const count = quota(rule, shots, []);
          const targets = aim(shots, count, level, rng);
          shots.push(...resolve(hidden, shots, targets, count, rule));
        }
        assert.equal(sunk(shots).length, 5);
        assert.equal(new Set(shots.map((s) => s.at)).size, shots.length);
      }
});
test('BO3 rotates first player, resets the board, ends 2–0 or 2–1, hides live boards', () => {
  for (const losers of [
    [1, 1],
    [1, 0, 1],
  ]) {
    const g = start();
    for (const [n, i] of losers.entries()) {
      assert.equal(g.side, n % 2);
      assert.deepEqual(g.shots, [[], []]);
      assert.equal(view(g, 0).fleets, undefined);
      command(g, g.side, 'fire', [33]);
      command(g, i, 'giveup');
      if (n < losers.length - 1) {
        assert.equal(g.phase, 'between');
        command(g, 0, 'next');
        command(g, 1, 'next');
        ready(g);
      }
    }
    assert.equal(g.phase, 'finished');
    assert.equal(g.records.length, losers.length);
    assert.equal(g.winner, 0);
    assert.equal(g.bonus, undefined);
  }
});
test('deadline, two consecutive skips, offline budget, resume and cancellation', () => {
  const g = start(1);
  for (let turn = 1; turn <= 3; turn++) {
    g.players.forEach((p) => (p.seen = g.deadline));
    tick(g, g.deadline);
    if (turn === 1) assert.equal(g.side, 1);
  }
  assert.equal(g.winner, 1);
  assert.equal(g.bonus, undefined);
  const other = start();
  connect(other, 0, 8000);
  tick(other, 8000);
  assert.equal(other.paused, 7000);
  connect(other, 1, 10000);
  assert.equal(other.budget[1], 57000);
  assert.equal(other.deadline, 34100);
  tick(other, 18000);
  tick(other, 80000);
  assert.equal(other.phase, 'cancelled');
});
test('BO3 maximum payouts, lost wallet response and outbox retry after restart', async (t) => {
  const db = new DatabaseSync(':memory:');
  const storage = {
    sql: {
      exec(q, ...args) {
        const rows = db.prepare(q).all(...args);
        return { toArray: () => rows };
      },
    },
    transactionSync(fn) {
      db.exec('BEGIN');
      try {
        const ret = fn();
        db.exec('COMMIT');
        return ret;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  const env = localMerit();
  t.after(() => {
    env.close();
    db.close();
  });
  const g = start();
  g.players[0].id = 'host';
  g.players[1].id = 'guest';
  const harbor = new Harbor(storage, env);
  for (let n = 0; n < 3; n++) {
    const first = g.side;
    const targets = fleet.flatMap(body);
    for (const at of targets.slice(0, -1)) command(g, first, 'fire', [at]);
    command(g, first, 'fire', [33]);
    for (const at of targets.slice(0, -1)) command(g, 1 - first, 'fire', [at]);
    command(g, 1 - first, 'fire', [33]);
    command(g, first, 'fire', [targets.at(-1)]);
    storage.transactionSync(() => harbor.save(g, Date.now()));
    if (n < 2) {
      command(g, 0, 'next');
      command(g, 1, 'next');
      ready(g);
    }
  }
  const stub = env.MERIT.get('host');
  const fetch = stub.fetch.bind(stub);
  stub.fetch = async (request) => {
    await fetch(request);
    stub.fetch = fetch;
    throw Error('simulated response loss');
  };
  await harbor.flush();
  assert.ok(harbor.render(g, 0).payments.some((p) => p.net == null));
  db.exec('UPDATE dock SET due=1 WHERE due IS NOT NULL');
  const restarted = new Harbor(storage, env);
  await restarted.flush();
  await restarted.flush();
  for (const [i, total] of [140, 130].entries()) {
    assert.equal(
      restarted.render(g, i).payments.reduce((sum, p) => sum + p.net, 0),
      total,
    );
    const wallet = env.MERIT.get(g.players[i].id);
    assert.equal(wallet.balanceData().balance, total);
  }
});
test('naval purchases, replayed receipts, inventory and bank migration are atomic', async (t) => {
  const env = localMerit();
  t.after(() => env.close());
  env.MEBI_BANK_ENABLED = '1';
  const stub = env.MERIT.get('test-user');
  const call = async (b) =>
    (
      await stub.fetch(new Request('https://internal/naval', { method: 'POST', body: JSON.stringify(b) }))
    ).json();
  assert.equal(catalog.length, 14);
  const buy = { op: 'buy', sku: 'skin1', id: 'purchase1', version: 1 };
  await call({ op: 'reward', amount: 299, key: 'naval:test' });
  assert.ok((await call(buy)).error);
  await call({ op: 'reward', amount: 1, key: 'naval:test2' });
  assert.ok((await call({ ...buy, version: 2 })).error);
  const results = await Promise.all([call(buy), call({ ...buy, id: 'purchase2' })]);
  assert.equal(results.filter((r) => r.balance === 0).length, 1);
  assert.ok((await call({ op: 'equip', gear: [1, 1, 1, 1, 1, 1] })).error);
  const gear = [1, 0, 0, 1, 1, 0];
  await call({ op: 'equip', gear });
  const migration = await stub.fetch(
    new Request('https://internal/bank/overview', {
      method: 'POST',
      headers: { 'X-Bank-Method': 'GET' },
      body: '{}',
    }),
  );
  assert.equal(migration.status, 200);
  assert.deepEqual((await call(buy)).gear, gear);
  await call({ op: 'reward', amount: 299, key: 'naval:test' });
  assert.equal((await call({ op: 'home' })).balance, 0);
});
test('Mebi Bank debits both or neither, credits the full commission once and refunds cancelled pots', async (t) => {
  const env = localMerit();
  t.after(() => env.close());
  env.MEBI_BANK_ENABLED = '1';
  for (const value of [0, -1, 1.5, '10', Number.MAX_SAFE_INTEGER]) assert.equal(validStake(value), false);
  assert.deepEqual(quote(12), { pot: 24, fee: 5, prize: 19 });
  const sources = ['north', 'south'];
  const overview = async (source) =>
    (
      await env.MERIT.get(source).fetch(
        new Request('https://merit.internal/bank/overview', {
          method: 'POST',
          headers: { 'X-Bank-Method': 'GET' },
          body: '{}',
        }),
      )
    ).json();
  const admin = async () =>
    (await dispatch(env, { actor: { name: 'test', permissions: ['view'] }, path: 'admin', body: {} })).json();
  const bank = (body) => dispatch(env, { path: 'naval-wager', body });
  const hold = (key, stake) => bank({ action: 'hold', key, sources, stake });
  const close = (key, winner) => bank({ action: 'close', key, winner });
  for (const [i, id] of sources.entries()) {
    env.MERIT.get(id).ctx.storage.sql.exec('UPDATE merit_balance SET balance=? WHERE id=1', i ? 100 : 150);
    await overview(id);
  }
  const initial = (await admin()).fund;
  assert.equal((await hold('poor', 101)).ok, false);
  assert.equal((await overview('north')).balance, 150);
  assert.ok((await hold('cancel', 100)).ok);
  assert.equal((await overview('north')).balance, 50);
  await close('cancel', null);
  await close('cancel', null);
  assert.equal((await overview('north')).balance, 150);
  assert.equal((await overview('north')).transferable, 0);
  assert.equal((await admin()).fund.cash, initial.cash);
  assert.ok((await hold('battle', 100)).ok);
  assert.equal((await hold('battle', 100)).ok, false);
  for (let i = 0; i < 2; i++) assert.deepEqual(await (await close('battle', 1)).json(), { net: [0, 160] });
  assert.equal((await close('battle', 0)).ok, false);
  assert.equal((await overview('north')).balance, 50);
  assert.equal((await overview('south')).balance, 160);
  const { fund, rows } = await admin();
  assert.equal(fund.cash, initial.cash + 40);
  assert.equal(fund.fees, initial.fees + 40);
  assert.equal(rows.filter((r) => r.reference === 'naval:fee:battle').length, 1);
});
test('HTTP two seats, stale tab, competing joins, private resume, rewards and replay', async (t) => {
  const app = localServer(() => '<p>test</p>');
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const url = 'http://127.0.0.1:' + app.server.address().port + '/__game/mebi-battleship/api';
  function client() {
    let cookie = '';
    return async (op, params = {}) => {
      if (!cookie) {
        const seed = await fetch(new URL('/api/merit', url), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ delta: 300, legacyImport: true }),
        });
        cookie = seed.headers.get('set-cookie').split(';')[0];
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, id: crypto.randomUUID(), tab: 'abc', ...params }),
      });
      cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
      return res.json();
    };
  }
  const a = client(),
    b = client(),
    c = client();
  const {
    game: { seriesId, code },
  } = await a('create', { ...options, rule: 'secret', format: 1, stake: 100 });
  assert.ok((await a('join', { code })).error);
  assert.equal((await b('preview', { code: code.toLowerCase() })).preview.rule, 'secret');
  assert.equal((await a('home')).bag.balance, 300);
  assert.ok((await b('join', { code, stake: 50 })).error);
  const join = await Promise.all([b('join', { code, stake: 100 }), c('join', { code, stake: 100 })]);
  assert.equal(join.filter((r) => r.game).length, 1, JSON.stringify(join));
  const players = [a, join[0].game ? b : c];
  const spectator = players[1] === b ? c : b;
  for (const player of players) assert.equal((await player('home')).bag.balance, 200);
  assert.equal((await spectator('home')).bag.balance, 300);
  assert.ok((await spectator('resume', { seriesId })).error);
  const matchId = join.find((r) => r.game).game.matchId;
  const ids = { seriesId, matchId };
  assert.ok((await a('replay', ids)).error);
  await a('ready', { ...ids, draft: 0, fleet });
  const { game } = await players[1]('ready', { ...ids, draft: 0, fleet });
  const shooter = players[game.side],
    target = players[1 - game.side];
  const fire = { ...ids, turn: 1, id: crypto.randomUUID(), targets: [0, 98, 99, 20, 21] };
  const first = (await shooter('fire', fire)).game;
  assert.equal(first.side, game.side);
  assert.equal(first.turn, 2);
  assert.deepEqual(first.shots[game.side][0], { at: 0, result: 'HIT', turn: 1 });
  assert.equal(first.fleets, undefined);
  assert.deepEqual((await shooter('fire', fire)).game.shots, first.shots);
  assert.ok((await shooter('fire', { ...fire, targets: [0] })).error);
  const state = await target('resume', { ...ids, tab: 'new' });
  assert.equal(state.game.fleets, undefined);
  assert.ok((await target('poll', ids)).error);
  const end = await target('giveup', { ...ids, tab: 'new', turn: 2 });
  assert.equal(end.game.winner, game.side);
  assert.equal((await shooter('home')).bag.balance, 370);
  assert.equal((await target('home')).bag.balance, 200);
  assert.equal((await shooter('replay', ids)).game.records[0].fleets.length, 2);
  assert.equal((await shooter('home')).bag.balance, 370);
  const again = await shooter('again', { ...ids, stake: 100 });
  assert.equal(again.game.seriesId, seriesId);
  const newGame = (await target('again', { ...ids, tab: 'new', stake: 100 })).game;
  assert.equal((await shooter('home')).bag.balance, 270);
  await shooter('leave', { seriesId: newGame.seriesId, matchId: newGame.matchId });
  assert.equal((await shooter('home')).bag.balance, 370);
  assert.equal((await target('home')).bag.balance, 200);
});
