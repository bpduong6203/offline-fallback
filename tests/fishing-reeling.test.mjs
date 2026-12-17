import test from 'node:test';
import assert from 'node:assert/strict';
import { fish, rods, requiredLevel } from '../mebi-fishing/catalog.js';
import { advance, hook, resume, snapshot } from '../mebi-fishing/engine.js';
import { predictEdge, sampleReel, syncReel } from '../mebi-fishing/column.js';
import { contains, lift, initialReel, startReel, reelStep, inputEdge } from '../mebi-fishing/reeling.js';

function hooked() {
  const a = {
    key: 'id',
    reelVersion: 2,
    rod: rods[0],
    fish: { id: 'F01', rank: 0 },
    motionSeed: 123,
    input: 0,
    paused: 0,
  };
  hook(a, 0);
  return a;
}

test('local band moves immediately, without waiting for a poll, at 30/60/120 Hz', () => {
  for (const hz of [30, 60, 120]) {
    const a = hooked();
    const s = snapshot(a, 800, true).reelSnapshot;
    syncReel(null);
    syncReel({ ...s, vf: 0.2 }, 800, () => {}, 0);
    const edges = predictEdge(true, 1, 0);
    assert.equal(edges[0].tick, 0);
    let last = s.y;
    for (let frame = 1; frame <= hz / 10; frame++) {
      const { y } = sampleReel(frame * 1000 / hz);
      assert.ok(y > last);
      last = y;
    }
    const expected = { ...s };
    for (let i = 0; i < 6; i++) lift(expected, true);
    assert.ok(Math.abs(last - expected.y) < 1e-8);
    assert.ok(sampleReel(230).f > sampleReel(170).f);
    assert.deepEqual(predictEdge(false, 2, 240).map(e => e.seq), [1, 2]);
  }
});

