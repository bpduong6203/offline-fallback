import { createMatch, setInput, snapshot, stepMatch, STEP } from '../volley/physics.js';

export const VOLLEY_SOCKET = '/__game/volley/ws';
export const volleyPages = ['/volley', '/volley/', '/__game/volley'];

export function volleyRequest(url, origin) {
  if (origin) {
    try {
      if (new URL(origin).host !== url.host) return { status: 403 };
    } catch {
      return { status: 403 };
    }
  }
  const code = (url.searchParams.get('room') || '').toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) return { status: 400 };
  return {
    code, create: url.searchParams.get('create') === '1',
    name: (url.searchParams.get('name') || '').trim().slice(0, 20) || 'Bạn'
  };
}

export class VolleyRoomEngine {
  peers = new Map();
  host = null;
  game = null;
  timer = null;
  notice = '';

  connect(peer, options) {
    const { create, name } = options;
    const problem = create && this.peers.size ? 'Mã phòng đã được sử dụng.'
      : !create && !this.peers.size ? 'Phòng này chưa được tạo hoặc đã đóng.'
      : this.game ? 'Trận đấu đang diễn ra. Hãy vào lại khi chủ phòng mở sảnh.'
      : this.peers.size >= 12 ? 'Phòng đã đủ 12 người.' : '';
    if (problem) {
      peer.send({ t: 'error', message: problem });
      peer.close();
      return;
    }

    const id = crypto.randomUUID();
    const coral = [...this.peers.values()].filter(player => player.side === 0).length;
    this.peers.set(id, { id, name, side: coral <= this.peers.size - coral ? 0 : 1, peer });
    this.host ??= id;
    this.notice = '';
    peer.send({ t: 'hello', id });
    this.lobby();
    return id;
  }

  send(message) {
    for (const player of this.peers.values()) player.peer.send(message);
  }

  lobby() {
    this.send({
      t: 'lobby', host: this.host, notice: this.notice,
      players: [...this.peers.values()].map(({ id, name, side }) => ({ id, name, side }))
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
    if (message.t === 'input' && this.game) {
      setInput(this.game, id, message);
    } else if (message.t === 'team' && !this.game && (message.side === 0 || message.side === 1)) {
      const teamSize = [...this.peers.values()].filter(entry => entry.side === message.side).length;
      if (teamSize >= 6 && player.side !== message.side) {
        player.peer.send({ t: 'notice', message: 'Đội này đã đủ 6 người.' });
        return;
      }
      player.side = message.side;
      this.lobby();
    } else if (message.t === 'start' && id === this.host && !this.game) {
      const roster = [...this.peers.values()].map(({ id, name, side }) => ({ id, name, side }));
      if (!roster.some(entry => entry.side === 0) || !roster.some(entry => entry.side === 1)) {
        player.peer.send({ t: 'notice', message: 'Mỗi đội cần ít nhất một người.' });
        return;
      }
      this.game = createMatch(roster);
      this.send({ t: 'match', state: snapshot(this.game) });
      this.run();
    } else if (message.t === 'lobby' && id === this.host && this.game?.phase === 'over') {
      this.game = null;
      this.notice = '';
      this.lobby();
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
      this.send({ t: 'match', state: snapshot(this.game) });
      if (this.game.phase === 'over') this.stop();
    }, 1000 / 24);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  disconnect(id) {
    if (!this.peers.delete(id)) return;
    if (this.host === id) this.host = this.peers.keys().next().value ?? null;
    if (this.game) {
      this.stop();
      this.game = null;
      this.notice = 'Một người đã rời sân. Bạn có thể bắt đầu trận mới.';
    }
    if (this.peers.size) this.lobby();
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
