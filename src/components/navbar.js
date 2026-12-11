import { h, clear } from '../utils/dom.js';
import { store } from '../store/store.js';
import { simTime, fmt } from '../utils/format.js';

export function renderNavbar(el, { onTheme, onMenu }) {
  const conn = h('span', { class: 'badge' }); const tsim = h('span', { class: 'badge' }); const mode = h('span', { class: 'badge sim' });
  const alarmB = h('a', { class: 'badge', href: '#/diagnostics' }); const sess = h('span', { class: 'badge hide-sm' }); const kpiB = h('span', { class: 'badge hide-sm' });
  clear(el).append(
    h('button', { class: 'hide-desk', onclick: onMenu, 'aria-label': 'menu', style: 'display:none' }, '☰'),
    h('div', { class: 'brand' }, h('img', { src: './icons/favicon.svg', alt: '' }), h('div', {}, 'ILMENITE-SMELT AI', h('small', {}, 'Digital twin · Process simulator · Supervisory advisory control'))),
    h('div', { class: 'nav-spacer' }), kpiB, sess, mode, tsim, alarmB, conn,
    h('button', { onclick: onTheme, title: 'Toggle dark/light theme' }, '◐'));
  const upd = () => {
    const c = store.conn; const age = c.lastUpdate ? (Date.now() - c.lastUpdate) / 1000 : null;
    const stale = age === null || age > 15;
    conn.className = `badge ${c.error ? 'bad' : stale ? 'warn' : 'ok'}`;
    conn.textContent = `${c.error ? '● offline' : stale ? '● stale' : '● live'} · ${c.mode}${c.latencyMs ? ` · ${c.latencyMs.toFixed(0)} ms` : ''}`;
    const s = store.session;
    tsim.textContent = `t_sim ${simTime(s?.t_h)} ${s?.running ? '▶' : '⏸'}`;
    mode.textContent = `${(s?.mode || 'simulation').toUpperCase()} · ADVISORY ONLY`;
    sess.textContent = s ? `${s.session_id} · ${s.preset}` : 'no session';
    const n = (store.alarms || []).length; alarmB.className = `badge ${n ? 'bad' : 'ok'}`; alarmB.textContent = `⚠ ${n} alarm${n === 1 ? '' : 's'}`;
    const k = store.kpi; kpiB.textContent = k ? `TiO₂eq ${fmt(k.TiO2eq, 1)} % · FeO ${fmt(k.slag_FeO, 1)} % · ${fmt(k.P_DC_MW, 1)} MW` : '';
  };
  store.on('*', upd); setInterval(upd, 2000); upd();
}
