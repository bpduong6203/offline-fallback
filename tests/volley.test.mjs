import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchView } from '../volley/network.js';
import { VolleyRoomEngine, volleyRequest } from '../src/volley-room.js';
import { WIDTH, LENGTH, NET, createMatch, servePower, setInput, snapshot, STEP, stepMatch } from '../volley/physics.js';

function match() {
  return createMatch([{ id: 'A', side: 0 }, { id: 'B', side: 1 }]);
}

function receive(hit, { height = 1.1, jump = 0, z = 5, x = 0 } = {}) {
  const game = match();
  Object.assign(game, { phase: 'rally', lastSide: 0, lastId: 'A', contactAt: -1 });
  Object.assign(game.players[1], { y: jump, z });
  Object.assign(game.ball, { x, y: height, z, vy: -2 });
  setInput(game, 'B', { hit, aimZ: -5, aimX: 1 });
  stepMatch(game);
  return game;
}

test('Larger court supports short serves, deep corner serves and full-width movement', () => {
  assert.equal(LENGTH, 2 * WIDTH);
  assert.ok(Math.abs(WIDTH - 6.075) < 1e-6);
  assert.equal(NET, 3);
  for (const [aimX, aimZ] of [[0, 2.7], [WIDTH - 0.1, LENGTH - 0.1], [-WIDTH + 0.1, LENGTH - 0.1]]) {
    const game = match();
    assert.ok(game.players[0].z < -LENGTH);
    setInput(game, 'A', { hit: 'primary', power: 1, aimX, aimZ });
    stepMatch(game);
    finishRally(game);
    assert.deepEqual(game.score, [1, 0]);
    assert.ok(Math.abs(game.ball.x - aimX) < 0.01 && Math.abs(game.ball.z - aimZ) < 0.01);
  }
  const game = match();
  setInput(game, 'A', { x: 1, z: 1, sprint: true });
  for (let i = 0; i < 48; i++) stepMatch(game);
  assert.ok(game.players[0].x > WIDTH && game.players[0].z < -LENGTH);
});

test('Power meter peak, jump serve and standing serve', () => {
  assert.deepEqual([0, 0.4, 0.8, 1.2, 1.6].map(t => Math.round(servePower(t) * 100)), [0, 50, 100, 50, 0]);
  const speeds = [];
  for (const jump of [false, true]) {
    const game = match();
    setInput(game, 'A', { jump, jumpHeld: jump });
    for (let i = 0; i < 22; i++) stepMatch(game);
    setInput(game, 'A', { hit: 'primary', power: 1, aimZ: 6 });
    stepMatch(game);
    speeds.push(game.ball.vz);
    assert.equal(game.contact.action, jump ? 'jumpServe' : 'serve');
    for (let i = 0; i < 150 && game.phase === 'rally'; i++) stepMatch(game);
    assert.deepEqual(game.score, [1, 0]);
    assert.equal(game.event, 'Bóng chạm sân');
  }
  assert.ok(speeds[1] > speeds[0]);
});

test('Air and ground actions, timing and slide reach', () => {
  const pass = receive('primary');
  const off = receive('primary', { height: 1.95, x: 1 });
  assert.equal(pass.contact.action, 'pass');
  assert.equal(pass.contact.targetZ, -5);
  assert.ok(off.contact.targetZ > -5 && off.contact.quality < pass.contact.quality);
  assert.ok(Math.abs(pass.ball.vz) > Math.abs(off.ball.vz));
  assert.equal(receive('set', { height: 1.8 }).contact.action, 'set');
  assert.equal(receive('primary', { jump: 1.4, height: 3.4 }).contact.action, 'spike');
  const block = receive('secondary', { jump: 1.2, height: 3.2, z: 0.55 });
  assert.equal(block.contact.action, 'block');
  assert.equal(block.touches, 0);
  const slide = receive('secondary', { height: 1.26, x: 2.75 });
  for (let i = 0; i < 12; i++) stepMatch(slide);
  assert.equal(slide.contact.action, 'slide');
  assert.ok(slide.players[1].x > 1.5);
});

test('A fourth team hit loses the rally and a one-point lead at 11 is insufficient', () => {
  const game = match();
  for (const score of [10, 11]) {
    Object.assign(game, { phase: 'rally', score: [score, 10], lastSide: 1, lastId: 'teammate', touches: 3, contactAt: -1 });
    Object.assign(game.ball, { y: 1, z: game.players[1].z, x: 0 });
    setInput(game, 'B', { hit: 'primary' });
    stepMatch(game);
    assert.equal(game.event, 'Chạm bóng lần thứ tư');
    assert.equal(game.phase, score === 10 ? 'point' : 'over');
  }
});

