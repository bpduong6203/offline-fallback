import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { fishing, fishingTransaction } from '../mebi-fishing/service.js';
import { createPeers } from '../mebi-fishing/peers.js';
import { advance, cast, hook, migration, roll, rollShine, step, record } from '../mebi-fishing/engine.js';
import { config, baits, rods, fish, skins, shines, shinePool, exhibit, rankOdds } from '../mebi-fishing/catalog.js';
import { localMerit } from '../scripts/local-merit.mjs';
import { fishingApi } from '../mebi-fishing/api.js';
import { HUB } from '../src/bank-store.js';
import { MebiMeritProfile } from '../src/mebi-merit-room.js';

function setup(t, optimized = false) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const sql = {
    exec(q, ...args) {
      if (!args.length && !q.startsWith('SELECT')) {
        db.exec(q);
        return;
      }
      const rows = db.prepare(q).all(...args);
      return { toArray: () => rows };
    },
  };
  db.exec('CREATE TABLE wallet(id TEXT PRIMARY KEY,n INTEGER)');
  const wallet = {
    balance: (id) => db.prepare('SELECT n FROM wallet WHERE id=?').get(id)?.n || 0,
    change(id, delta) {
      const n = wallet.balance(id) + delta;
      if (n < 0) throw Error('Insufficient');
      db.prepare('INSERT OR REPLACE INTO wallet VALUES(?,?)').run(id, n);
      return delta;
    },
  };
  let time = 1000000;
  const presence = new Map();
  const storage = { sql, transactionSync(fn) {
    db.exec('BEGIN');
    try {
      const out = fn();
      db.exec('COMMIT');
      return out;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } };
  const client = (id, tab = 'main') => {
    let seat;
    return (op, b = {}) => {
      const body = { op, tab, seat, key: crypto.randomUUID(), ...b };
      const out = optimized
        ? fishingTransaction(storage, id, body, time, wallet, presence)
        : storage.transactionSync(() => fishing(sql, id, body, time, wallet));
      seat = out.room?.me;
      return out;
    };
  };
  return { client, db, wallet, presence, go: (ms) => (time += ms), time: () => time };
}
const room = { title: 'Hồ nhà', zone: 0, size: 4, public: true };
const point = [0.2, 0.4];
test('four idle seats checkpoint heartbeat together and watcher polls do not write', t => {
  const { client, db, go } = setup(t, true);
  const [a, ...guests] = ['a', 'b', 'c', 'd'].map(id => client(id));
  const { code } = a('create', room).room;
  for (const guest of guests) guest('join', { code, zone: 0 });
  const tabs = [a, ...guests];
  const changes = () => db.prepare('SELECT total_changes() AS n').get().n;
  const before = changes();
  for (let i = 0; i < 60; i++) {
    go(160);
    assert(tabs[i % 4]('poll').room.people.every(m => !m.away));
  }
  assert.equal(changes() - before, 4);
  const checkpoint = changes();
  assert.equal(client('a', 'watch')('poll').room.watch, true);
  assert.equal(changes(), checkpoint);
  a('cast', { point });
  assert.equal(JSON.parse(db.prepare('SELECT data FROM fish_rooms WHERE code=?').get(code).data).people[0].cast.phase, 'CASTING');
});

