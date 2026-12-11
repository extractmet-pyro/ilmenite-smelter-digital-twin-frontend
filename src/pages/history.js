import { E } from '../api/endpoints.js';
import { apiBase } from '../api/client.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { store } from '../store/store.js';

export default {
  title: '23 · Historical analysis & reports',
  subtitle: 'Trend comparison of any recorded variable, campaign statistics, CSV export and JSON campaign report.',
  async render(el) {
    const all = await E.history(null, 50); const keys = Object.keys(all.columns).filter((k) => k !== 't_h' && typeof all.columns[k][0] === 'number').sort();
    const sel = h('select', { multiple: true, size: 14, style: 'width:100%' }, keys.map((k) => h('option', { value: k, selected: ['TiO2eq', 'slag_FeO', 'T_slag_C'].includes(k) }, k)));
    const norm = h('input', { type: 'checkbox' }); const p = plotDiv('xtall'); const stats = h('div');
    const draw = async () => {
      const f = [...sel.selectedOptions].map((o) => o.value); if (!f.length) return; const hi = await E.history(f.join(','), 2000); const c = hi.columns;
      plot(p, f.map((k) => { const y = c[k]; const mn = Math.min(...y), mx = Math.max(...y); return { x: c.t_h, y: norm.checked ? y.map((v) => (v - mn) / Math.max(mx - mn, 1e-12)) : y, name: k, mode: 'lines' }; }), { xaxis: { title: 't (h)' }, yaxis: { title: norm.checked ? 'normalised 0-1' : 'value' } });
    };
    sel.onchange = draw; norm.onchange = draw;
    el.append(h('div', { class: 'grid g4' }, card('Variables', h('div', {}, sel, h('label', {}, norm, ' normalise'), h('div', { class: 'row', style: 'margin-top:8px' },
      h('a', { class: 'btn', href: `${apiBase()}/api/v1/history.csv?session_id=${store.sessionId}` }, 'Export CSV'), h('button', { onclick: async () => { const r = await E.reports(); const b = new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(b), download: 'campaign_report.json' }); a.click(); } }, 'Campaign report (JSON)')))),
    card('Trend comparison', p, { cls: 'span3' }), card('Campaign statistics', stats, { cls: 'spanall' })));
    await draw();
    const r = await E.reports();
    clear(stats).append(table(Object.entries(r.campaign.statistics).map(([k, v]) => ({ k, ...v })), [{ key: 'k', label: 'Variable' }, { key: 'mean', label: 'Mean', d: 3 }, { key: 'min', label: 'Min', d: 3 }, { key: 'max', label: 'Max', d: 3 }]),
      h('div', { class: 'small muted' }, `Duration ${r.campaign.duration_h.toFixed(2)} h · ${r.campaign.taps.length} taps · generated ${r.generated_utc} · ${r.label}`));
  },
};