test('network corrections preserve the current frame, settle and reset on reconnect', () => {
  const a = hooked();
  const s = snapshot(a, 800, true).reelSnapshot;
  syncReel(null);
  syncReel(s, 800, () => {}, 100);
  predictEdge(true, 1, 100);
  const before = sampleReel(250);
  syncReel({ ...s, ackSeq: 1, tick: 6, y: 0.32, f: 0.4, p: 45 }, 900, () => {}, 250);
  const after = sampleReel(250);
  for (const k of ['y', 'f', 'p']) assert.ok(Math.abs(before[k] - after[k]) < 1e-8);
  assert.deepEqual(predictEdge(false, 2, 251).map(e => e.seq), [2]);
  assert.ok(Math.abs(sampleReel(750).f - 0.4) < 0.001);
  syncReel({ ...s, ready: 10800 }, 10800, () => {}, 10100);
  assert.equal(sampleReel(10100).y, s.y);
  assert.deepEqual(predictEdge(true, 3, 10100).map(e => e.seq), [3]);
});
test('lift inertia, bounce, exact hitbox, top and bottom limits', () => {
  const s = initialReel('F01', 0, 0.24, 10);
  s.y = 0.5;
  for (const f of [0.38, 0.62, 0.620001]) assert.ok(contains({ ...s, f }));
  assert.ok(!contains({ ...s, f: 0.62001 }));
  lift(s, true);
  const y = s.y;
  lift(s, false);
  assert(s.y > y);
  for (let i = 0; i < 90; i++) lift(s, true);
  assert.equal(s.y, 0.88);
  assert.equal(s.v, 0);
  s.y = 0.121;
  s.v = -1;
  lift(s, false);
  assert(s.v > 0 && s.v < 0.3);
  for (let i = 0; i < 90; i++) lift(s, false);
  assert.equal(s.y, 0.12);
  assert.equal(s.v, 0);
  assert.deepEqual(
    rods.map((r) => r.height),
    [0.24, 0.255, 0.27, 0.285, 0.3, 0.315, 0.33, 0.345, 0.36, 0.375],
  );
});
test('gain, loss, perfect latch, return cue and last tick precedence', () => {
  const s = initialReel('F01', 0, 0.24, 10);
  const pin = (f) => Object.assign(s, { y: 0.12, v: 0, f, goal: f, remaining: 100 });
  pin(0.12);
  for (let i = 0; i < 60; i++) reelStep(s);
  assert(Math.abs(s.p - 49) < 1e-7);
  assert(s.perfect);
  pin(0.9);
  for (let i = 0; i < 60; i++) reelStep(s);
  assert(Math.abs(s.p - 41) < 1e-7);
  pin(0.12);
  reelStep(s);
  reelStep(s);
  assert.equal(s.returns, 1);
  assert(!s.perfect);
  assert.equal(reelStep({ ...s, p: 100 - 14 / 60, tick: 2699 }), 'landed');
  assert.equal(reelStep({ ...s, tick: 2699 }), 'timeout');
  pin(0.9);
  assert.equal(reelStep({ ...s, p: 0.01 }), 'lostTrack');
});
test('preparation, ordered short inputs, heartbeat, private snapshot and reconnection', () => {
  const a = hooked();
  inputEdge(a, { seq: 1, held: true }, 700);
  advance(a, {}, 800);
  assert.equal(a.reel.y, 0.28);
  assert.equal(a.reel.tick, 0);
  advance(a, {}, 850);
  assert(a.reel.y > 0.28);
  assert.equal(a.reel.tick, 3);
  const b = hooked();
  inputEdge(b, { seq: 1, held: true, tick: 0 }, 801);
  inputEdge(b, { seq: 2, held: false, tick: 0 }, 808);
  advance(b, {}, 850);
  assert(b.reel.y > 0.28 - (6 * 2.6) / 3600);
  assert(!b.reel.held);
  assert.equal(snapshot(b, 850, false).reelSnapshot, undefined);
  const own = snapshot(b, 850, true).reelSnapshot;
  assert.equal(own.ackSeq, 2);
  for (const k of ['seed', 'goal', 'rank', 'grams', 'id', 'perfect']) assert(!(k in own));
  advance(a, {}, 1350);
  assert.equal(a.reel.held, false);
  const freeze = structuredClone(a.reel);
  resume(a, 10000);
  advance(a, {}, 11350);
  assert.deepEqual(a.reel, freeze);
  assert.equal(a.ready, 10800);
});
test('same input stream at 30/60/120 FPS with 50/150ms latency', () => {
  function run(fps, lag) {
    const a = hooked(),
      interval = 1000 / fps;
    const events = Array.from({ length: 24 }, (_, i) => ({
      seq: i + 1,
      tick: i * 9,
      held: i % 2 === 0,
      at: 800 + 150 * i + lag,
    }));
    for (let frame = 0; frame <= fps * 5; frame++) {
      const now = Math.round(frame * interval);
      while (events[0]?.at <= now) {
        const e = events.shift();
        advance(a, {}, e.at);
        inputEdge(a, e, e.at);
      }
      advance(a, {}, now);
    }
    return a.reel;
  }
  for (const ms of [50, 150]) {
    assert.deepEqual(run(30, ms), run(60, ms));
    assert.deepEqual(run(60, ms), run(120, ms));
  }
});
test('fixed seeds for every unlocked species at levels 1, 5 and 10', () => {
  for (const level of [1, 5, 10]) {
    const stats = [0, 1, 2].map(() => ({ wins: 0, ticks: 0 }));
    const available = fish.filter((f) => requiredLevel[f.rank] <= level);
    const count = available.length * 10,
      won = new Set();
    for (const f of available)
      for (let seed = 1; seed <= 10; seed++) {
        const start = startReel(f.id, f.rank, rods[level - 1].height, seed * 48271 + f.i);
        for (const [mode, stat] of stats.entries()) {
          const s = structuredClone(start);
          let outcome;
          while (!outcome) {
            if (s.tick % 6 === 0) s.held = mode === 2 ? s.y + s.v * 0.23 < s.f + s.vf * 0.15 : mode === 1;
            outcome = reelStep(s);
          }
          if (outcome === 'landed') stat.wins++;
          stat.ticks += s.tick;
          if (mode === 2 && outcome === 'landed') won.add(f.id);
          if (mode !== 2) assert.notEqual(outcome, 'landed');
        }
      }
    console.log(
      'level',
      level,
      'idle/held/control',
      stats.map((x) => [x.wins / count, (x.ticks / 60 / count).toFixed(2)]),
    );
    assert.equal(won.size, available.length);
  }
});