test('Departures transfer the serve and host, preserve the rally and end only on an empty team', t => {
  const room = new VolleyRoomEngine();
  t.after(() => room.stop());
  const ids = ['A', 'B', 'C', 'D'].map((name, i) =>
    room.connect({ send() {} }, { name }));
  room.receive(ids[0], '{"t":"start"}');
  const game = room.game;
  game.score = [3, 2];
  room.disconnect(ids[0]);
  assert.equal(room.host, ids[1]);
  assert.equal(game.server, ids[2]);
  room.receive(ids[2], '{"t":"input","seq":1,"hit":"primary","aimZ":6}');
  stepMatch(game);
  assert.equal(game.phase, 'rally');
  const ball = { ...game.ball };
  room.disconnect(ids[1]);
  assert.equal(room.game, game);
  assert.deepEqual(game.ball, ball);
  assert.deepEqual(game.score, [3, 2]);
  assert.equal(game.players.length, 2);
  room.disconnect(ids[2]);
  assert.equal(room.game, null);
  assert.equal(room.timer, null);
});

test('Prediction replays only unacknowledged steps and interpolates other players', () => {
  const game = match();
  const view = new MatchView('A');
  view.receive(snapshot(game, 'A'), 0, 120);
  const first = view.predict({ x: 1, jump: true, jumpHeld: true });
  view.predict({ x: 1, jumpHeld: true });
  const predicted = view.render(33, STEP);
  assert.ok(predicted.players[0].x > 0 && predicted.players[0].y > 0);
  assert.equal(game.players[0].x, 0);
  setInput(game, 'A', first);
  game.players[0].ack = first.seq;
  stepMatch(game);
  view.receive(snapshot(game, 'A'), 34, 120);
  assert.equal(view.pending.length, 1);
  assert.equal(view.local.x, predicted.players[0].x);
  assert.equal(view.local.y, predicted.players[0].y);
  setInput(game, 'B', { x: 1 });
  for (let i = 1; i <= 12; i++) {
    stepMatch(game);
    if (i % 3 === 0) view.receive(snapshot(game, 'A'), 34 + i * 1000 * STEP, 120);
    view.render(34 + i * 1000 * STEP, STEP);
  }
  const remote = view.render(235, STEP).players[1];
  assert.ok(remote.x > 0 && remote.x < game.players[1].x);
});

test('A delayed hit can save a ball before landing only on the same flight within measured tolerance', () => {
  for (const flight of [5, 6]) {
    const game = match();
    Object.assign(game, { phase: 'rally', time: 1, contactAt: 0, lastSide: 0, lastId: 'A', contact: { seq: 5 } });
    Object.assign(game.ball, { x: 0, z: game.players[1].z, y: 0.9, vy: -10 });
    game.players[1].latency = 0.11;
    for (let i = 0; i < 5; i++) stepMatch(game);
    assert.ok(game.landing);
    setInput(game, 'B', { hit: 'primary', seenAt: 1.01, flight, aimZ: -5 });
    for (let i = 0; i < 10; i++) stepMatch(game);
    if (flight === 5) {
      assert.equal(game.contact.id, 'B');
      assert.deepEqual(game.score, [0, 0]);
    } else {
      assert.equal(game.phase, 'point');
      assert.deepEqual(game.score, [1, 0]);
    }
  }
});

test('Outfits survive team selection and reach peers in the lobby and match', t => {
  const room = new VolleyRoomEngine();
  t.after(() => room.stop());
  let remote;
  const host = room.connect({ send() {} }, { name: 'A', look: 181 });
  const guest = room.connect({ send(message) { remote = message; } }, { name: 'B', look: 300 });
  assert.deepEqual(remote.players.map(p => p.look), [181, 0]);
  room.receive(host, '{"t":"look","look":255}');
  room.receive(host, '{"t":"look","look":-1}');
  room.receive(guest, '{"t":"team","side":0}');
  room.receive(host, '{"t":"team","side":1}');
  assert.deepEqual(remote.players.map(p => p.look), [255, 0]);
  room.receive(host, '{"t":"start"}');
  assert.equal(remote.t, 'match');
  assert.deepEqual(remote.state.players.map(p => p.look), [255, 0]);
});