test('evicting idle presence between checkpoints preserves seats and later expires inactive seats', t => {
  const { client, go, presence } = setup(t, true);
  const a = client('a'), b = client('b');
  const { code } = a('create', room).room;
  const key = b('join', { code, zone: 0 }).room.me;
  go(700); a('poll'); b('poll');
  go(700); a('poll'); b('poll');
  go(1300);
  presence.clear();
  const guest = reply => reply.room.people.find(m => m.key === key);
  assert.equal(guest(a('poll')).away, false);
  assert.equal(guest(b('poll')).away, false);
  go(2400);
  assert.equal(guest(a('poll')).away, false);
  go(110);
  assert.equal(guest(a('poll')).away, true);
  assert.equal(b('resume').room.me, key);
});
test('peer packets affect presentation only and stale inputs are ignored', (t) => {
  const original = globalThis.RTCPeerConnection;
  const channel = { label: 'fishing-v1', readyState: 'open' };
  globalThis.RTCPeerConnection = class {
    connectionState = 'connected';
    createDataChannel() { return channel; }
    async setLocalDescription() {}
    close() { channel.readyState = 'closed'; }
  };
  t.after(() => {
    if (original) globalThis.RTCPeerConnection = original;
    else delete globalThis.RTCPeerConnection;
  });
  const peers = createPeers(() => '12345678');
  peers.packet('a');
  const player = Object.freeze({ key: 'b', phase: 'REELING', held: false });
  const room = { me: 'a', people: [player] };
  peers.sync(room, { peers: [{ key: 'b', session: '22222222' }], mail: [] });
  assert.equal(peers.count(), 1);
  channel.onmessage({ data: JSON.stringify({ seq: 3, held: true, signal: 1, reward: 900, phase: 'IDLE' }) });
  channel.onmessage({ data: JSON.stringify({ seq: 2, held: false }) });
  const drawn = peers.display(player, 1000);
  assert.equal(drawn.held, true);
  assert.equal(drawn.signal.value, 1);
  assert.equal(drawn.phase, 'REELING');
  assert.equal(drawn.reward, undefined);
  assert.equal(player.held, false);
  peers.sync({ ...room, watch: true });
  assert.equal(peers.count(), 0);
  assert.equal(peers.display(player, 1000), player);
});
test('signaling is private to active seats, expires and cannot grant rewards', (t) => {
  const { client, go, db } = setup(t, true);
  const host = client('a'), guest = client('b'), watch = client('b', 'other');
  const { code, me } = host('create', room).room;
  const to = guest('join', { code, zone: 0 }).room.me;
  const a = { v: 1, session: '11111111' }, b = { v: 1, session: '22222222' };
  const packet = { ...a, to, dest: b.session, round: '12345678', from: to,
    sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n', reward: 999 };
  guest('poll', { net: b });
  const reply = host('poll', { net: packet, reward: 999 });
  assert.equal(reply.balance, 0);
  assert.deepEqual(reply.net.peers, [{ key: to, session: b.session }]);
  assert.equal(watch('poll', { net: b, seat: to }).net, undefined);
  assert.ok(!JSON.stringify(client('c')('preview', { code })).includes('webrtc-datachannel'));
  const mail = guest('poll', { net: b }).net.mail;
  assert.equal(mail.length, 1);
  assert.equal(mail[0].from, me);
  assert.equal(mail[0].reward, undefined);
  assert.deepEqual(guest('poll', { net: b }).net.mail, []);
  host('poll', { net: { ...packet, dest: '00000000' } });
  assert.deepEqual(guest('poll', { net: b }).net.mail, []);
  host('poll', { net: packet });
  go(13000);
  assert.deepEqual(guest('poll', { net: b }).net.mail, []);
  assert.equal(db.prepare("SELECT count(*) AS n FROM fish_log WHERE kind='FISHING_CATCH_REWARD'").get().n, 0);
});
function changeCast(db, code, id, change) {
  const data = JSON.parse(db.prepare('SELECT data FROM fish_rooms WHERE code=?').get(code).data);
  change(data.people.find((m) => m.id === id).cast);
  db.prepare('UPDATE fish_rooms SET data=? WHERE code=?').run(JSON.stringify(data), code);
}
test('private V2 inputs, last bait, reconnect and lost track without payout', (t) => {
  const { client, db, wallet, go, time } = setup(t);
  const a = client('a'), b = client('b');
  const code = a('create', room).room.code;
  b('join', { code, zone: 0 });
  const stored = JSON.parse(db.prepare('SELECT data FROM fish_players WHERE id=?').get('a').data);
  stored.stock[0] = 1;
  db.prepare('UPDATE fish_players SET data=? WHERE id=?').run(JSON.stringify(stored), 'a');
  const cast = player(a('cast', { point })).castKey;
  go(600);
  assert.equal(a('poll').profile.stock[0], 0);
  changeCast(db, code, 'a', (s) => hook(s, time()));
  go(2000);
  const ready = time();
  const packet = { cast, ready, edges: [{ seq: 1, held: true, tick: 0 }, { seq: 2, held: false, tick: 0 }] };
  const state = player(a('input', packet)).reelSnapshot;
  assert.deepEqual(state.edges.map(e => e.tick), [0, 1]);
  assert.equal(player(a('input', packet)).reelSnapshot.edges.length, 2);
  assert.throws(() => b('input', packet));
  assert(!b('poll').room.people.some(m => m.reelSnapshot));
  go(10000);
  const back = player(a('input', { cast, ready, held: true, seq: 3 })).reelSnapshot;
  assert.equal(back.castId, cast);
  assert.equal(back.held, false);
  assert.equal(back.ready, ready + 7500);
  assert.equal(back.tick, 141);
  changeCast(db, code, 'a', (s) => Object.assign(s.reel, { f: 0.9, y: 0.12, p: 0.01 }));
  go(200);
  const out = a('poll');
  assert.equal(player(out).result.reason, 'lostTrack');
  assert.equal(out.profile.stock[0], 0);
  assert.equal(wallet.balance('a'), 0);
  assert.deepEqual(out.profile.book, {});
  go(1600);
  assert.throws(() => a('cast', { point }), /BAIT_EMPTY/);
});
test('rooms of each size admit only one player per remaining seat', (t) => {
  const { client } = setup(t);
  for (const size of [1, 2, 3, 4]) {
    const host = client('host' + size);
    const code = host('create', { ...room, size }).room.code;
    for (let i = 1; i < size; i++) client(code + i)('join', { code, zone: 0 });
    assert.throws(() => client('extra')('join', { code, zone: 0 }), /đầy/);
    const { people } = host('poll').room;
    assert.equal(new Set(people.map((m) => m.key)).size, size);
    assert.equal(host('challenge').room.task.goal, size * 3);
  }
});

test('lighthouse requires every starting angler and excludes late joiners', (t) => {
  const { client, db, go, time } = setup(t),
    a = client('a'),
    b = client('b'),
    late = client('late');
  const code = a('create', room).room.code;
  b('join', { code, zone: 0 });
  assert.equal(a('challenge').room.task.goal, 6);
  late('join', { code, zone: 0 });
  function land(id, send) {
    send('cast', { point });
    go(600);
    send('poll');
    changeCast(db, code, id, (cast) => {
      hook(cast, time());
      cast.last = cast.ready = time();
      cast.reel.p = 99.99;
    });
    go(200);
    const result = send('poll');
    go(1501);
    a('poll');
    b('poll');
    return result.room.task;
  }
  for (let n = 0; n < 6; n++) {
    const task = land('a', a);
    assert.equal(task.progress, n + 1);
    assert.ok(!task.done);
  }
  const task = land('b', b);
  assert.ok(task.done);
  assert.equal(a('poll').profile.frame, task.done);
  assert.equal(b('poll').profile.record, task.done - task.start);
  assert.ok(!late('poll').profile.frame);
});
test('invalid cast after splash refunds the consumed bait exactly once', (t) => {
  const { client, db, go, wallet } = setup(t),
    a = client('a');
  const code = a('create', room).room.code;
  a('cast', { point });
  go(600);
  assert.equal(a('poll').profile.stock[0], 49);
  changeCast(db, code, 'a', (cast) => (cast.fish = null));
  go(50);
  assert.equal(a('poll').profile.last.reason, 'fault');
  assert.equal(a('poll').profile.stock[0], 50);
  assert.equal(wallet.balance('a'), 0);
});
const player = (s) => s.room.people.find((x) => x.key === s.room.me);
test('rod gates apply in all zones with every bait and preserve the unlocked weights', () => {
  const caps = [0, 1, 1, 2, 2, 2, 3, 3, 3, 4];
  for (const { level } of rods) {
    const cap = caps[level - 1];
    for (const [bait, item] of baits.entries()) {
      const odds = rankOdds(bait, level);
      assert.equal(odds.length, cap + 1);
      assert.ok(Math.abs(odds.reduce((a, b) => a + b, 0) - 100) < 1e-9);
      for (let zone = 0; zone < 6; zone++) {
        let start = 0;
        for (const [rank, pct] of odds.entries()) {
          assert.ok(Math.abs(pct / odds[0] - item.odds[rank] / item.odds[0]) < 1e-9);
          const f = roll(zone, bait, 0, level, false, () => (start + pct / 2) / 100);
          assert.equal(f.rank, rank);
          start += pct;
        }
        assert.equal(roll(zone, bait, 0, level, false, () => 1 - Number.EPSILON).rank, cap);
      }
    }
  }
});
test('rod is fixed at cast time, including for shiny fish and pre-update casts', () => {
  for (const old of [false, true]) {
    const p = { level: 1, skin: 0, bait: 3, stock: [0, 0, 0, 2], tried: true };
    const a = cast(p, 2, point, 0);
    if (old) a.version = 2;
    a.draws.fill(0.9999);
    p.level = 10;
    advance(a, p, 600);
    assert.equal(a.fish.rank, old ? 4 : 0);
    assert.equal(a.fish.shine, 6);
    assert.equal(p.stock[3], 1);
  }
});
test('fish catalog, bait distribution, migration windows and weight extremes', () => {
  assert.equal(fish.length, 90);
  assert.equal(new Set(fish.map((f) => f.name)).size, 90);
  assert.equal(rods.length, 10);
  assert.equal(skins.length, 13);
  for (let z = 0; z < 6; z++) {
    assert.deepEqual(
      fish.filter((f) => f.zone === z).map((f) => f.rank),
      [0, 0, 0, 1, 1, 2, 3, 4, 0, 0, 1, 2, 2, 3, 4],
    );
    assert.equal(migration(z, 90000), null);
    assert.deepEqual(migration(z, 0), migration(z, 89999));
  }
  let seed = 17;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const [i, b] of baits.entries()) {
    assert.equal(
      b.odds.reduce((a, b) => a + b),
      100,
    );
    const counts = [0, 0, 0, 0, 0];
    for (let j = 0; j < 25000; j++) counts[roll(0, i, 100000, 10, false, rng).rank]++;
    counts.forEach((n, k) => assert.ok(Math.abs(n / 250 - b.odds[k]) < 1.1));
  }
  assert.equal(roll(0, 0, 0, 1, false, () => 0).grams, 50);
  assert.equal(roll(5, 0, 0, 10, false, () => 0.9999999999).grams, 150000);
  let swarm = 0;
  for (let i = 0; i < 10000; i++) if (roll(0, 0, 0, 1, true, rng).id === 'F01') swarm++;
  assert.ok(Math.abs(swarm - 30000 / 7) < 200);
});
test('skin rarity boosts total shine odds by at most one percentage point', () => {
  const bonuses = [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 10, 10];
  assert.equal(skins.length, bonuses.length);
  assert.equal(shinePool, 185000);
  for (const [i, bonus] of bonuses.entries()) {
    const counts = shines.map(() => 0);
    for (let t = 0; t < shinePool; t++) counts[rollShine(i, (t + 0.5) / shinePool)]++;
    assert.equal(counts[0], (815 - bonus) * 185);
    assert.deepEqual(counts.slice(1), [100, 50, 20, 10, 4, 1].map(n => n * (185 + bonus)));
  }
});

