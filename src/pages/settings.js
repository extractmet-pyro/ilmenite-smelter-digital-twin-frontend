import { E } from '../api/endpoints.js';
import { apiBase } from '../api/client.js';
import { h, clear, toast } from '../utils/dom.js';
import { card } from '../components/controls.js';
import { table } from '../components/tables.js';
import { store, safeSet } from '../store/store.js';
import { connect } from '../api/websocket.js';

const HELP = [
  ['Purpose', 'ILMENITE-SMELT AI is an engineering digital twin, process simulator and supervisory ADVISORY control prototype for DC ilmenite smelting to titania slag and pig iron. It runs on synthetic Industry-X data. It never actuates plant equipment and never overrides independent protection.'],
  ['Getting started', 'A demonstration session (30 MW, 8 m ID) starts automatically. Use Dynamic simulation to start/pause, change speed, inject events and scenarios. Use Furnace configuration to choose a capacity preset (3, 15, 30, 40 MW) or edit dimensions; this creates a new session.'],
  ['Static vs dynamic', 'The Static model page solves the steady-state heat and mass balance (charge calculation). Dynamic pages show time trajectories from the stiff ODE engine with exact element and energy closure; Final inputs & outputs lists cumulative compositions and weights.'],
  ['Reading values', 'Values are labelled measured, estimated, reconciled, predicted or synthetic. Freeze-lining thickness is a model estimate. Animations in the 3D view (arc flicker, particles) are illustrative; colours of wall zones are computed fields.'],
  ['Advisory workflow', 'MPC control centre → Optimise → review explanation, predicted trajectories and supervisor checks → approve/reject/defer. Approval is audited. "Apply to simulated furnace" is available only for simulation/training sessions.'],
  ['Alarms', 'Alarms show the computed fact and an inferred cause separately. Acknowledge in Alarms & diagnostics. Cooling-invalid status inhibits all advice.'],
  ['Roles', 'viewer (read), operator (simulate), process_engineer/metallurgist (configure, approve), model_developer (train), administrator. With AUTH_REQUIRED=false the backend runs as demo-user (process_engineer) and still audits every action.'],
  ['Limitations', 'Reduced-order thermodynamic and property correlations; ideal-solution slag; demonstration kinetics; synthetic ML training data; no plant validation. Plant use requires calibration, OEM limits, HAZOP, MoC, cybersecurity review and commissioning.'],
];
export default {
  title: '24 · Help, connection & administration',
  subtitle: 'Backend URL, theme, authentication, connection diagnostics, audit trail, parameter registry and user help.',
  async render(el) {
    const url = h('input', { value: apiBase(), style: 'width:340px' }); const diag = h('div'); const aud = h('div'); const par = h('div'); const who = h('div');
    const u = h('input', { placeholder: 'username' }); const p = h('input', { placeholder: 'password', type: 'password' });
    el.append(h('div', { class: 'grid g2' },
      card('Backend connection', h('div', {}, h('div', { class: 'row' }, url, h('button', { class: 'primary', onclick: () => { safeSet('ilm.api', url.value.trim()); toast('Saved - reloading', 'success'); setTimeout(() => location.reload(), 500); } }, 'Save & reconnect'),
        h('button', { onclick: () => { safeSet('ilm.api', ''); location.reload(); } }, 'Use build default')), h('div', { class: 'small muted' }, 'Build default comes from VITE_API_BASE_URL (public build variable - never put secrets in VITE_* variables).'), diag)),
      card('Authentication (optional)', h('div', {}, h('div', { class: 'row' }, u, p, h('button', { onclick: async () => { const r = await E.login({ username: u.value, password: p.value }); store.set('token', r.access_token); toast(`Logged in as ${r.role}`, 'success'); connect(); } }, 'Login'),
        h('button', { onclick: () => { store.set('token', null); toast('Logged out'); } }, 'Logout')), who)),
      card('User help', h('div', { class: 'help' }, HELP.map(([t, x]) => h('div', {}, h('h2', {}, t), h('p', {}, x)))), { cls: 'spanall' }),
      card('Parameter & assumption registry', par, { cls: 'spanall' }), card('Audit trail', aud, { cls: 'spanall' })));
    const t0 = performance.now(); let health, ready;
    try { [health, ready] = await Promise.all([E.health(), E.ready()]); } catch (e) { clear(diag).append(h('div', { class: 'err' }, `Not reachable: ${e.message}`)); return; }
    clear(diag).append(table([{ k: 'API base', v: apiBase() }, { k: 'Health', v: health.status }, { k: 'Version', v: health.version }, { k: 'Round trip', v: `${(performance.now() - t0).toFixed(0)} ms` }, { k: 'Database', v: `${ready.database.kind} ok=${ready.database.ok}` },
      { k: 'Control mode', v: ready.control_mode }, { k: 'Actuation enabled', v: String(ready.actuation_enabled) }, { k: 'Telemetry', v: store.conn.mode }, { k: 'Sessions', v: ready.sessions }, { k: 'Model', v: ready.model_version }, { k: 'Server Python', v: ready.python }],
    [{ key: 'k', label: 'Check' }, { key: 'v', label: 'Result' }]));
    clear(who).append(h('div', { class: 'small' }, store.token ? 'Token stored for this browser.' : 'Not logged in (demo mode if backend AUTH_REQUIRED=false).'));
    clear(par).append(table(await E.parameters(), [{ key: 'parameter', label: 'Parameter' }, { key: 'unit', label: 'Unit' }, { key: 'source', label: 'Source' }, { key: 'status', label: 'Status' }]));
    clear(aud).append(table(await E.audit(), [{ key: 'ts_utc', label: 'UTC' }, { key: 'user_name', label: 'User' }, { key: 'action', label: 'Action' }, { key: 'session_id', label: 'Session' }, { key: 'detail', label: 'Detail' }]));
  },
};
