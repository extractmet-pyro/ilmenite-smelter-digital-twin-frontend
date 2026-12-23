// Minimal pub/sub state store.
const listeners = {};
export const store = {
  health: null, meta: null, steady: null, session: null, sessionState: null, history: [], lastSeq: 0,
  presets: null, scenarios: null, materials: null, mpcConfig: null,
  on(ev, fn) { (listeners[ev] = listeners[ev] || new Set()).add(fn); return () => listeners[ev].delete(fn); },
  emit(ev, data) { (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); },
  pushRecords(recs) {
    let added = 0;
    for (const r of recs) {
      if (r.seq > this.lastSeq) { this.history.push(r); this.lastSeq = r.seq; added++; }
    }
    if (this.history.length > 4000) this.history = this.history.slice(-4000);
    if (added) this.emit("records", recs);
    return added;
  },
  latest() { return this.history.length ? this.history[this.history.length - 1] : null; },
  series(key, sub) {
    return this.history.map((r) => [r.t_h, sub ? (r[key] || {})[sub] : r[key]]);
  },
};