test('only the skin equipped at cast time counts and older casts retain original odds', () => {
  const p = { level: 1, skin: 12, skins: skins.map((_, i) => i), bait: 0, stock: [3, 0, 0, 0], tried: true };
  const equipped = cast(p, 0, point, 0), legacy = cast(p, 0, point, 0);
  legacy.version = 3;
  p.skin = 0;
  const plain = cast(p, 0, point, 0);
  for (const a of [equipped, legacy, plain]) {
    a.draws = [0, 0, 0.5, 0.81, 0.5, 0];
    advance(a, p, a.water);
  }
  assert.equal(plain.fish.shine, 0);
  assert.deepEqual(plain.fish, legacy.fish);
  assert.deepEqual(equipped.fish, { ...plain.fish, shine: 1, reward: plain.fish.reward * shines[1].multiplier });
});

test('shine probabilities, reward multipliers and rarest aquarium specimen', () => {
  const counts = shines.map(() => 0);
  for (let i = 0; i < 1000; i++) {
    const draws = [0.999, 0.999, 0, (i + 0.5) / 1000];
    const caught = roll(5, 0, 100000, 10, false, () => draws.shift());
    assert.equal(caught.id, 'F90');
    assert.equal(caught.reward, [160, 320, 480, 640, 800, 1280, 1920][caught.shine]);
    counts[caught.shine]++;
  }
  assert.deepEqual(counts, [815, 100, 50, 20, 10, 4, 1]);
  const p = { book: { F01: { first: 1, at: 1, grams: 330, count: 1, zone: 0, skin: 0 } }, badges: {} };
  const add = (shine, grams, at) => record(p, { zone: 0, skin: 0, fish: { id: 'F01', shine, grams } }, at);
  add(6, 70, 2);
  add(6, 90, 3);
  add(1, 340, 4);
  add(0, 350, 5);
  assert.equal(p.book.F01.grams, 350);
  assert.equal(p.book.F01.first, 1);
  assert.deepEqual(p.book.F01.variants, { 1: 1, 6: 2 });
  assert.deepEqual(exhibit(p.book, 'F01'), { id: 'F01', shine: 6, grams: 90, at: 3 });
});
test('casts already in progress before V2 retain legacy physics', () => {
  const a = { rod: { strain: 1, pull: 1 }, strain: 11, pull: 20 };
  hook(a, 0);
  Object.assign(a, { held: true, t: 100, high: 11, p: 99.99 });
  assert.equal(step(a), 'broken');
  hook(a, 0);
  Object.assign(a, { low: 29, t: 0 });
  assert.equal(step(a), 'loose');
  hook(a, 0);
  Object.assign(a, { steps: 899 });
  assert.equal(step(a), 'timeout');
  hook(a, 0);
  Object.assign(a, { held: true, steps: 899, p: 99 });
  assert.equal(step(a), 'landed');
  hook(a, 0);
  a.held = true;
  a.input = 0;
  advance(a, {}, 550);
  assert.equal(a.held, false);
});
test('starter is unique across tabs, early cancel, last bait, refills and command retries', (t) => {
  const { client, go, wallet } = setup(t),
    a = client('a'),
    alt = client('a', 'alt');
  assert.deepEqual(a('home').profile.stock, [50, 0, 0, 0]);
  assert.equal(alt('home').profile.stock[0], 50);
  a('create', room);
  const initial = player(a('cast', { point }));
  assert.throws(() => a('cast', { point }));
  go(599);
  assert.equal(a('cancel', { cast: initial.castKey }).profile.stock[0], 50);
  go(1600);
  for (let i = 0; i < 50; i++) {
    const m = player(a('cast', { point }));
    assert.equal(m.phase, 'CASTING');
    go(600);
    assert.equal(a('poll').profile.stock[0], 49 - i);
    assert.equal(a('cancel', { cast: m.castKey }).profile.stock[0], 49 - i);
    go(1600);
  }
  assert.throws(() => a('cast', { point }), /BAIT_EMPTY/);
  a('leave');
  go(86400000);
  alt('create', room);
  assert.equal(alt('home').profile.stock[0], 0);
  const buy = { kind: 'BAIT', item: 0, qty: 1, version: config.version, key: 'request-a' };
  assert.throws(() => alt('buy', buy));
  wallet.change('a', 1);
  assert.equal(alt('buy', buy).balance, 0);
  assert.equal(alt('buy', buy).profile.stock[0], 1);
  assert.throws(() => alt('buy', { ...buy, qty: 10 }), /đã được dùng/);
  alt('cast', { point });
  go(610);
  assert.equal(alt('poll').profile.stock[0], 0);
});

