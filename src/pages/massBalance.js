import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '8 · Mass balance',
  subtitle: 'Residual per element = input − output − Δinventory (cumulative, exact integrals). Absolute residuals are shown beside relative values so near-zero streams cannot hide errors. Target < 0.1 %.',
  async render(el) {
    const t = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv('tall'); const p4 = plotDiv('tall');
    el.append(h('div', { class: 'grid g2' }, card('Element balance', t, { cls: 'spanall' }), card('Relative residual by element (%)', p1), card('Absolute residual (kg)', p2), card('Slag & metal inventories (species, t)', p3), card('Reaction / transfer rates (kmol/h)', p4)));
    const refresh = async () => {
      const [mb, st] = await Promise.all([E.massBalance(), E.state()]);
      clear(t).append(h('div', { class: 'row' }, okPill(mb.pass, mb.pass ? 'PASS (< 0.1 %)' : 'FAIL'), h('span', { class: 'muted' }, `max relative residual ${mb.max_relative_residual_pct.toExponential(2)} % at t = ${mb.t_h.toFixed(2)} h`)),
        table(mb.rows, [{ key: 'element', label: 'Element' }, { key: 'input_kg', label: 'Input kg', d: 2 }, { key: 'output_kg', label: 'Output kg', d: 2 }, { key: 'inventory_change_kg', label: 'Δ inventory kg', d: 2 },
          { key: 'residual_kg', label: 'Residual kg', fmt: (v) => v.toExponential(2) }, { key: 'relative_residual_pct', label: 'Residual %', fmt: (v) => v.toExponential(2) }]));
      plot(p1, [{ type: 'bar', x: mb.rows.map((r) => r.element), y: mb.rows.map((r) => Math.abs(r.relative_residual_pct) + 1e-16) }], { yaxis: { type: 'log', title: '|residual| %' }, hovermode: 'closest' });
      plot(p2, [{ type: 'bar', x: mb.rows.map((r) => r.element), y: mb.rows.map((r) => Math.abs(r.residual_kg) + 1e-16) }], { yaxis: { type: 'log', title: '|residual| kg' }, hovermode: 'closest' });
      const sw = st.slag.wt_pct, mw = st.metal.wt_pct;
      plot(p3, [{ type: 'bar', name: 'slag', x: Object.keys(sw), y: Object.values(sw).map((v) => v * st.slag.mass_t / 100) }, { type: 'bar', name: 'metal', x: Object.keys(mw).map((k) => `[${k}]`), y: Object.values(mw).map((v) => v * st.metal.mass_kg / 1e5) }],
        { yaxis: { type: 'log', title: 't' }, hovermode: 'closest' });
      const rx = st.reactions.filter((r) => Math.abs(r.rate_kmol_h) > 1e-3);
      plot(p4, [{ type: 'bar', orientation: 'h', y: rx.map((r) => `${r.id} ${r.equation}`), x: rx.map((r) => r.rate_kmol_h), marker: { color: rx.map((r) => (r.kind === 'chemical' ? '#ff9f43' : '#36c2ff')) } }], { margin: { l: 260 }, xaxis: { type: 'log', title: 'kmol/h' }, hovermode: 'closest' });
    };
    await refresh(); C.add(every(6000, refresh));
  },
  destroy() { C.run(); },
};
