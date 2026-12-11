import './css/main.css';
import { renderNavbar } from './components/navbar.js';
import { renderSidebar } from './components/sidebar.js';
import { route } from './router.js';
import { store } from './store/store.js';
import { E } from './api/endpoints.js';
import { connect } from './api/websocket.js';
import { h, clear, toast } from './utils/dom.js';
import { fmt } from './utils/format.js';

document.documentElement.dataset.theme = store.theme;
renderNavbar(document.getElementById('navbar'), {
  onTheme: () => { const t = store.theme === 'dark' ? 'light' : 'dark'; store.set('theme', t); document.documentElement.dataset.theme = t; route(); },
  onMenu: () => document.getElementById('sidebar').classList.toggle('open'),
});
renderSidebar(document.getElementById('sidebar'));

const sb = document.getElementById('statusbar');
function status() {
  const s = store.session; const k = store.kpi;
  clear(sb).append(h('span', {}, 'Mode: ', h('b', {}, 'SIMULATION / ADVISORY - actuator writes disabled')),
    h('span', {}, 'Model: ', h('b', {}, s?.model_version || '–')),
    h('span', { class: 'hide-sm' }, 'Solver: ', h('b', {}, k ? `${k.solver} ${fmt(k.solver_ms, 0)} ms` : '–')),
    h('span', { class: 'hide-sm' }, 'Data: ', h('b', {}, 'synthetic (Industry-X demonstration)')),
    h('span', { class: 'hide-sm' }, 'Build: ', h('b', {}, __BUILD_TIME__.slice(0, 16))));
}
store.on('kpi', status); store.on('session', status); status();

async function ensureSession() {
  try {
    const list = await E.sessions();
    let s = list.find((x) => x.session_id === store.sessionId) || list[0];
    if (!s) s = await E.createSession({ preset: 'demo_30MW' });
    store.set('sessionId', s.session_id); store.set('session', s);
  } catch (e) { toast(`Backend not reachable: ${e.message}. Set the API URL in Help & administration.`, 'error', 9000); }
}

window.addEventListener('hashchange', route);
(async () => { await ensureSession(); connect(); route(); })();