test('disconnect 10/20/65 seconds, tab handoff, seat limits, privacy and host migration', (t) => {
  const { client, go } = setup(t),
    a = client('a'),
    b = client('b'),
    alt = client('a', 'other');
  const listing = a('create', room).room;
  const join = { code: listing.code, zone: 0 };
  b('join', join);
  client('c')('join', join);
  client('d')('join', join);
  assert.throws(() => client('e')('join', join), /đầy/);
  assert.throws(() => a('capacity', { size: 3 }));
  a('cast', { point });
  go(800);
  const state = b('poll').room.people[0];
  assert.equal(state.phase, 'WAITING');
  for (const field of ['castKey', 'fish', 'stock', 'grams', 'id', 'balance', 'bite'])
    assert.ok(!(field in state));
  go(10000);
  const recovered = alt('resume');
  assert.equal(recovered.profile.stock[0], 49);
  assert.equal(player(recovered).phase, 'WAITING');
  assert.equal(a('poll').room.watch, true);
  assert.throws(() => a('leave'), /chỉ được xem/);
  go(20000);
  assert.equal(player(alt('poll')).result.reason, 'lost');
  b('poll');
  for (let i = 0; i < 33; i++) {
    go(2000);
    b('poll');
  }
  const last = b('poll').room;
  assert.equal(last.owner, true);
  assert.equal(last.people.length, 1);
  assert.equal(alt('resume').room, null);
  b('leave');
  assert.throws(() => client('e')('preview', join), /đã đóng/);
});
test('majority freezes new casts, waits for old ones, preserves event and avoids late contributions', (t) => {
  const { client } = setup(t),
    a = client('a'),
    b = client('b'),
    d = client('d');
  const code = a('create', room).room.code;
  b('join', { code, zone: 0 });
  a('challenge');
  d('join', { code, zone: 0 });
  const m = player(a('cast', { point }));
  const v = a('zone', { zone: 2 }).room.vote;
  assert.equal(v.need, 2);
  const switched = b('vote', { vote: v.key, yes: true }).room;
  assert.equal(switched.next, 2);
  assert.throws(() => d('cast', { point }));
  const result = a('cancel', { cast: m.castKey }).room;
  assert.equal(result.zone, 2);
  assert.equal(result.task.goal, 6);
  assert.equal(result.people[2].count, undefined);
});
test('record ties, regional badges and all species', () => {
  const p = { book: {}, badges: {} };
  for (const f of fish) {
    const a = { zone: f.zone, skin: 0, fish: { id: f.id, grams: f.max } };
    record(p, a, 10);
    record(p, { ...a, skin: 2 }, 12);
    assert.equal(p.book[f.id].skin, 0);
    assert.equal(p.book[f.id].count, 2);
  }
  assert.equal(Object.keys(p.badges).length, 6);
  assert.equal(p.legend, 10);
});
test('catch on final input, retry after rollback, shared balance, aquarium, rod and skin purchase', async (t) => {
  const env = localMerit();
  t.after(() => env.close());
  let cookie = '',
    seat;
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const call = async (op, fields = {}) => {
    const req = new Request('https://game.test/__game/mebi-fishing/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({ tab: 'tab-test', key: crypto.randomUUID(), seat, op, ...fields }),
    });
    const res = await fishingApi(req, env);
    cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
    const data = await res.json();
    if (!res.ok) throw Error(data.error);
    seat = data.room?.me;
    return data;
  };
  await call('home');
  await call('create', room);
  const sql = env.MERIT.get(HUB).ctx.storage.sql;
  const castId = player(await call('cast', { point })).castKey;
  // Pin only the shine draw before splashdown to exercise the maximum multiplier through Bank.
  const row = sql.exec('SELECT code,data FROM fish_rooms').toArray()[0];
  const stored = JSON.parse(row.data);
  stored.people[0].cast.draws[3] = 0.9995;
  sql.exec('UPDATE fish_rooms SET data=? WHERE code=?', JSON.stringify(stored), row.code);
  let state;
  do {
    now += 250;
    state = player(await call('poll'));
  } while (state.phase === 'CASTING' || state.phase === 'WAITING');
  assert.equal(state.phase, 'BITE');
  const hooked = player(await call('hook', { cast: castId }));
  assert.equal(hooked.reelSnapshot.ready, now + 2000);
  assert.equal(hooked.reelSnapshot.p, 35);
  let seq = 0;
  const input = () => call('input', { cast: castId, held: true, seq: ++seq });
  const hookedRoom = JSON.parse(sql.exec('SELECT data FROM fish_rooms').toArray()[0].data);
  hookedRoom.people[0].cast.reel.p = 99.99;
  sql.exec('UPDATE fish_rooms SET data=? WHERE code=?', JSON.stringify(hookedRoom), row.code);
  now += 2200;
  sql.exec(
    "CREATE TRIGGER reject_wallet BEFORE INSERT ON bank_log WHEN NEW.kind='FISHING_CATCH_REWARD' BEGIN SELECT RAISE(ABORT,'failure');END;",
  );
  await assert.rejects(input);
  sql.exec('DROP TRIGGER reject_wallet');
  const out = await input(),
    caught = player(out).result;
  assert.equal(caught.shine, 6);
  assert.equal(caught.perfect, true);
  assert.equal(out.profile.book[caught.id].perfect, 1);
  assert.equal(caught.perfectMultiplier, 2);
  assert.equal(caught.reward, 192);
  assert.equal(out.balance, caught.reward);
  assert.equal(out.profile.stock[0], 49);
  assert.equal(caught.reason, 'landed');
  // Simulate eviction after commit but before the response reaches the player.
  const get = env.MERIT.get.bind(env.MERIT);
  const restarted = new MebiMeritProfile({ ...get(HUB).ctx, queue: undefined }, env);
  env.MERIT.get = id => id === HUB ? restarted : get(id);
  assert.equal((await input()).balance, caught.reward);
  assert.equal((await call('tank', { ids: [caught.id] })).balance, caught.reward);
  await assert.rejects(call('tank', { ids: ['F48'] }));
  const buy = { version: config.version, kind: 'BAIT', item: 0, qty: 1, key: crypto.randomUUID(), price: 0 };
  assert.equal((await call('buy', buy)).balance, caught.reward - 1);
  assert.equal((await call('buy', buy)).balance, caught.reward - 1);
  const rows = sql.exec("SELECT * FROM bank_log WHERE kind='FISHING_CATCH_REWARD'").toArray();
  assert.equal(rows.length, 1);
  assert.equal(JSON.parse(rows[0].data).amount, 192);
  const account = rows[0].owner;
  sql.exec('UPDATE w' + account + '_merit_balance SET balance=10000');
  for (let i = 1; i < 10; i++)
    assert.equal((await call('buy', { kind: 'ROD', item: i, version: config.version })).profile.level, i + 1);
  await assert.rejects(call('buy', { kind: 'ROD', item: 10, version: config.version }));
  const skin = { kind: 'SKIN', item: 1, version: config.version };
  const purchases = await Promise.allSettled([call('buy', skin), call('buy', skin)]);
  assert.equal(purchases.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal((await call('skin', { item: 1 })).profile.skin, 1);
});

