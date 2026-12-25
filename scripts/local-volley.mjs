import { WebSocketServer } from 'ws';
import { VolleyRoomEngine, VOLLEY_SOCKET, volleyRequest } from '../src/volley-room.js';

export function localVolley() {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 512 });
  const rooms = new Map();
  return {
    upgrade(req, socket, head) {
      if (req.url?.split('?')[0] !== VOLLEY_SOCKET) return false;
      const url = new URL(req.url, 'http://' + req.headers.host);
      const options = volleyRequest(url, req.headers.origin);
      if (options.status) {
        socket.end('HTTP/1.1 ' + options.status + ' Invalid request\r\nConnection: close\r\n\r\n');
        return true;
      }
      sockets.handleUpgrade(req, socket, head, ws => {
        const room = rooms.get(options.code) ?? new VolleyRoomEngine();
        const id = room.connect({
          send: message => { if (ws.readyState === 1) ws.send(JSON.stringify(message)); },
          close: () => ws.close()
        }, options);
        if (!id) return;
        rooms.set(options.code, room);
        ws.on('message', (data, binary) => {
          if (!binary) room.receive(id, data.toString());
        });
        const leave = () => {
          room.disconnect(id);
          if (!room.peers.size && !room.watchers.size && rooms.get(options.code) === room) rooms.delete(options.code);
        };
        ws.on('close', leave);
        ws.on('error', leave);
      });
      return true;
    },
    close() {
      for (const room of rooms.values()) room.stop();
      for (const ws of sockets.clients) ws.terminate();
      sockets.close();
    }
  };
}
