import { removePlayer, createMatch, setInput, snapshot, stepMatch, STEP } from '../volley/physics.js';

export const VOLLEY_SOCKET = '/__game/volley/ws';
export const volleyPages = ['/volley', '/volley/', '/__game/volley'];

function validLook(value) {
  return Number.isInteger(value) && value >= 0 && value <= 255;
}

export function volleyRequest(url, origin) {
  if (origin) {
    try {
      if (new URL(origin).host !== url.host) return { status: 403 };
    } catch {
      return { status: 403 };
    }
  }
  const code = url.searchParams.get('room');
  if (!['1', '2', '3'].includes(code)) return { status: 400 };
  return {
    code, look: Number(url.searchParams.get('look')), watch: url.searchParams.get('watch') === '1',
    name: (url.searchParams.get('name') || '').trim().slice(0, 20) || 'Bạn'
  };
}

export class VolleyRoomEngine {
  peers = new Map();
  watchers = new Map();
  ready = new Set();
  host = null;
  game = null;
  timer = null;
  notice = '';

  status() {
    return { t: 'status', count: this.peers.size, playing: Boolean(this.game) };
  }

  publish() {
    const status = this.status();
    for (const watcher of this.watchers.values()) watcher.send(status);
  }

  connect(peer, options) {
    const id = crypto.randomUUID();
    if (options.watch) {
      this.watchers.set(id, peer);
      peer.send(this.status());
      return id;
    }
    const { name } = options;
    const problem = this.game ? 'Phòng đang thi đấu. Hãy chọn phòng khác.'
      : this.peers.size >= 12 ? 'Phòng đã đủ 12 người.' : '';
    if (problem) {
      peer.send({ t: 'error', message: problem });
      peer.close();
      return;
    }

    const coral = [...this.peers.values()].filter(player => player.side === 0).length;
    const look = validLook(options.look) ? options.look : 0;
    this.peers.set(id, { id, name, look, side: coral <= this.peers.size - coral ? 0 : 1, peer });
    this.host ??= id;
    this.notice = '';
    peer.send({ t: 'hello', id });
    this.lobby();
    this.publish();
    return id;
  }

  send(message) {
    for (const player of this.peers.values()) player.peer.send(message);
  }

  lobby() {
    this.send({
      t: 'lobby', host: this.host, notice: this.notice,
      players: [...this.peers.values()].map(({ id, name, side, look }) => ({ id, name, side, look }))
    });
  }

  receive(id, raw) {
    const player = this.peers.get(id);
    if (!player || typeof raw !== 'string' || raw.length > 512) return;
    const now = Date.now();
    if (!player.windowStart || now - player.windowStart >= 1000) {
      player.windowStart = now;
      player.messages = 0;
    }
    if (++player.messages > 75) return;

    let message;
    try { message = JSON.parse(raw); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (message.t === 'ping' && Number.isFinite(message.sent)) {
      player.probe = now;
      player.peer.send({ t: 'pong', sent: message.sent, probe: now });
    } else if (message.t === 'echo' && player.probe && message.probe === player.probe) {
      player.rtt = Math.max(0, Math.min(240, now - player.probe));
      player.probe = null;
    } else if (message.t === 'input' && this.game) {
      const avatar = this.game.players.find(entry => entry.id === id);
      if (!avatar) return;
      if (Number.isSafeInteger(message.seq)) {
        if (message.seq <= (avatar.ack ?? 0)) return;
        avatar.ack = message.seq;
      }
      avatar.latency = Math.min(0.12, (player.rtt ?? 0) / 2000 + 0.025);
      setInput(this.game, id, message);
    } else if (message.t === 'look' && !this.game && validLook(message.look) && message.look !== player.look) {
      player.look = message.look;
      this.lobby();
    } else if (message.t === 'team' && !this.game && (message.side === 0 || message.side === 1)) {
      const teamSize = [...this.peers.values()].filter(entry => entry.side === message.side).length;
      if (teamSize >= 6 && player.side !== message.side) {
        player.peer.send({ t: 'notice', message: 'Đội này đã đủ 6 người.' });
        return;
      }
      player.side = message.side;
      this.lobby();
    } else if (message.t === 'start' && id === this.host && !this.game) {
      this.startMatch();
    } else if (message.t === 'again' && this.game?.phase === 'over' && !this.ready.has(id)) {
      this.ready.add(id);
      this.checkRematch();
    }
  }

  startMatch() {
    const roster = [...this.peers.values()].map(({ id, name, side, look }) => ({ id, name, side, look }));
    if (new Set(roster.map(player => player.side)).size < 2) {
      this.peers.get(this.host)?.peer.send({ t: 'notice', message: 'Mỗi đội cần ít nhất một người.' });
      return;
    }
    this.ready.clear();
    this.game = createMatch(roster);
    this.publish();
    this.broadcastMatch();
    this.run();
  }

  checkRematch() {
    if (this.ready.size !== this.peers.size) {
      this.broadcastMatch();
      return;
    }
    if (new Set([...this.peers.values()].map(player => player.side)).size === 2) {
      this.startMatch();
      return;
    }
    this.ready.clear();
    this.game = null;
    this.notice = 'Đang chờ thêm người vào đội còn trống.';
    this.lobby();
    this.publish();
  }

  broadcastMatch() {
    const ready = this.game.phase === 'over' ? [...this.ready] : undefined;
    for (const { id, peer } of this.peers.values()) {
      peer.send({ t: 'match', host: this.host, ready, state: snapshot(this.game, id) });
    }
  }

  run() {
    let previous = Date.now();
    let accumulator = 0;
    this.timer = setInterval(() => {
      const now = Date.now();
      accumulator += Math.min(0.1, (now - previous) / 1000);
      previous = now;
      while (accumulator >= STEP) {
        stepMatch(this.game);
        accumulator -= STEP;
      }
      this.broadcastMatch();
      if (this.game.phase === 'over') this.stop();
    }, 1000 / 24);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  disconnect(id) {
    if (this.watchers.delete(id) || !this.peers.delete(id)) return;
    if (this.host === id) this.host = this.peers.keys().next().value ?? null;
    this.ready.delete(id);
    if (this.game?.phase === 'over' && this.peers.size) {
      removePlayer(this.game, id);
      this.publish();
      this.checkRematch();
      return;
    }
    if (this.game) {
      const teams = new Set([...this.peers.values()].map(player => player.side));
      if (teams.size === 2) {
        removePlayer(this.game, id);
        this.publish();
        this.broadcastMatch();
        return;
      }
      this.stop();
      this.game = null;
      this.notice = 'Một đội đã hết người. Hãy đợi thêm người để bắt đầu trận mới.';
    }
    if (this.peers.size) this.lobby();
    this.publish();
  }
}

export class VolleyRoom {
  engine = new VolleyRoomEngine();

  fetch(request) {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Cần WebSocket', { status: 426 });
    }
    const options = volleyRequest(new URL(request.url), request.headers.get('Origin'));
    if (options.status) return new Response(null, { status: options.status });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const id = this.engine.connect({
      send: message => {
        if (server.readyState === 1) server.send(JSON.stringify(message));
      },
      close: () => server.close(1000)
    }, options);
    if (id) {
      server.addEventListener('message', event => this.engine.receive(id, event.data));
      server.addEventListener('close', () => {
        this.engine.disconnect(id);
        if (server.readyState === 2) server.close();
      });
      server.addEventListener('error', () => this.engine.disconnect(id));
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}
