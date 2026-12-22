import { fish, species, rankOdds } from './catalog.js';
import { position, approach, landing } from './school.js';

// Five common fish leave a choice even with four starter rods in the room.
const ranks = [0, 1, 0, 2, 0, 3, 0, 4, 0, 1];
function spawn(zone, slot, enter, used) {
  const pool = fish.filter(f => f.zone === zone && f.rank === ranks[slot]);
  const available = pool.filter(f => !used.has(f.id));
  const choices = available.length ? available : pool;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  return { slot, seed, id: choices[seed % choices.length].id, enter };
}
export function stock(room) {
  if (!room.school) {
    const used = new Set();
    room.school = ranks.map((_, i) => {
      const member = spawn(room.zone, i, null, used);
      used.add(member.id);
      return member;
    });
  }
  return room.school;
}

function scatter(member, at, { x, y }, splashX) {
  const dir = x < 182 ? 1 : x > 718 ? -1 : x < splashX ? -1 : 1;
  member.escape = { at, x, y, dir, up: y > 228 ? -1 : 1 };
}

export function attract(room, player, a, first, visitor, rng) {
  const to = a.landing ?? landing(room.people, player.key, a.point);
  const odds = rankOdds(a.bait, first ? 1 : a.rod.level);
  const busy = new Set(room.people.map(p => p.cast?.track?.slot));
  const candidates = [];
  for (const member of stock(room)) {
    if (busy.has(member.slot)) continue;
    const pos = position(member, a.water);
    const distance = Math.hypot(pos.x - to[0], pos.y - to[1]);
    if (distance < 42) scatter(member, a.water, pos, to[0]);
    const rank = species[member.id].rank;
    if (!odds[rank]) continue;
    const start = Math.max(a.water, (member.escape?.at ?? -Infinity) + 5500,
      (member.enter ?? -Infinity) + 4600);
    const proximity = 0.12 + 3 / (1 + (distance / 145) ** 3);
    const weight = odds[rank] * proximity * (member.id === visitor ? 3 : 1);
    candidates.push({ member, start, weight, rank });
  }
  // If every eligible fish fled, wait for the first one to calm down.
  const earliest = Math.min(...candidates.map(c => c.start));
  const ready = candidates.filter(c => c.start === earliest);
  const weights = ready.map(c => c.weight / ready.filter(o => o.rank === c.rank).length);
  let draw = rng() * weights.reduce((sum, n) => sum + n, 0);
  const chosen = ready.find((_, i) => (draw -= weights[i]) <= 0) ?? ready.at(-1);
  rng(); // Keep weight, shine and wait draws in their original slots.
  const { member, start } = chosen;
  const from = position(member, start);
  a.track = { slot: member.slot, start, from, to, side: from.x < to[0] ? 1 : -1 };
  return species[member.id];
}

export function release(room, a, reason, at) {
  if (!a.track) return;
  const { slot, to, start } = a.track;
  const member = room.school[slot];
  if (reason === 'landed') {
    room.school[slot] = spawn(room.zone, slot, at + 850, new Set(room.school.map(m => m.id)));
  } else if (at >= start) {
    scatter(member, at, approach(a.track, at), to[0]);
  }
}
