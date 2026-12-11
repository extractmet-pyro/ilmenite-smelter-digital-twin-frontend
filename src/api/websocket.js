// Telemetry: WebSocket (wss on https) with exponential back-off; polling fallback when WS is unavailable.
import { apiBase } from './client.js';
import { E } from './endpoints.js';
import { store } from '../store/store.js';

let ws = null; let retry = 0; let pollTimer = null; let stopped = false;

function apply(msg) {
  if (msg.kpi) store.set('kpi', msg.kpi);
  if (msg.session) store.set('session', msg.session);
  if (msg.alarms) store.set('alarms', msg.alarms);
  store.conn.lastUpdate = Date.now(); store.conn.error = null; store.set('conn', store.conn);
}

function startPolling() {
  if (pollTimer) return;
  store.conn.mode = 'polling'; store.set('conn', store.conn);
  pollTimer = setInterval(async () => {
    try { apply(await E.latest()); } catch (e) { store.conn.error = e.message; store.set('conn', store.conn); }
  }, 3000);
}
function stopPolling() { clearInterval(pollTimer); pollTimer = null; }

export function connect() {
  stopped = false;
  if (ws) { try { ws.close(); } catch { /* ignore */ } }
  const base = apiBase().replace(/^http/, 'ws');
  const url = `${base}/ws/v1/telemetry?session_id=${encodeURIComponent(store.sessionId || '')}${store.token ? `&token=${encodeURIComponent(store.token)}` : ''}`;
  try { ws = new WebSocket(url); } catch { startPolling(); return; }
  ws.onopen = () => { retry = 0; stopPolling(); store.conn.mode = 'websocket'; store.set('conn', store.conn); };
  ws.onmessage = (ev) => { try { apply(JSON.parse(ev.data)); } catch { /* ignore malformed */ } };
  ws.onclose = () => {
    if (stopped) return;
    store.conn.mode = 'reconnecting'; store.set('conn', store.conn); startPolling();
    retry = Math.min(retry + 1, 6); setTimeout(connect, 1000 * 2 ** retry);
  };
  ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
}
export function disconnect() { stopped = true; stopPolling(); if (ws) ws.close(); }
