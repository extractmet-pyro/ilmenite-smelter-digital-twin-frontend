import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup();
export default {
  title: '9 · Energy balance & Sankey',
  subtitle: 'dH_sys/dt = P_delivered + ΣH_in − ΣH_out − Q_loss on a formation-enthalpy basis (reaction heat implicit, never double counted). Sankey built from computed cumulative stream enthalpies split into sensible and chemical parts.',
  async render(el) {
    const p1 = plotDiv('xtall'); const t = h('div'); const p2 = plotDiv(); const p3 = plotDiv();
    el.append(h('div', { class: 'grid g2' }, card('Energy Sankey (campaign average, MW)', p1, { cls: 'spanall' }), card('Closure & cumulative terms', t), card('Heat losses (MW)', p2), card('Electrical vs thermal power', p3)));
    const refresh = async () => {
      const [eb, hi] = await Promise.all([E.energyBalance(), E.history('Q_roof_MW,Q_wall_water_MW,Q_shell_air_MW,Q_hearth_MW,Q_wall_slag_MW,P_AC_MW,P_DC_MW,H_gas_out_MW', 500)]);
      const s = eb.sankey;
      plot(p1, [{ type: 'sankey', arrangement: 'snap', node: { label: s.nodes.map((n, i) => `${n}`), pad: 18, thickness: 16, color: s.nodes.map((n) => (n === 'Furnace' ? '#ff9f43' : '#36c2ff')) },
        link: { source: s.source, target: s.target, value: s.value, color: 'rgba(120,170,220,0.35)' } }], { hovermode: 'closest', margin: { l: 10, r: 10, t: 10, b: 10 } });
      clear(t).append(h('div', { class: 'row' }, okPill(eb.pass, eb.pass ? 'PASS (< 0.5 %)' : 'FAIL'), h('span', { class: 'muted' }, `residual ${eb.residual_GJ.toExponential(2)} GJ (${eb.relative_residual_pct.toExponential(2)} %) · Sankey closure ${fmt(s.closure_MW, 4)} MW`)),
        table([...Object.entries(eb.cumulative_GJ).map(([k, v]) => ({ k, v })), ...Object.entries(eb.wall_GJ).map(([k, v]) => ({ k: `wall.${k}`, v })), { k: 'ΔH system', v: eb.dH_system_GJ }], [{ key: 'k', label: 'Cumulative term' }, { key: 'v', label: 'GJ', d: 3 }]),
        h('div', { class: 'small muted' }, eb.formulation), h('div', { class: 'small' }, `Off-gas fuel value (CO+H₂+CH₄): ${fmt(s.offgas_fuel_value_MW, 2)} MW`));
      const c = hi.columns;
      plot(p2, lineTraces(c, ['Q_roof_MW', 'Q_wall_water_MW', 'Q_shell_air_MW', 'Q_hearth_MW', 'Q_wall_slag_MW']), { yaxis: { title: 'MW' } });
      plot(p3, lineTraces(c, ['P_AC_MW', 'P_DC_MW']), { yaxis: { title: 'MW' } });
    };
    await refresh(); C.add(every(8000, refresh));
  },
  destroy() { C.run(); },
};
