import { STEP, RADIUS, GRAVITY, flightPosition, movePlayer, setInput } from './physics.js';

function interpolate(a, b, fraction) {
  return {
    ...b,
    x: a.x + (b.x - a.x) * fraction,
    y: a.y + (b.y - a.y) * fraction,
    z: a.z + (b.z - a.z) * fraction
  };
}

// Predict only the local body. Every correction starts with an authoritative
// snapshot and replays the fixed steps the server has not acknowledged.
export class MatchView {
  frames = [];
  pending = [];
  sequence = 0;
  clock = 0;
  seenAt = 0;
  correction = { x: 0, y: 0, z: 0 };

  constructor(id) {
    this.id = id;
  }

  receive(frame, now, ping) {
    const local = frame.players.find(player => player.id === this.id);
    if (!local?.motion) return;
    const last = this.frames.at(-1);
    const reset = !last || frame.phase !== last.phase && frame.phase !== 'rally'
      || frame.phase === 'serve' && last.server !== frame.server;
    const estimate = frame.time + Math.min(0.12, ping / 2000);
    if (reset || Math.abs(estimate - this.clock) > 0.3) {
      this.frames = [];
      this.pending = [];
      this.clock = estimate;
      this.displayTime = frame.time - 0.08;
      this.correction = { x: 0, y: 0, z: 0 };
    }
    this.arrived = now;
    this.estimate = estimate;
    this.frames.push(frame);
    if (this.frames.length > 12) this.frames.shift();

    const previous = this.local;
    this.local = { ...local, ...local.motion };
    this.sim = { ...frame, players: [this.local] };
    this.pending = this.pending.filter(entry => entry.seq > (local.motion.ack || 0));
    for (const entry of this.pending) this.advance(entry);
    if (previous && !reset && this.frames.length > 1) {
      for (const axis of ['x', 'y', 'z']) {
        const delta = previous[axis] - this.local[axis] + this.correction[axis];
        this.correction[axis] = Math.abs(delta) < 1.5 ? delta : 0;
      }
    }
  }

  advance(entry) {
    setInput(this.sim, this.id, entry);
    this.sim.time += STEP;
    movePlayer(this.sim, this.local);
    if (this.local.poseUntil < this.sim.time) this.local.pose = '';
  }

  predict(input) {
    const entry = { ...input, seq: ++this.sequence };
    if (entry.hit) {
      entry.flight = this.frames.at(-1).contact?.seq;
      entry.seenAt = this.seenAt;
    }
    this.pending.push(entry);
    if (this.pending.length > 60) this.pending.shift();
    this.advance(entry);
    return entry;
  }

  render(now, dt) {
    const frame = this.frames.at(-1);
    const age = Math.max(0, (now - this.arrived) / 1000);
    // Slew the playback clocks so packet jitter does not reverse motion.
    const error = this.estimate + age - (this.clock + dt);
    this.clock = Math.min(frame.time + 0.16, this.clock + dt * (1 + Math.max(-0.2, Math.min(0.2, error * 6))));
    const drift = frame.time + age - 0.08 - (this.displayTime + dt);
    this.displayTime = Math.min(frame.time, this.displayTime + dt * (1 + Math.max(-0.25, Math.min(0.25, drift * 6))));
    const index = this.frames.findIndex(sample => sample.time >= this.displayTime);
    const after = this.frames[index] || frame;
    const before = this.frames[index - 1] || after;
    const fraction = after === before ? 1 : (this.displayTime - before.time) / (after.time - before.time);
    const mine = { ...this.local };
    for (const axis of ['x', 'y', 'z']) {
      this.correction[axis] *= Math.exp(-dt * 22);
      mine[axis] += this.correction[axis];
    }
    mine.y = Math.max(0, mine.y);
    const players = frame.players.map(player => {
      if (player.id === this.id) return mine;
      const a = before.players.find(p => p.id === player.id);
      const b = after.players.find(p => p.id === player.id);
      return a && b ? interpolate(a, b, fraction) : player;
    });

    const ball = { ...frame.ball };
    this.seenAt = frame.time;
    if (frame.phase === 'rally' && !frame.landed) {
      const fallTime = (ball.vy + Math.sqrt(ball.vy ** 2 + 2 * GRAVITY * Math.max(0, ball.y - RADIUS))) / GRAVITY;
      const seconds = Math.min(fallTime, Math.max(0, this.clock - frame.time));
      Object.assign(ball, flightPosition(ball, seconds));
      this.seenAt += seconds;
    } else if (frame.phase === 'serve') {
      const server = players.find(player => player.id === frame.server);
      const original = frame.players.find(player => player.id === frame.server);
      for (const axis of ['x', 'y', 'z']) ball[axis] += server[axis] - original[axis];
    }
    return { ...frame, ball, players };
  }
}
