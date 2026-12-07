import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './config.js';

// Each socket is tagged with the signed-in user so order events only reach
// staff and the customer who owns the order.
let wss = null;

export function attachRealtime(server) {
  wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      ws.user = { id: payload.id, role: payload.role };
    } catch {
      ws.close(4401, 'Unauthorized');
      return;
    }
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.send(JSON.stringify({ type: 'CONNECTED' }));
  });

  // Drop dead connections so broadcasts stay cheap.
  const interval = setInterval(() => {
    wss.clients.forEach(ws => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);
  wss.on('close', () => clearInterval(interval));
}

function send(filter, type, payload) {
  if (!wss) return;
  const msg = JSON.stringify({ type, payload, ts: Date.now() });
  wss.clients.forEach(ws => {
    if (ws.readyState === 1 && ws.user && filter(ws.user)) ws.send(msg);
  });
}

const isStaff = u => u.role === 'barista' || u.role === 'admin';

export const realtime = {
  toAll: (type, payload) => send(() => true, type, payload),
  toStaff: (type, payload) => send(isStaff, type, payload),
  toAdmins: (type, payload) => send(u => u.role === 'admin', type, payload),
  toUser: (userId, type, payload) => send(u => u.id === userId, type, payload),
  /** Order events go to staff and to the customer who placed the order. */
  order: (type, order) => send(u => isStaff(u) || u.id === order.customerId, type, order),
  /** Force a specific user's sockets to disconnect (e.g. suspended account). */
  kick: userId => {
    if (!wss) return;
    wss.clients.forEach(ws => { if (ws.user?.id === userId) ws.close(4403, 'Account changed'); });
  }
};