test('four simultaneous casts reserve separate members of the same visible school', t => {
  const { client, db, go, time } = setup(t);
  const players = ['a', 'b', 'c', 'd'].map(id => client(id));
  const { code, school } = players[0]('create', room).room;
  for (const other of players.slice(1)) assert.deepEqual(other('join', { code, zone: 0 }).room.school, school);
  for (const send of players) send('cast', { point: [0.5, 0.5] });
  go(config.flight);
  const state = players[0]('poll').room;
  const slots = state.people.map(p => p.track.slot);
  assert.equal(new Set(slots).size, 4);
  const stored = JSON.parse(db.prepare('SELECT data FROM fish_rooms WHERE code=?').get(code).data);
  for (const { cast: a } of stored.people) {
    assert.equal(a.fish.id, school[a.track.slot].id);
    assert.equal(a.fish.rank, 0);
    assert.ok(a.bite >= a.water + 7000);
  }
  changeCast(db, code, 'a', a => {
    hook(a, time());
    a.last = a.ready = time();
    a.reel.p = 99.99;
  });
  go(200);
  const landed = players[0]('poll').room;
  assert.equal(landed.people[0].result.id, school[slots[0]].id);
  assert.ok(landed.school[slots[0]].enter > time());
  for (const slot of slots.slice(1)) assert.equal(landed.school[slot].seed, school[slot].seed);
});

test('a direct splash scares a fish away before it can take the bait', async t => {
  const { position } = await import('../mebi-fishing/school.js');
  const { client, go, time } = setup(t);
  const send = client('a');
  const { school } = send('create', room).room;
  const at = time() + config.flight;
  const pos = position(school[2], at);
  const v = Math.max(0, Math.min(1, (pos.y - 150) / 145));
  send('cast', { point: [(pos.x - 63) / 774, v] });
  go(config.flight);
  const state = send('poll').room;
  const startled = state.school[2];
  assert.equal(startled.escape.at, at);
  const after = position(startled, at + 500);
  assert.ok(Math.abs(after.x - pos.x) > 75);
  assert.deepEqual(position(startled, at + 5500), position(school[2], at + 5500));
  assert.ok(state.people[0].track.slot !== 2 || state.people[0].track.start >= at + 5500);
});
