import test from 'node:test';
import assert from 'node:assert/strict';
import { fish, rods, requiredLevel } from '../mebi-fishing/catalog.js';
import { advance, hook, resume, snapshot } from '../mebi-fishing/engine.js';
import { predictEdge, sampleReel, syncReel, correctionMs } from '../mebi-fishing/reel-client.js';
import { acceleration, contains, lift, initialReel, startReel, reelStep, inputEdge } from '../mebi-fishing/reeling.js';
import { calmerFish, reelBandHeight, reelConfig, reelDifficulty } from '../mebi-fishing/reel-config.js';

function hooked(version = 3) {
  const a = {
    key: 'id',
    reelVersion: version,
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
    const s = snapshot(a, 200, true).reelSnapshot;
    syncReel(null);
    syncReel({ ...s, vf: 0.2 }, 200, () => {}, 0);
    const edges = predictEdge(true, 1, 0);
    assert.equal(edges[0].tick, 0);
    let last = s.y;
    for (let frame = 1; frame <= hz / 10; frame++) {
      const { y } = sampleReel((frame * 1000) / hz);
      assert.ok(y > last);
      last = y;
    }
    const expected = { ...s };
    for (let i = 0; i < 12; i++) lift(expected, true);
    assert.ok(Math.abs(last - expected.y) < 1e-8);
    assert.ok(sampleReel(230).f > sampleReel(170).f);
    assert.deepEqual(
      predictEdge(false, 2, 240).map((e) => e.seq),
      [1, 2],
    );
  }
});

