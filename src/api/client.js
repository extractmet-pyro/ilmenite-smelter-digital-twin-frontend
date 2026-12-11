// REST client: base URL from VITE_API_BASE_URL (public, no secrets) or user override; timeout, retry, error states.
import { store, safeGet } from '../store/store.js';
import { toast } from '../utils/dom.js';

export function apiBase() {
  const override = safeGet('ilm.api', '');
  return (override || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
}

export async function api(path, { method = 'GET', body, params, timeout = 30000, quiet = false, raw = false, form } = {}) {
  const url = new URL(apiBase() + path);
  const sid = store.sessionId;
  const p = { ...(params || {}) };
  if (sid && p.session_id === undefined && method === 'GET') p.session_id = sid;
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && url.searchParams.set(k, v));
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  const headers = {};
  if (store.token) headers.Authorization = `Bearer ${store.token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body && sid && body.session_id === undefined && typeof body === 'object' ? { session_id: sid, ...body } : body); }
  const t0 = performance.now();
  try {
    const r = await fetch(url, { method, headers, body: payload, signal: ctrl.signal });
    store.conn.latencyMs = performance.now() - t0;
    if (!r.ok) {
      let detail = r.statusText; try { detail = (await r.json()).detail || detail; } catch { /* non-JSON */ }
      if (r.status === 404 && String(detail).includes('session')) { store.set('sessionId', null); }
      throw new Error(`${r.status}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
    }
    if (raw) return r;
    const ct = r.headers.get('content-type') || '';
    return ct.includes('json') ? r.json() : r.text();
  } catch (e) {
    const msg = e.name === 'AbortError' ? `Timeout calling ${path}` : e.message;
    if (!quiet) toast(msg, 'error');
    throw new Error(msg);
  } finally { clearTimeout(t); }
}

export async function pollJob(jobId, onProgress, intervalMs = 1500) {
  for (;;) {
    const j = await api(`/api/v1/jobs/${jobId}`, { quiet: true });
    onProgress && onProgress(j);
    if (['succeeded', 'failed', 'cancelled'].includes(j.status)) return j;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
