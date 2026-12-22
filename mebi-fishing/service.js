import { config as c, zones, signals, baits, skins, rods, exhibit } from './catalog.js';
import { advance, cast, hook, migration, record, resume, snapshot } from './engine.js';
import { stock, attract, release } from './stocking.js';
import { landing } from './school.js';
import { check } from '../src/bank-engine.js';
import { inputEdge, resetInput } from './reeling.js';
import { reelConfig } from './reel-config.js';

const uuid = () => crypto.randomUUID();
const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
  ).join('');
const allowed = (list, n) => Number.isInteger(n) && n >= 0 && n < list.length;
const clean = (s, min, max) => {
  check(typeof s === 'string', 'Tên không hợp lệ');
  const name = s.replace(/[<>&"'\x00-\x1f]/g, '').trim();
  check(name.length >= min && name.length <= max, 'Tên cần từ ' + min + ' đến ' + max + ' ký tự');
  return name;
};
const member = (r, id) => r?.people.find((m) => m.id === id);
const online = (m) => !m.away;
const publicRoom = (r) => ({
  name: r.name,
  zone: r.zone,
  code: r.code,
  size: r.people.length,
  capacity: r.capacity,
  locked: r.locked,
});
const initial = () => ({
  stock: [0, 0, 0, 0],
  level: 1,
  skins: [0],
  skin: 0,
  bait: 0,
  book: {},
  tank: [],
  share: false,
  badges: {},
  settings: { audio: true, vibrate: true, reduced: false, signals: true, others: true },
});
const stats = () => ({ caught: 0, fresh: 0, heavy: null, gross: 0, paid: 0, net: 0, spent: 0 });
function zoneChange(r) {
  if (r.next != null && !r.people.some((m) => m.cast)) {
    r.zone = r.next;
    delete r.school;
    r.next = null;
  }
}
function decide(r, now) {
  const v = r.vote;
  if (!v) return;
  if (v.yes.length * 2 > v.voters.length) {
    r.next = v.zone;
    r.vote = null;
  } else if (now >= v.end || v.no.length * 2 >= v.voters.length) r.vote = null;
}
function challenge(r, m, at, user) {
  const task = r.task;
  if (!task || task.done || at >= task.end || !Object.hasOwn(task.counts, m.id)) return;
  task.counts[m.id]++;
  const values = Object.values(task.counts);
  if (values.every(Boolean) && values.reduce((s, n) => s + n, 0) >= task.goal) {
    task.done = at;
    for (const id of Object.keys(task.counts)) {
      const p = user(id);
      p.frame ??= at;
      p.record = Math.min(p.record ?? Infinity, at - task.start);
    }
  }
}
function finish(ctx, r, m, reason, at) {
  const a = m.cast,
    p = ctx.user(m.id);
  if (!a) return;
  if (reason === 'fault' && a.used) {
    p.stock[a.bait]++;
    ctx.log('refund:' + a.key, m.id, 'FISHING_BAIT_REFUND', { item: a.bait, qty: 1 });
  }
  const result = { key: a.key, reason, at, point: a.point, landing: a.landing };
  if (reason === 'landed') {
    const caught = record(p, a, at);
    if (caught.perfect) {
      caught.reward *= 2;
      caught.perfectMultiplier = 2;
    }
    const ref = 'fishing:catch:' + a.key;
    const net = ctx.money(m.id, caught.reward, 'FISHING_CATCH_REWARD', ref);
    Object.assign(result, caught, { net });
    const s = m.stats;
    s.caught++;
    s.fresh += Number(caught.fresh);
    s.gross += caught.reward;
    s.net += net;
    s.paid += caught.reward - net;
    if (!s.heavy || caught.grams > s.heavy.grams)
      s.heavy = { id: caught.id, grams: caught.grams, shine: caught.shine };
    challenge(r, m, at, ctx.user);
  }
  ctx.log('cast:' + a.key, m.id, reason, {
    ...result,
    version: a.version,
    reelVersion: a.reelVersion ?? 1,
    zone: a.zone,
    skin: a.skin,
    bait: a.bait,
    used: !!a.used,
  });
  release(r, a, reason, at);
  m.result = result;
  p.last = result;
  m.cast = null;
  m.cool = at + c.cooldown;
}
function depart(ctx, r, m, at) {
  if (m.cast) finish(ctx, r, m, m.cast.used ? 'early' : 'cancel', at);
  const p = ctx.user(m.id);
  p.summary = { ...m.stats, room: r.name, at };
  p.room = null;
  r.people = r.people.filter((x) => x !== m);
  if (r.owner === m.id) r.owner = (r.people.find(online) || r.people[0])?.id;
}
const idleCheckpointMs = 2000;

function update(ctx, r, now, returning, coldSeats) {
  now = Math.max(now, r.time);
  r.time = now;
  const outcomes = [];
  for (const m of r.people) {
    // After eviction we may have lost up to one idle checkpoint of presence.
    const grace = coldSeats?.has(m.key) ? idleCheckpointMs : 0;
    if (now - m.seen >= c.lease + grace) m.away ??= m.seen + c.lease;
    const a = m.cast;
    if (a) {
      const end = advance(a, ctx.user(m.id), m.away ?? now, (first, rng) =>
        attract(r, m, a, first, migration(a.zone, a.water)?.id, rng));
      if (end) outcomes.push([m, ...end]);
      else if (m.away && now - m.away + a.paused >= c.pause)
        outcomes.push([m, 'lost', m.away + c.pause - a.paused]);
    }
  }
  for (const [m, reason, when] of outcomes.sort((a, b) => a[2] - b[2])) finish(ctx, r, m, reason, when);
  for (const m of [...r.people]) {
    if (m.away && now - m.away >= c.seat) depart(ctx, r, m, now);
    else if (m.id === returning) {
      if (m.away && m.cast) resume(m.cast, now - m.away);
      m.away = null;
      m.seen = Math.max(m.seen, now);
    }
  }
  decide(r, now);
  zoneChange(r);
}
function join(r, id, p, b, now) {
  check(!p.room, 'Bạn đã có ghế. Hãy tiếp tục phiên hiện tại.');
  check(!r.locked && r.people.length < r.capacity, 'Phòng đã đầy hoặc bị khóa');
  const seat = [0, 1, 2, 3].find((n) => !r.people.some((m) => m.seat === n));
  const m = {
    id,
    seat,
    key: uuid(),
    name: clean(b.name || 'Cần thủ ' + (seat + 1), 1, 24),
    tab: b.tab,
    seen: now,
    stats: stats(),
  };
  r.people.push(m);
  p.room = r.code;
  return m;
}
function purchase(ctx, p, m, b) {
  check(!m?.cast, 'Hãy thu cần trước');
  check(b.version === c.version, 'Giá đã thay đổi, vui lòng tải lại');
  const { item, qty, kind } = b;
  let price;
  if (kind === 'BAIT') {
    check(allowed(baits, item) && [1, 10, 50].includes(qty), 'Gói mồi không hợp lệ');
    price = baits[item].price * qty;
  } else if (kind === 'SKIN') {
    check(allowed(skins, item) && !p.skins.includes(item), 'Skin không hợp lệ hoặc đã có');
    price = skins[item].price;
  } else {
    check(kind === 'ROD' && item === p.level && allowed(rods, item), 'Cấp cần không hợp lệ');
    price = rods[item].price;
  }
  const action = 'FISHING_' + kind + (kind === 'ROD' ? '_UPGRADE' : '_PURCHASE');
  ctx.money(ctx.id, -price, action, 'fishing:buy:' + ctx.id + ':' + b.key);
  if (kind === 'BAIT') p.stock[item] += qty;
  if (kind === 'SKIN') p.skins.push(item);
  if (kind === 'ROD') p.level++;
  if (m) m.stats.spent += price;
  return { price, action, item, qty };
}
function command(ctx, p, r, m, b, now) {
  const a = m.cast;
  if (b.op === 'cast') {
    check(!a && !(m.cool > now) && r.next == null, 'Chưa thể thả câu');
    check(p.stock[p.bait] > 0, 'BAIT_EMPTY');
    check(
      Array.isArray(b.point) &&
        b.point.length === 2 &&
        b.point.every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
      'Chọn điểm trong làn của bạn',
    );
    m.cast = cast(p, r.zone, b.point, now);
    m.cast.landing = landing(r.people, m.key, b.point);
    m.result = null;
  } else if (['hook', 'cancel', 'input'].includes(b.op)) {
    // The step just before this input can itself land the fish. Keep that transaction.
    if (!a && m.result && m.result.key === b.cast) return;
    check(a && b.cast === a.key, 'Lượt câu đã kết thúc');
    if (b.op === 'hook') {
      check(a.phase === 'BITE', 'Chờ phao chìm rồi giật');
      hook(a, now);
    } else if (b.op === 'input') {
      check(a.phase === 'REELING', 'Chưa thể kéo');
      // An in-flight packet sent before a pause must not raise the band on reconnect.
      if (a.reel && b.ready != null && b.ready !== a.ready) return;
      const edges = a.reel && b.edges ? b.edges : [b];
      check(Array.isArray(edges) && edges.length > 0 && edges.length <= reelConfig.inputBatch, 'Gói thao tác không hợp lệ');
      for (const edge of edges) {
        check(
          typeof edge?.held === 'boolean' && Number.isSafeInteger(edge.seq) && edge.seq > 0,
          'Lệnh không hợp lệ',
        );
        if (edge.seq <= (a.seq || 0)) continue;
        // A burst can exceed the available ticks. Acknowledge the prefix so
        // the client can resend the remaining transitions after the next step.
        if (a.reelVersion >= 4 && a.reel.edges.length >= reelConfig.inputBatch) break;
        check(!a.reel || a.reel.edges.length < 12, 'Thao tác quá nhanh');
        inputEdge(a, edge, now);
      }
    } else finish(ctx, r, m, a.used ? 'early' : 'cancel', now);
  } else if (b.op === 'leave') depart(ctx, r, m, now);
  else if (b.op === 'signal') {
    check(
      allowed(signals, b.value) && (!m.signal || now - m.signal.at >= 2000),
      'Mỗi 2 giây gửi một tín hiệu',
    );
    m.signal = { value: b.value, at: now };
  } else if (b.op === 'challenge') {
    check(!r.task || r.task.done || now >= r.task.end, 'Đang có thử thách');
    const list = r.people.filter(online);
    r.task = {
      start: now,
      end: now + c.challenge,
      goal: 3 * list.length,
      counts: Object.fromEntries(list.map((x) => [x.id, 0])),
    };
  } else if (b.op === 'vote') {
    const v = r.vote;
    check(
      v && v.key === b.vote && v.voters.includes(m.id) && ![...v.yes, ...v.no].includes(m.id),
      'Không thể bỏ phiếu',
    );
    v[b.yes === true ? 'yes' : 'no'].push(m.id);
    decide(r, now);
  } else {
    check(r.owner === m.id, 'Chỉ chủ phòng có quyền này');
    if (b.op === 'zone') {
      check(allowed(zones, b.zone) && b.zone !== r.zone && !r.vote && r.next == null, 'Không thể đổi vùng');
      check(r.people.length > 1 || !a, 'Thu cần trước khi đổi vùng');
      r.vote = {
        key: uuid(),
        zone: b.zone,
        voters: r.people.filter(online).map((x) => x.id),
        yes: [m.id],
        no: [],
        end: now + c.vote,
      };
      decide(r, now);
    } else if (b.op === 'lock') r.locked = !!b.locked;
    else if (b.op === 'capacity') {
      check(
        [1, 2, 3, 4].includes(b.size) && b.size >= r.people.length,
        'Không đủ ghế cho người đang giữ chỗ',
      );
      r.capacity = b.size;
    } else if (b.op === 'owner') {
      const next = r.people.find((x) => x.key === b.person && online(x));
      check(next, 'Người chơi không trực tuyến');
      r.owner = next.id;
    } else check(false, 'Lệnh không hợp lệ');
  }
  zoneChange(r);
}

// One pending description per sender and destination. Never route by account or tab id.
function signaling(r, m, b, now) {
  for (const x of r.people) {
    if (x.away) delete x.rtc;
    if (x.rtc) x.rtc.mail = x.rtc.mail.filter(a => a.until > now &&
      r.people.some(y => y.key === a.from && y.rtc?.session === a.session && !y.away));
  }
  if (!m || m.tab !== b.tab) return;
  if (b.op === 'resume' || b.op === 'leave') delete m.rtc;
  if (b.op !== 'poll' || b.seat !== m.key) return;
  const net = b.net;
  if (net?.v !== 1 || typeof net.session !== 'string' || !/^[0-9-]{8,64}$/.test(net.session)) {
    delete m.rtc;
    return;
  }
  if (m.rtc?.session !== net.session) m.rtc = { session: net.session, mail: [] };
  const target = r.people.find(x => x.key === net.to && x !== m);
  if (target?.rtc && target.rtc.session === net.dest &&
      typeof net.sdp === 'string' && net.sdp.length <= 3000 && net.sdp.startsWith('v=0\r\n') &&
      net.sdp.includes('\nm=application ') && !/\nm=(?!application )/.test(net.sdp) &&
      typeof net.round === 'string' && /^[0-9-]{8,64}$/.test(net.round)) {
    target.rtc.mail = target.rtc.mail.filter(a => a.from !== m.key);
    target.rtc.mail.push({ from: m.key, session: net.session, round: net.round, sdp: net.sdp, until: now + 12000 });
  }
  return {
    peers: r.people.filter(x => x !== m && x.rtc).map(x => ({ key: x.key, session: x.rtc.session })),
    mail: m.rtc.mail.splice(0),
  };
}

function view(ctx, r, m, now, tab) {
  const v = r.vote,
    t = r.task;
  return {
    ...publicRoom(r),
    school: r.school,
    me: m.key,
    owner: r.owner === m.id,
    watch: m.tab !== tab,
    stats: m.stats,
    next: r.next,
    event: migration(r.zone, now),
    vote: v && {
      key: v.key,
      zone: v.zone,
      yes: v.yes.length,
      need: Math.floor(v.voters.length / 2) + 1,
      end: v.end,
      can: v.voters.includes(m.id) && ![...v.yes, ...v.no].includes(m.id),
    },
    task: t && {
      start: t.start,
      end: t.end,
      done: t.done,
      goal: t.goal,
      progress: Object.values(t.counts).reduce((s, x) => s + x, 0),
      missing: Object.values(t.counts).filter((x) => !x).length,
    },
    people: r.people.map((x) => {
      const p = ctx.user(x.id),
        result = x.result;
      return {
        key: x.key,
        name: x.name,
        seat: x.seat,
        owner: r.owner === x.id,
        away: !!x.away,
        skin: p.skin,
        signal: x.signal,
        count: t?.counts[x.id],
        cool: x.cool,
        frame: !!p.frame,
        ...snapshot(x.cast, now, x === m),
        ...(x === m
          ? { result, seq: x.cast?.seq }
          : {
              result: result?.id
                ? { id: result.id, shine: result.shine, grams: result.grams, at: result.at, key: result.key, landing: result.landing }
                : null,
              tank: p.share ? p.tank.map((id) => exhibit(p.book, id)) : null,
            }),
      };
    }),
  };
}

function roomContent(room) {
  const { time, idleCheckpoint, people, ...content } = room;
  return JSON.stringify([content, people.map(({ seen, away, ...person }) => ({ ...person, away: away ?? null }))]);
}

export function fishingTransaction(storage, id, b, now, bank, presence) {
  const staged = new Map();
  const result = storage.transactionSync(() => fishing(storage.sql, id, b, now, bank, { presence, staged }));
  // Publish presence after commit. Failed commands must never update the cache.
  for (const [code, seats] of staged) {
    presence.delete(code);
    if (seats.size) presence.set(code, seats);
  }
  while (presence.size > 512) presence.delete(presence.keys().next().value);
  return result;
}

// All reads, inventory changes, membership and ledger writes run in the hub transaction.
export function fishing(sql, id, b, now, bank, idle) {
  sql.exec(`CREATE TABLE IF NOT EXISTS fish_players(id TEXT PRIMARY KEY,data TEXT);
 CREATE TABLE IF NOT EXISTS fish_rooms(code TEXT PRIMARY KEY,data TEXT,public INTEGER,expires INTEGER);
 CREATE INDEX IF NOT EXISTS fish_expiry ON fish_rooms(expires);
 CREATE TABLE IF NOT EXISTS fish_log(ref TEXT PRIMARY KEY,owner TEXT,kind TEXT,at INTEGER,data TEXT);`);
  const one = (q, ...args) => sql.exec(q, ...args).toArray()[0];
  const players = new Map(),
    rooms = new Map(),
    original = new Map(),
    storedRooms = new Map();
  const log = (ref, owner, kind, data) =>
    sql.exec('INSERT INTO fish_log VALUES(?,?,?,?,?)', ref, owner, kind, now, JSON.stringify(data));
  function user(uid) {
    if (!players.has(uid)) {
      const raw = one('SELECT data FROM fish_players WHERE id=?', uid)?.data;
      original.set(uid, raw);
      const p = raw ? JSON.parse(raw) : initial();
      if (!p.starter) {
        const ref = 'fishing:starter:' + uid;
        if (!one('SELECT ref FROM fish_log WHERE ref=?', ref)) {
          p.stock[0] += c.starter;
          log(ref, uid, 'STARTER', { qty: c.starter });
        }
        p.starter = now || 1;
      }
      players.set(uid, p);
    }
    return players.get(uid);
  }
  const ctx = {
    user,
    id,
    log,
    money: (uid, delta, kind, ref) => {
      const net = bank.change(uid, delta, kind, ref);
      log(ref, uid, kind, { delta, net });
      return net;
    },
  };
  const p = user(id),
    op = b.op;
  p.settings.tap ??= false;
  function load(code) {
    if (!code) return;
    if (!rooms.has(code)) {
      const row = one('SELECT data FROM fish_rooms WHERE code=?', code);
      if (!row) return;
      const room = JSON.parse(row.data);
      const seat = member(room, id);
      const returning = seat && (seat.tab === b.tab || op === 'resume') ? id : null;
      const coldSeats = new Set();
      if (idle) {
        const known = new Set();
        const cached = idle.presence.get(code);
        const canRecover = room.idleCheckpoint && !room.people.some(m => m.cast);
        storedRooms.set(code, {
          content: roomContent(room), time: room.time, known,
          seats: new Map(room.people.map(m => [m.key, m.seen])),
        });
        for (const m of room.people) {
          const live = cached?.get(m.key);
          if (live?.tab === m.tab && live.seen >= m.seen && !m.away) {
            m.seen = live.seen;
            known.add(m.key);
          } else if (canRecover) {
            coldSeats.add(m.key);
          }
          if (m.id === returning) known.add(m.key);
        }
      }
      update(ctx, room, now, returning, coldSeats);
      rooms.set(code, room);
    }
    const r = rooms.get(code);
    return r.people.length ? r : null;
  }
  let r = load(p.room),
    m = member(r, id);
  now = Math.max(now, r?.time || 0);
  let preview, available, receipt;
  const key = 'cmd:' + id + ':' + b.key;
  const signature = JSON.stringify(b);
  const repeated =
    !['home', 'poll', 'input', 'preview', 'resume'].includes(op) &&
    one('SELECT data FROM fish_log WHERE ref=?', key);
  if (repeated) {
    const prior = JSON.parse(repeated.data);
    check(prior.signature === signature, 'Mã giao dịch đã được dùng');
    receipt = prior.receipt;
  } else if (op === 'home') {
    available = [];
    for (const { data } of sql
      .exec('SELECT data FROM fish_rooms WHERE public=1 AND expires>? ORDER BY expires DESC LIMIT 100', now)
      .toArray()) {
      const room = JSON.parse(data);
      room.people = room.people.filter((x) => now < x.seen + c.lease + c.seat);
      if (room.people.length && !room.locked) available.push(publicRoom(room));
    }
    for (const { code } of sql.exec('SELECT code FROM fish_rooms WHERE expires<=? LIMIT 12', now).toArray())
      load(code);
  } else if (op === 'resume') {
    if (m) {
      m.tab = b.tab;
      if (m.cast) resetInput(m.cast);
    }
  } else if (op === 'create') {
    check(!p.room, 'Bạn đang trong phòng khác');
    check(allowed(zones, b.zone) && [1, 2, 3, 4].includes(b.size), 'Cấu hình phòng không hợp lệ');
    let token = code();
    while (one('SELECT code FROM fish_rooms WHERE code=?', token)) token = code();
    r = {
      code: token,
      name: clean(b.title, 2, 30),
      zone: b.zone,
      owner: id,
      capacity: b.size,
      public: b.public === true,
      people: [],
      time: now,
    };
    rooms.set(token, r);
    m = join(r, id, p, b, now);
  } else if (op === 'join' || op === 'preview') {
    check(!p.room, 'Bạn đang trong phòng khác');
    const token = String(b.code).trim().toUpperCase();
    check(/^[A-Z2-9]{6}$/.test(token), 'Mã phòng không hợp lệ');
    const room = load(token);
    check(room, 'Phòng không tồn tại hoặc đã đóng');
    if (op === 'preview') preview = publicRoom(room);
    else {
      check(b.zone === room.zone, 'Vùng đã đổi, vui lòng xem lại');
      r = room;
      m = join(r, id, p, b, now);
    }
  } else if (op !== 'poll') {
    check(!m || m.tab === b.tab, 'Tab này chỉ được xem');
    if (op === 'buy') receipt = purchase(ctx, p, m, b);
    else if (op === 'settings') {
      for (const k of Object.keys(p.settings))
        if (typeof b.settings?.[k] === 'boolean') p.settings[k] = b.settings[k];
    } else if (op === 'share') p.share = b.value === true;
    else if (op === 'guide') p.guide = true;
    else if (op === 'tank') {
      check(
        Array.isArray(b.ids) &&
          b.ids.length <= 6 &&
          new Set(b.ids).size === b.ids.length &&
          b.ids.every((x) => typeof x === 'string' && Object.hasOwn(p.book, x)),
        'Bể chỉ chứa tối đa 6 loài đã bắt',
      );
      p.tank = b.ids;
    } else if (op === 'bait' || op === 'skin') {
      check(!m?.cast, 'Đang câu, chưa thể đổi trang bị');
      if (op === 'bait') check(allowed(baits, b.item) && p.stock[b.item] > 0, 'BAIT_EMPTY');
      else check(p.skins.includes(b.item), 'Bạn chưa sở hữu skin này');
      p[op] = b.item;
    } else {
      check(m && m.key === b.seat, 'Phiên câu đã kết thúc');
      command(ctx, p, r, m, b, now);
    }
  }
  if (!repeated && !['home', 'poll', 'input', 'preview', 'resume'].includes(op))
    log(key, id, op, { signature, receipt });
  const net = r && signaling(r, m, b, now);
  for (const [uid, value] of players) {
    const data = JSON.stringify(value);
    if (original.get(uid) !== data) sql.exec('INSERT OR REPLACE INTO fish_players VALUES(?,?)', uid, data);
  }
  for (const room of rooms.values()) {
    const stored = storedRooms.get(room.code);
    if (idle) {
      const live = new Map();
      for (const m of room.people)
        if (!m.away && (stored?.known.has(m.key) || !stored?.seats.has(m.key)))
          live.set(m.key, { seen: m.seen, tab: m.tab });
      idle.staged.set(room.code, live);
    }
    if (!room.people.length) {
      sql.exec('DELETE FROM fish_rooms WHERE code=?', room.code);
      continue;
    }
    stock(room);
    if (idle) {
      const active = room.people.some(m => m.cast);
      const heartbeat = stored && room.people.some(m => stored.seats.get(m.key) !== m.seen);
      if (stored && stored.content === roomContent(room) &&
          (!heartbeat || (!active && room.time - stored.time < idleCheckpointMs))) continue;
      room.idleCheckpoint = !active;
    }
    sql.exec(
      'INSERT INTO fish_rooms VALUES(?,?,?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data,public=excluded.public,expires=excluded.expires',
      room.code,
      JSON.stringify(room),
      Number(room.public),
      Math.max(...room.people.map((x) => x.seen)) + c.lease + c.seat,
    );
  }
  const state = m && p.room === r.code ? view(ctx, r, m, now, b.tab) : null;
  const { room, ...profile } = p;
  return { now, profile, balance: bank.balance(id), available, preview, room: state, receipt, net };
}