test('network corrections preserve the current frame, settle and reset on reconnect', () => {
  assert.deepEqual([0.004, 0.005, 0.05, 0.051, 0.15, 0.151].map(correctionMs), [0, 70, 70, 40, 40, 0]);
  const a = hooked(2);
  const s = snapshot(a, 800, true).reelSnapshot;
  syncReel(null);
  syncReel(s, 800, () => {}, 100);
  predictEdge(true, 1, 100);
  const before = sampleReel(250);
  syncReel({ ...s, ackSeq: 1, tick: 6, y: 0.34, f: 0.4, p: 45 }, 900, () => {}, 250);
  const after = sampleReel(250);
  for (const k of ['y', 'f', 'p']) assert.ok(Math.abs(before[k] - after[k]) < 1e-8);
  syncReel({ ...s, tick: 3, y: 0.7 }, 910, () => {}, 250);
  assert.deepEqual(sampleReel(250), after);
  assert.deepEqual(
    predictEdge(false, 2, 251).map((e) => e.seq),
    [2],
  );
  assert.ok(Math.abs(sampleReel(750).f - 0.4) < 0.001);
  syncReel({ ...s, ready: 10800 }, 10800, () => {}, 10100);
  assert.equal(sampleReel(10100).y, s.y);
  assert.deepEqual(
    predictEdge(true, 3, 10100).map((e) => e.seq),
    [3],
  );
});
test('lift inertia, bounce, exact hitbox, top and bottom limits', () => {
  const s = initialReel('F01', 0, 0.24, 10);
  s.y = 0.5;
  for (const f of [0.38, 0.62, 0.620001]) assert.ok(contains({ ...s, f }));
  assert.ok(!contains({ ...s, f: 0.62001 }));
  for (let i = 0; i < 5; i++) lift(s, true);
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
  const pin = (f) => Object.assign(s, { y: 0.12, v: 0, f, goal: f, remaining: 200 });
  pin(0.12);
  for (let i = 0; i < 120; i++) reelStep(s);
  assert(Math.abs(s.p - 49) < 1e-7);
  assert(s.perfect);
  pin(0.9);
  for (let i = 0; i < 120; i++) reelStep(s);
  assert(Math.abs(s.p - 41) < 1e-7);
  pin(0.12);
  reelStep(s);
  reelStep(s);
  assert.equal(s.returns, 1);
  assert(!s.perfect);
  assert.equal(reelStep({ ...s, p: 100 - 14 / 120, tick: 5399 }), 'landed');
  assert.equal(reelStep({ ...s, tick: 5399 }), 'timeout');
  pin(0.9);
  assert.equal(reelStep({ ...s, p: 0.01 }), 'lostTrack');
});
test('preparation, ordered short inputs, heartbeat, private snapshot and reconnection', () => {
  const a = hooked();
  assert.equal(hooked(2).ready, 800);
  assert.equal(a.ready, 200);
  inputEdge(a, { seq: 1, held: true }, 100);
  advance(a, {}, 200);
  assert.equal(a.reel.y, 0.28);
  assert.equal(a.reel.tick, 0);
  advance(a, {}, 250);
  assert(a.reel.y > 0.28);
  assert.equal(a.reel.tick, 6);
  const b = hooked();
  inputEdge(b, { seq: 1, held: true, tick: 0 }, 201);
  inputEdge(b, { seq: 2, held: false, tick: 0 }, 208);
  advance(b, {}, 250);
  assert(b.reel.y > 0.28 - (21 * 4.8) / 14400);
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
  assert.equal(a.ready, 10200);
});
test('same input stream at 30/60/120 FPS with 0–200ms latency', () => {
  function run(fps, lag) {
    const a = hooked(),
      interval = 1000 / fps;
    const events = Array.from({ length: 24 }, (_, i) => ({
      seq: i + 1,
      tick: i * 18,
      held: i % 2 === 0,
      at: 200 + 150 * i + lag,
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
  for (const ms of [0, 50, 100, 150, 200]) {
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
            if (s.tick % 12 === 0) s.held = mode === 2 ? s.y + s.v * 0.1 < s.f + s.vf * 0.1 : mode === 1;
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
      stats.map((x) => [x.wins / count, (x.ticks / 120 / count).toFixed(2)]),
    );
    assert.equal(won.size, available.length);
  }
});

test('version 4 applies symmetric acceleration, inside multiplier, and bounded bounce', () => {
  const s = initialReel('F01', 0, 0.24, 10, 60, 4);
  assert.equal(acceleration(s, true), 0.96);
  assert.equal(acceleration(s, false), -0.96);
  s.f = 0.8;
  assert.equal(acceleration(s, true), 1.6);
  assert.equal(acceleration(s, false), -1.6);
  s.v = 0.3;
  lift(s, false);
  assert(s.v > 0.27 && s.y > 0.28);
  Object.assign(s, { y: 0.121, v: -1 });
  lift(s, false);
  assert.equal(s.y, 0.12);
  assert(s.v > 0.35 && s.v < 0.37);
  Object.assign(s, { y: 0.879, v: 1 });
  lift(s, true);
  assert.equal(s.y, 0.88);
  assert(s.v < -0.15 && s.v > -0.16);
  for (let i = 0; i < 120; i++) lift(s, false);
  assert.equal(s.y, 0.12);
  assert.equal(s.v, 0);
  lift(s, true);
  assert(s.y > 0.12);
});

test('version 5 shrinks all rod hitboxes and preserves active version 4 casts', () => {
  assert.equal(hooked(4).reel.H, rods[0].height);
  assert(Math.abs(hooked(5).reel.H - 0.168) < 1e-12);
  for (const rod of rods) {
    assert(Math.abs(reelBandHeight(rod.height) / rod.height - 0.7) < 1e-12);
  }
  assert(Math.abs(reelBandHeight(rods.at(-1).height) - 0.2625) < 1e-12);
  for (const [rank, entry] of reelDifficulty.entries()) {
    const inside = initialReel('F01', rank, 0.168, 1, 60, 5);
    const outside = { ...inside, f: 0.9 };
    reelStep(inside);
    reelStep(outside);
    assert(Math.abs(inside.p - (35 + entry.gain / 60)) < 1e-9);
    assert(Math.abs(outside.p - (35 - entry.loss / 60)) < 1e-9);
  }
});

test('version 4 preserves a prep tap and the same input ticks under 0–200 ms RTT with jitter', () => {
  function run(oneWay, jitter) {
    const a = hooked(4);
    const edges = [{ seq: 1, tick: 0, held: true }, { seq: 2, tick: 1, held: false }];
    for (const e of edges) inputEdge(a, e, a.ready - 20);
    let arrival = a.ready;
    for (let i = 0; i < 12; i++) {
      const tick = 5 + i * 6;
      arrival = Math.max(arrival, a.ready + Math.ceil(tick * 1000 / 60) + oneWay + (i % 2) * jitter);
      advance(a, {}, arrival);
      inputEdge(a, { seq: i + 3, tick, held: i % 2 === 0 }, arrival);
    }
    advance(a, {}, a.ready + reelConfig.inputWindowMs + 1400);
    return a.reel;
  }
  for (const rtt of [0, 50, 100, 150, 200]) assert.deepEqual(run(rtt / 2, 20), run(0, 0));
});

test('version 4 renders the same input at 30 through 144 Hz without a server response', () => {
  const run = (hz) => {
    const a = hooked(4);
    syncReel(null);
    syncReel(snapshot(a, a.ready, true).reelSnapshot, a.ready, () => {}, 0);
    predictEdge(true, 1, 0);
    predictEdge(false, 2, 1);
    for (let step = 1; step < hz / 4; step++) sampleReel(step * 1000 / hz);
    return sampleReel(250);
  };
  const reference = run(60);
  for (const fps of [30, 90, 120, 144]) assert.deepEqual(run(fps), reference);
  assert(reference.y < 0.28);
});

test('version 4 still handles a short press after a 500 ms snapshot gap', () => {
  const a = hooked(4);
  syncReel(null);
  syncReel(snapshot(a, a.ready, true).reelSnapshot, a.ready, () => {}, 0);
  for (let frame = 1; frame <= 54; frame++) sampleReel(frame * 1000 / 60);
  const before = sampleReel(900);
  predictEdge(true, 1, 900);
  const pressed = sampleReel(917);
  assert(pressed.y > before.y);
  predictEdge(false, 2, 918);
  const released = sampleReel(950);
  assert(released.v < pressed.v);
  assert(released.renderTick > 55);
});

test('version 4 all catalog fish with fixed seeds and level-one hitbox', () => {
  for (const level of [1, 5, 10]) {
    const wins = [0, 0, 0];
    for (const f of fish) {
      let won = false;
      for (const seed of [48271, 96542, 144813]) {
        const start = startReel(f.id, f.rank, rods[level - 1].height, seed + f.i, 60, 4);
        for (const mode of [0, 1, 2]) {
          const state = structuredClone(start);
          let outcome;
          while (!outcome) {
            if (state.tick % 2 === 0) {
              const error = state.f + state.vf * 0.15 - state.y;
              const desired = Math.max(-0.8, Math.min(0.8, error * 3));
              state.held = mode === 2 ? state.v < desired : mode === 1;
            }
            outcome = reelStep(state);
          }
          if (outcome === 'landed') {
            wins[mode]++;
            if (mode === 2) won = true;
          }
        }
      }
      assert.ok(won, `Level ${level} ${f.id}`);
    }
    assert.deepEqual(wins.slice(0, 2), [0, 0]);
    console.log('V4 level', level, 'idle / held / control wins', wins, '/', fish.length * 3);
  }
});

test('version 7 extends the target duration in every rank at the same swimming speed as version 6', () => {
  for (let rank = 0; rank < 5; rank++) {
    const before = initialReel('F07', rank, 0.168, 123, 60, 5);
    const previous = initialReel('F07', rank, 0.168, 123, 60, 6);
    const after = initialReel('F07', rank, 0.168, 123, 60, 7);
    reelStep(before);
    reelStep(previous);
    reelStep(after);
    assert.equal(after.goal, before.goal);
    assert.equal(previous.remaining + 1, Math.round((before.remaining + 1) * 1.12));
    assert.equal(after.remaining + 1, Math.round((before.remaining + 1) * 1.25));
    assert.equal(after.vf, previous.vf);
    assert(Math.abs(after.vf / before.vf - calmerFish.speedMultiplier) < 1e-12);
  }
});

test('the current rules can land every species using its minimum unlocked rod across fixed seeds', () => {
  const wins = Array.from({ length: 5 }, () => [0, 0]);
  for (const f of fish) {
    const height = reelBandHeight(rods[requiredLevel[f.rank] - 1].height);
    let caught = false;
    for (let seed = 1; seed <= 6; seed++) {
      const start = startReel(f.id, f.rank, height, seed * 48271 + f.i, reelConfig.fps, reelConfig.version);
      for (const mode of ['idle', 'held', 'control']) {
        const s = { ...start, held: mode === 'held', edges: [] };
        let outcome;
        while (!outcome) {
          if (mode === 'control' && s.tick % 2 === 0) {
            const error = s.f + s.vf * 0.15 - s.y;
            s.held = s.v < Math.max(-0.8, Math.min(0.8, error * 3));
          }
          outcome = reelStep(s);
        }
        if (mode === 'control') {
          caught ||= outcome === 'landed';
          wins[f.rank][0] += Number(outcome === 'landed');
          wins[f.rank][1]++;
        } else {
          assert.notEqual(outcome, 'landed', `${f.id} seed ${seed} ${mode}`);
        }
      }
    }
    assert(caught, f.id);
  }
  console.log('Controlled wins by rank', wins);
});