test('Only three fixed rooms accept joins and status listeners never occupy slots', t => {
  for (const room of ['1', '2', '3', '4', 'XYZ234', '']) {
    const url = new URL('https://example.test/__game/volley/ws?room=' + room);
    const options = volleyRequest(url, url.origin);
    if (['1', '2', '3'].includes(room)) assert.equal(options.code, room);
    else assert.equal(options.status, 400);
  }
  const room = new VolleyRoomEngine();
  t.after(() => room.stop());
  const events = [];
  const watcher = room.connect({ send: event => events.push(event) }, { watch: true });
  assert.deepEqual(events.at(-1), { t: 'status', count: 0, playing: false });
  const players = Array.from({ length: 12 }, (_, i) => room.connect({ send() {} }, { name: String(i) }));
  assert.equal(room.host, players[0]);
  assert.equal(events.at(-1).count, 12);
  let error;
  room.connect({ send: event => { error = event; }, close() {} }, { name: 'extra' });
  assert.equal(error.t, 'error');
  room.receive(watcher, '{"t":"start"}');
  assert.equal(room.game, null);
  room.receive(players[0], '{"t":"start"}');
  assert.deepEqual(events.at(-1), { t: 'status', count: 12, playing: true });
  assert.equal(room.game.players.filter(p => p.side === 0).length, 6);
  for (const id of players) room.disconnect(id);
  assert.deepEqual(events.at(-1), { t: 'status', count: 0, playing: false });
  room.disconnect(watcher);
  assert.equal(room.watchers.size, 0);
});

function finishRally(game) {
  for (let i = 0; i < 180 && game.phase === 'rally'; i++) stepMatch(game);
  assert.ok(['point', 'over'].includes(game.phase));
}

test('Scoring spikes, scoring blocks and successful digs are credited once', () => {
  const spike = receive('primary', { jump: 1.4, height: 3.4 });
  finishRally(spike);
  assert.equal(spike.stats.get('B').spikes, 1);
  assert.equal(spike.stats.get('B').points, 1);
  const block = receive('secondary', { jump: 1.2, height: 3.2, z: 0.55 });
  finishRally(block);
  assert.equal(block.stats.get('B').blocks, 1);
  assert.equal(block.stats.get('B').blockPoints, 1);
  const dig = receive('secondary', { height: 0.7, x: 0.6 });
  finishRally(dig);
  assert.equal(dig.stats.get('B').saves, 1);
  assert.equal(dig.stats.get('B').points, 1);
});

test('A playable block earns no MVP point until it directly wins a rally', () => {
  const game = receive('secondary', { jump: 1.2, height: 3.2, z: 0.55 });
  const receiver = game.players[0];
  receiver.z = -4;
  receiver.x = 1;
  while (game.phase === 'rally' && game.ball.y > 1.6) stepMatch(game);
  setInput(game, receiver.id, { hit: 'primary', aimZ: 5 });
  stepMatch(game);
  assert.equal(game.contact.id, 'A');
  assert.equal(game.stats.get('B').blocks, 1);
  assert.equal(game.stats.get('B').blockPoints, 0);
  game.score = [10, 7];
  finishRally(game);
  assert.equal(game.results.rows.find(row => row.id === 'B').rating, 0);
});

test('Faults belong to the offending player and MVP uses kills, winning blocks, saves and errors', () => {
  const game = match();
  game.score = [9, 10];
  Object.assign(game.stats.get('A'), { spikes: 2, blocks: 8, blockPoints: 1, saves: 3 });
  Object.assign(game.stats.get('B'), { points: 10, spikes: 3, saves: 1 });
  setInput(game, 'A', { hit: 'primary', aimX: WIDTH + 1, aimZ: 7 });
  stepMatch(game);
  finishRally(game);
  const { results, score } = snapshot(game);
  assert.deepEqual(score, [9, 11]);
  assert.equal(results.mvp, 'A');
  assert.equal(results.rows[0].errors, 1);
  assert.equal(results.rows[0].rating, 5);
  assert.equal(results.rows[1].points, 10);
});

test('An online rematch requires all remaining votes and resets score and statistics', t => {
  const room = new VolleyRoomEngine();
  t.after(() => room.stop());
  const ids = ['A', 'B', 'C'].map(name => room.connect({ send() {} }, { name }));
  room.receive(ids[0], '{"t":"start"}');
  room.stop();
  room.game.score = [10, 0];
  setInput(room.game, ids[0], { hit: 'primary', aimZ: 5 });
  stepMatch(room.game);
  finishRally(room.game);
  const result = room.game.results;
  room.receive(ids[0], '{"t":"again"}');
  room.receive(ids[0], '{"t":"again"}');
  room.receive(ids[1], '{"t":"again"}');
  assert.equal(room.game.phase, 'over');
  assert.equal(result.rows[0].points, 1);
  room.disconnect(ids[2]);
  assert.equal(room.game.phase, 'serve');
  assert.deepEqual(room.game.score, [0, 0]);
  assert.equal(room.game.stats.get(ids[0]).points, 0);
  assert.equal(room.ready.size, 0);
});
