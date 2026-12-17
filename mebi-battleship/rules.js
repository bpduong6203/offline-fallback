export const ships = {
  CARRIER: [5, 'Tàu sân bay'],
  BATTLESHIP: [4, 'Thiết giáp hạm'],
  CRUISER: [3, 'Tuần dương hạm'],
  SUBMARINE: [3, 'Tàu ngầm'],
  DESTROYER: [2, 'Khu trục hạm'],
};
export const types = Object.keys(ships);
export const rules = { classic: 'Classic · Từng phát', salvo: 'Salvo · Bắn loạt', secret: 'Salvo bí mật' };
export const levels = ['Dễ', 'Vừa', 'Khó'];
export const config = {
  version: 3,
  sink: 10,
  placement: 90000,
  disconnect: 60000,
};
export const validStake = (n) => Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(2 * n);
export function quote(stake) {
  const pot = 2 * stake;
  const fee = Math.round(pot / 5);
  return { pot, fee, prize: pot - fee };
}
export const cells = Array.from({ length: 100 }, (_, i) => i);
export const label = (i) => 'ABCDEFGHIJ'[Math.floor(i / 10)] + ((i % 10) + 1);
export const valid = (i) => Number.isInteger(i) && i >= 0 && i < 100;
export function check(ok, message) {
  if (!ok) throw new Error(message);
}
const directions = [1, 10, -1, -10];
export const clockwise = (step) => directions[(directions.indexOf(step) + 1) % directions.length];
export function body({ type, at, step }) {
  check(types.includes(type) && directions.includes(step), 'Tàu hoặc hướng không hợp lệ');
  const line = Array.from({ length: ships[type][0] }, (_, i) => at + i * step);
  check(
    valid(at) && valid(line.at(-1)) &&
      (Math.abs(step) === 10 || Math.floor(at / 10) === Math.floor(line.at(-1) / 10)),
    'Tàu vượt mép biển',
  );
  return line;
}
export function rotateShip(ship) {
  const line = body(ship);
  // Even lengths snap to the upper/left middle cell regardless of bow direction.
  const half = (line.length - 1) / 2;
  const pivot = Math.min(...line) + Math.floor(half) * Math.abs(ship.step);
  const step = clockwise(ship.step);
  const at = pivot - (step > 0 ? Math.floor(half) : Math.ceil(half)) * step;
  const rotated = { type: ship.type, at, step };
  body(rotated);
  return rotated;
}
export function validate(fleet, full = true) {
  check(Array.isArray(fleet) && fleet.length <= 5 && (!full || fleet.length === 5), 'Cần đủ 5 tàu');
  check(new Set(fleet.map((p) => p.type)).size === fleet.length, 'Trùng loại tàu');
  const occupied = fleet.flatMap(body);
  check(new Set(occupied).size === occupied.length, 'Vị trí đã có tàu');
  return fleet.map(({ type, at, step }) => ({ type, at, step }));
}
const options = Object.fromEntries(
  types.map((type) => [
    type,
    cells.flatMap((at) =>
      [1, 10].flatMap((step) => {
        const p = { type, at, step };
        try {
          return [{ p, line: body(p) }];
        } catch {
          return [];
        }
      }),
    ),
  ]),
);
export function randomFleet(random = Math.random, initial = []) {
  function fill(fleet, used) {
    const type = types.find((t) => !fleet.some((p) => p.type === t));
    if (!type) return fleet;
    const choices = options[type].filter((o) => o.line.every((i) => !used.has(i)));
    while (choices.length) {
      const [{ p, line }] = choices.splice(Math.floor(random() * choices.length), 1);
      const result = fill([...fleet, { ...p }], new Set([...used, ...line]));
      if (result) return result;
    }
  }
  return fill(initial, new Set(initial.flatMap(body))) || fill([], new Set());
}
export const sunk = (shots) => shots.filter((s) => s.result === 'SUNK');
export const quota = (rule, shots, incoming) =>
  Math.min(100 - shots.length, rule === 'classic' ? 1 : 5 - sunk(incoming).length);
export function resolve(fleet, shots, targets, count, rule) {
  check(
    Array.isArray(targets) && targets.length === count && targets.every(valid),
    'Chọn đủ mục tiêu trên biển',
  );
  const seen = new Set(shots.map((s) => s.at));
  check(new Set(targets).size === count && targets.every((i) => !seen.has(i)), 'Tọa độ bị trùng');
  return targets.map((at) => {
    seen.add(at);
    const ship = fleet.find((p) => body(p).includes(at));
    if (!ship) return { at, result: 'MISS' };
    const line = body(ship),
      dead = line.every((i) => seen.has(i));
    return {
      at,
      result: dead ? 'SUNK' : 'HIT',
      ...((dead || rule !== 'secret') && { type: ship.type }),
      ...(dead && rule !== 'secret' && { line }),
    };
  });
}
export function aim(shots, count, level, random = Math.random) {
  const seen = new Map(shots.map((s) => [s.at, s]));
  const dead = sunk(shots),
    blocked = new Set(dead.flatMap((s) => s.line || [s.at]));
  const hits = shots.filter((s) => s.result === 'HIT' && !blocked.has(s.at));
  const scores = cells.map(() => random());
  if (level === 1) {
    for (const i of cells) scores[i] += (i + Math.floor(i / 10)) % 2;
    for (const { at, type } of hits)
      for (const d of [-10, 10, -1, 1]) {
        const i = at + d;
        if (!valid(i) || Math.abs((i % 10) - (at % 10)) > 1) continue;
        scores[i] += hits.some(
          (h) => h.at === at - d && h.type === type && Math.abs((h.at % 10) - (at % 10)) <= 1,
        )
          ? 20
          : 4;
      }
  }
  if (level === 2)
    for (const type of types) {
      if (dead.some((s) => s.type === type)) continue;
      const known = hits.filter((h) => h.type === type);
      for (const { line } of options[type]) {
        if (
          !known.every((h) => line.includes(h.at)) ||
          line.some((i) => {
            const s = seen.get(i);
            return blocked.has(i) || (s && (s.result === 'MISS' || (s.type && s.type !== type)));
          })
        )
          continue;
        const weight =
          1 +
          100 ** Math.min(3, line.filter((i) => seen.has(i)).length) *
            (line.some((i) => seen.has(i)) ? 1 : 0);
        for (const i of line) scores[i] += weight;
      }
    }
  return cells
    .filter((i) => !seen.has(i))
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, count);
}
