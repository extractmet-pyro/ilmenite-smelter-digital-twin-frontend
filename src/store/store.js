// Minimal reactive store with pub/sub. Holds session, latest KPI, connection status and preferences.
const listeners = new Map();
const safeGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

export const store = {
  sessionId: safeGet('ilm.session', null),
  kpi: null, session: null, alarms: [],
  conn: { mode: 'connecting', lastUpdate: null, latencyMs: null, error: null },
  theme: safeGet('ilm.theme', 'dark'),
  token: safeGet('ilm.token', null),
  set(key, value) {
    this[key] = value;
    if (key === 'sessionId' && value) safeSet('ilm.session', value);
    if (key === 'theme') safeSet('ilm.theme', value);
    if (key === 'token') safeSet('ilm.token', value || '');
    (listeners.get(key) || []).forEach((fn) => { try { fn(value); } catch (e) { console.error(e); } });
    (listeners.get('*') || []).forEach((fn) => { try { fn(key, value); } catch (e) { console.error(e); } });
  },
  on(key, fn) { if (!listeners.has(key)) listeners.set(key, new Set()); listeners.get(key).add(fn); return () => listeners.get(key).delete(fn); },
};
export { safeGet, safeSet };
