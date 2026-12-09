// REST + WebSocket client. The app is always served from the same origin as
// the API: by Express on :4000 in production, or by Vite on :5173 in
// development (Vite proxies /api and /ws to :4000). Set VITE_API_ORIGIN to
// point at a different backend.
const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || window.location.origin;

let token = localStorage.getItem('roast_token');
let onUnauthorized = () => {};

export function setToken(t) {
  token = t;
  if (t) localStorage.setItem('roast_token', t);
  else localStorage.removeItem('roast_token');
}
export const getToken = () => token;
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_ORIGIN}/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running on port 4000?');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onUnauthorized(data.error);
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// -------------------------------------------------------------------------
// Live updates (auto-reconnecting WebSocket)
// -------------------------------------------------------------------------
export function openSocket({ onMessage, onStatus }) {
  let socket = null;
  let retryTimer = null;
  let retryDelay = 1000;
  let closed = false;

  const connect = () => {
    if (!token || closed) return;
    const url = API_ORIGIN.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(token);
    socket = new WebSocket(url);
    socket.onopen = () => { retryDelay = 1000; onStatus(true); };
    socket.onmessage = e => {
      try { onMessage(JSON.parse(e.data)); } catch (err) { console.error(err); }
    };
    socket.onclose = e => {
      onStatus(false);
      socket = null;
      if (closed) return;
      if (e.code === 4401 || e.code === 4403) return onUnauthorized();
      retryTimer = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 15000);
    };
  };
  connect();

  return () => {
    closed = true;
    clearTimeout(retryTimer);
    if (socket) {
      socket.onclose = null;
      socket.close();
    }
    onStatus(false);
  };
}
