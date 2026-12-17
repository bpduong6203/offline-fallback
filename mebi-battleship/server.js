import { series, action, connect, place, tick, view } from './game.js';
import { check, config, quote, validStake } from './rules.js';
import { dispatch } from '../src/bank-store.js';
import { gearDefault } from './catalog.js';
import { getMeritIdentity } from '../src/mebi-merit-api.js';

const final = (g) => ['finished', 'cancelled'].includes(g.phase);
const token = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
  ).join('');
async function wallet(env, id, data) {
  const response = await env.MERIT.get(env.MERIT.idFromName(id)).fetch(
    new Request('https://merit.internal/naval', { method: 'POST', body: JSON.stringify(data) }),
  );
  const result = await response.json();
  check(response.ok, result.error || 'Ví đang bận');
  return result;
}
async function wager(env, body) {
  const response = await dispatch(env, { path: 'naval-wager', body });
  const result = await response.json();
  check(response.ok, result.error || 'Không thể xử lý tiền cược');
  return result;
}
export class Harbor {
  constructor(storage, env) {
    this.db = storage;
    this.env = env;
    this.queue = Promise.resolve();
    this.run('CREATE TABLE IF NOT EXISTS dock (k TEXT PRIMARY KEY,data TEXT,due INTEGER)');
    this.run('CREATE INDEX IF NOT EXISTS schedule ON dock(due)');
  }
  run(q, ...args) {
    return this.db.sql.exec(q, ...args);
  }
  get(k) {
    return JSON.parse(this.run('SELECT data FROM dock WHERE k=?', k).toArray()[0]?.data ?? 'null');
  }
  put(k, data, due = null) {
    this.run('INSERT OR REPLACE INTO dock VALUES(?,?,?)', k, JSON.stringify(data), due);
  }
  serial(fn) {
    const job = this.queue.then(fn);
    this.queue = job.catch(() => {});
    return job;
  }
  async reserve(g) {
    check(this.env.MEBI_BANK_ENABLED === '1', 'Mebi Bank đang bảo trì');
    const sources = await Promise.all(
      g.players.map(async (player) => {
        const source = this.env.MERIT.idFromName(player.id);
        const response = await this.env.MERIT.get(source).fetch(
          new Request('https://merit.internal/bank/overview', {
            method: 'POST',
            headers: { 'X-Bank-Method': 'GET' },
            body: '{}',
          }),
        );
        check(response.ok, 'Không thể đồng bộ ví với Mebi Bank');
        await response.json();
        return source.toString();
      }),
    );
    const key = crypto.randomUUID();
    // Durable compensation if a hold succeeds but saving the game fails or the response is lost.
    const rollback = 'pot:' + key;
    this.put(rollback, { action: 'close', key, winner: null }, Date.now());
    if (this.db.setAlarm) await this.db.setAlarm(Date.now() + 1000);
    try {
      await wager(this.env, { action: 'hold', key, sources, stake: g.stake });
    } catch (error) {
      await this.flush();
      throw error;
    }
    g.escrow = key;
    // Both players just confirmed. A rematch vote can be older than the disconnect grace period.
    g.started = Date.now();
    g.deadline = g.started + config.placement;
    for (const player of g.players) player.seen = g.started;
    return rollback;
  }
  save(g, now) {
    let due = null;
    if (!final(g)) {
      if (g.paused) due = now + 1000;
      else if (g.phase === 'waiting' || g.phase === 'between') due = g.deadline || null;
      else if (!g.players[1]?.bot) due = Math.min(g.deadline, ...g.players.map((p) => p.seen + 6000));
      else due = g.deadline || null;
    }
    if (g.escrow && final(g) && !this.get('pot:' + g.escrow)) {
      this.put('pot:' + g.escrow, { action: 'close', key: g.escrow, winner: g.winner }, now);
    }
    for (const [i, p] of g.players.entries()) {
      if (p.bot) continue;
      const add = (key, amount) => {
        if (amount && !this.get(key)) this.put(key, { amount, user: p.id }, now);
      };
      for (const r of g.records) add('naval:sunk:' + r.matchId + ':' + p.id, r.coins[i]);
      if (final(g)) {
        if (this.get('active:' + p.id) === g.seriesId) this.put('active:' + p.id, null);
        const list = this.get('past:' + p.id) || [];
        if (!list.includes(g.seriesId)) {
          this.put('past:' + p.id, [g.seriesId, ...list].slice(0, 30));
          if (
            !i &&
            g.players.length === 2 &&
            !g.players[1].bot &&
            ['Rời trận', 'Đầu hàng'].includes(g.reason)
          ) {
            const pair =
              'forfeits:' +
              g.players
                .map((p) => p.id)
                .sort()
                .join(':');
            const prior = this.get(pair) || { count: 0 };
            this.put(pair, { count: prior.count + 1, last: now, seriesId: g.seriesId });
          }
        }
      } else if (this.get('active:' + p.id) !== g.seriesId) this.put('active:' + p.id, g.seriesId);
    }
    this.put('game:' + g.seriesId, g, due);
  }
  async flush() {
    const now = Date.now();
    const pending = this.run('SELECT k,data,due FROM dock WHERE due<=? ORDER BY due LIMIT 50', now).toArray();
    for (const { k, data, due } of pending) {
      const entry = JSON.parse(data);
      if (k.startsWith('game:')) {
        // A late alarm after a service interruption is not evidence of a player disconnect.
        if (now - due > 15000 && ['placing', 'playing'].includes(entry.phase) && !entry.players[1].bot) {
          const gap = now - due;
          entry.deadline += gap;
          if (entry.paused) entry.paused += gap;
          entry.offline = entry.offline.map((t) => (t ? t + gap : 0));
          for (const player of entry.players) player.seen += gap;
          entry.seq++;
        }
        tick(entry, now);
        this.db.transactionSync(() => this.save(entry, now));
      } else if (k.startsWith('pot:')) {
        try {
          const { net } = await wager(this.env, entry);
          this.put(k, { ...entry, net });
        } catch {
          this.put(k, entry, now + 10000);
        }
      } else {
        try {
          const { net } = await wallet(this.env, entry.user, { op: 'reward', amount: entry.amount, key: k });
          this.put(k, { ...entry, net });
        } catch {
          this.put(k, entry, now + 10000);
        }
      }
    }
    const due = this.run('SELECT MIN(due) AS t FROM dock').toArray()[0]?.t;
    if (due && this.db.setAlarm) {
      const alarm = await this.db.getAlarm();
      if (!alarm || alarm <= now || alarm > due) await this.db.setAlarm(due);
    }
  }
  render(g, i) {
    const data = view(g, i),
      id = g.players[i].id;
    const pay = (key, amount) => ({ amount, net: amount ? this.get(key)?.net : 0 });
    data.payments = g.records.map((r) => pay('naval:sunk:' + r.matchId + ':' + id, r.coins[i]));
    if (g.escrow && final(g)) {
      const amount = g.winner == null ? g.stake : g.winner === i ? quote(g.stake).prize : 0;
      data.payments.push({ amount, net: this.get('pot:' + g.escrow)?.net?.[i] });
    }
    // Historical rewards are receipts only. Never enqueue a fixed win credit.
    if (g.version === 1 && g.winner === i && g.bonus)
      data.payments.push(pay('naval:win:' + g.seriesId + ':' + id, g.bonus));
    return data;
  }
  async handle(id, b) {
    check(typeof b.tab === 'string' && b.tab.length <= 64, 'Phiên không hợp lệ');
    const op = b.op;
    const active = () => this.get('active:' + id);
    const game = (s) => this.get('game:' + s);
    if (op === 'tutorial') {
      this.put('tutorial:' + id, true);
      return {};
    }
    if (['home', 'buy', 'equip'].includes(op)) {
      const bag = await wallet(this.env, id, b);
      const current = active();
      if (current && op === 'equip') {
        const g = game(current);
        g.players.find((p) => p.id === id).gear = bag.gear;
        this.db.transactionSync(() => this.save(g, Date.now()));
      }
      const past = (this.get('past:' + id) || []).map((s) => {
        const g = game(s),
          me = g.players.findIndex((p) => p.id === id);
        return {
          seriesId: s,
          score: [g.score[me], g.score[1 - me]],
          rule: g.rule,
          started: g.started,
          phase: g.phase,
          winner: g.winner === me,
        };
      });
      return { bag, past, active: active(), tutorial: this.get('tutorial:' + id) };
    }
    const now = Date.now();
    const receipt = 'cmd:' + id + ':' + b.id;
    const repeat = op === 'poll' ? null : this.get(receipt);
    if (repeat) {
      check(repeat.payload === JSON.stringify(b), 'Trùng mã lệnh');
      const g = game(repeat.seriesId);
      return {
        game: this.render(
          g,
          g.players.findIndex((p) => p.id === id),
        ),
      };
    }
    let g, i;
    if (['create', 'bot', 'join', 'preview'].includes(op)) {
      check(!active(), 'Bạn đang có trận. Hãy tiếp tục hoặc rời trận trước.');
      if (['join', 'preview'].includes(op)) {
        const code = String(b.code).trim().toUpperCase();
        const rate = this.get('limit:' + id) || [];
        const recent = rate.filter((t) => now - t < 60000);
        check(recent.length < 24, 'Thử lại sau một phút');
        this.put('limit:' + id, [...recent, now]);
        check(/^[A-Z2-9]{6}$/.test(code), 'Mã phòng không hợp lệ');
        g = game(this.get('code:' + code));
        check(g, 'Không tìm thấy phòng');
        check(g.phase === 'waiting' && now < g.deadline, 'Phòng đầy hoặc mã đã hết hạn');
        if (op === 'preview')
          return {
            preview: { rule: g.rule, format: g.format, code, host: g.players[0].name, stake: g.stake },
          };
        check(validStake(g.stake) && b.stake === g.stake, 'Mức cược phải bằng mức của chủ phòng');
      }
      const { gear, balance } = await wallet(this.env, id, { op: 'home' });
      if (op === 'create') {
        check(validStake(b.stake), 'Nhập số Công Đức cược nguyên dương');
        check(balance >= b.stake, 'Không đủ Công Đức để tạo phòng');
      }
      const p = {
        id,
        gear,
        seen: now,
        tab: b.tab,
        name: String(b.name || 'Thuyền trưởng')
          .replace(/[<>&"']/g, '')
          .slice(0, 24),
      };
      if (g) {
        i = 1;
        g.players[0].seen = now;
        g.players.push(p);
        place(g, now);
      } else {
        i = 0;
        let code = token();
        while (this.get('code:' + code)) code = token();
        const players = [p];
        if (op === 'bot') players.push({ name: 'Hải Âu', bot: true, gear: gearDefault() });
        g = series(code, players, b, now);
      }
    } else {
      check(typeof b.seriesId === 'string', 'Thiếu mã trận');
      g = game(b.seriesId);
      i = g?.players.findIndex((p) => p.id === id);
      check(i >= 0, 'Không tìm thấy trận');
      if (op === 'replay') {
        check(final(g), 'Trận chưa kết thúc');
        return { game: this.render(g, i) };
      }
      if (op === 'resume') g.players[i].tab = b.tab;
      check(g.players[i].tab === b.tab, 'Phiên cũ đã được thay thế');
      if (
        op === 'poll' &&
        !g.rematch &&
        !g.paused &&
        (!g.deadline || now < g.deadline) &&
        (final(g) || g.phase === 'waiting' || now - g.players[i].seen < 1800)
      ) {
        return { game: this.render(g, i) };
      }
      tick(g, now);
      connect(g, i, now);
      tick(g, now);
      if (!['poll', 'resume'].includes(op)) {
        if (op === 'again' && !g.players[1]?.bot)
          check(validStake(g.stake) && b.stake === g.stake, 'Cần xác nhận lại mức cược');
        if (op === 'again')
          check(!g.rematch && g.players.every((p) => p.bot || !this.get('active:' + p.id)), 'Đã có trận mới');
        if (['next', 'again'].includes(op)) {
          for (const p of g.players) if (!p.bot) p.gear = (await wallet(this.env, p.id, { op: 'home' })).gear;
        }
        g = action(g, i, b, now);
      }
      if (g.rematch) {
        const next = game(g.rematch);
        return { game: this.render(next, i) };
      }
    }
    const hold = op === 'join' || (op === 'again' && g.seriesId !== b.seriesId && !g.players[1].bot);
    const rollback = hold ? await this.reserve(g) : null;
    this.db.transactionSync(() => {
      if (rollback) this.run('DELETE FROM dock WHERE k=?', rollback);
      if (op === 'again' && g.seriesId !== b.seriesId) {
        const old = game(b.seriesId);
        old.rematch = g.seriesId;
        this.put('game:' + old.seriesId, old);
      }
      if (op === 'create') this.put('code:' + g.code, g.seriesId);
      if (!['poll', 'resume'].includes(op))
        this.put(receipt, { seriesId: g.seriesId, payload: JSON.stringify(b) });
      this.save(g, now);
    });
    await this.flush();
    return { game: this.render(g, i) };
  }
  request(id, b) {
    return this.serial(async () => {
      try {
        await this.flush();
        return Response.json({ ...(await this.handle(id, b)), now: Date.now() });
      } catch (e) {
        return Response.json({ error: e.message }, { status: 409 });
      }
    });
  }
}
export class MebiBattleShipRoom {
  constructor(ctx, env) {
    this.harbor = new Harbor(ctx.storage, env);
  }
  async fetch(request) {
    const { id, b } = await request.json();
    return this.harbor.request(id, b);
  }
  alarm() {
    return this.harbor.serial(() => this.harbor.flush());
  }
}
export async function navalApi(request, env, local) {
  const origin = request.headers.get('origin');
  if (
    request.method !== 'POST' ||
    (origin && origin !== new URL(request.url).origin) ||
    !request.headers.get('content-type')?.startsWith('application/json')
  )
    return new Response(null, { status: 403 });
  if (!env?.MERIT || (!local && !env.NAVAL))
    return Response.json({ error: 'Dịch vụ chưa sẵn sàng' }, { status: 503 });
  const body = await request.text();
  if (body.length > 4096) return new Response(null, { status: 413 });
  let b;
  try {
    b = JSON.parse(body);
  } catch {}
  if (!b || typeof b.id !== 'string' || !/^[-\w]{8,64}$/.test(b.id))
    return Response.json({ error: 'Sai mã lệnh' }, { status: 400 });
  const { id, cookie } = await getMeritIdentity(request, env);
  const result = local
    ? await local.request(id, b)
    : await env.NAVAL.get(env.NAVAL.idFromName('harbor-v1')).fetch(
        new Request('https://naval.internal/', { method: 'POST', body: JSON.stringify({ id, b }) }),
      );
  const response = new Response(result.body, result);
  if (cookie) response.headers.set('Set-Cookie', cookie);
  return response;
}
