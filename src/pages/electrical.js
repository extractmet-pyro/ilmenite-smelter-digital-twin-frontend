import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '13 · Electrical & arc analysis',
  subtitle: 'P_DC = V·I; R_total = R_arc + R_slag + R_electrode + R_contact + R_anode; regulated arc length meets the power set-point at the current set-point (coupled, not independent). AC/DC and furnace-delivered power kept distinct.',
  async render(el) {
    const top = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv(); const p4 = plotDiv(); const t = h('div');
    el.append(top, h('div', { class: 'grid g2' }, card('Power distribution (MW)', p1), card('Resistance breakdown (mΩ)', p2), card('Electrical trends', p3), card('Arc length, stability & electrode', p4), card('Operating point detail', t, { cls: 'spanall' })));
    const refresh = async () => {
      const [st, hi] = await Promise.all([E.state(), E.history('P_DC_MW,P_AC_MW,V_DC,I_kA,R_total_mohm,R_slag_mohm,arc_length_mm,arc_stability,electrode_length_m', 600)]);
      const e = st.electrical;
      clear(top).append(kpiRow([kpi('Mode', null, e.arc_mode || e.mode, { sub: e.mode }), kpi('DC power', e.P_DC_MW, 'MW'), kpi('AC power', e.P_AC_MW, 'MW'), kpi('Voltage', e.V_DC, 'V', { d: 0 }), kpi('Current', e.I_kA, 'kA', { d: 1 }),
        kpi('Arc length', e.arc_length_mm, 'mm', { d: 0 }), kpi('Arc voltage', e.V_arc, 'V', { d: 0 }), kpi('R total', e.R_total_mohm, 'mΩ', { d: 3 }), kpi('Stability index', e.arc_stability_index, '', { lo: 0.5 }),
        kpi('Shield factor', e.shield_factor, '', { d: 2 }), kpi('Partition residual', e.partition_residual_MW, 'MW', { d: 6 }), kpi('Power limited', e.power_limited ? 1 : 0, '', { d: 0 })]));
      const parts = { 'Heat to bath': e.heat_to_bath_MW, 'Heat to burden': e.heat_to_burden_MW, 'Exposed arc radiation': e.heat_rad_exposed_MW, 'Electrode Joule': e.P_electrode_joule_MW, 'Anode Joule': e.P_anode_joule_MW, 'Contact (clamps)': e.P_contact_loss_MW, 'Busbar circuit': e.P_circuit_loss_MW, 'Rectifier loss': e.P_rectifier_loss_MW, 'Torch cooling': e.torch_cooling_loss_MW || 0 };
      plot(p1, [{ type: 'pie', labels: Object.keys(parts), values: Object.values(parts), hole: 0.45, textinfo: 'label+value' }], { showlegend: false });
      const R = { arc: e.R_arc_mohm, slag: e.R_slag_mohm, electrode: e.R_electrode_mohm, contact: e.R_contact_mohm, anode: e.R_anode_mohm };
      plot(p2, [{ type: 'bar', x: Object.keys(R), y: Object.values(R) }], { yaxis: { type: 'log', title: 'mΩ' }, hovermode: 'closest' });
      const c = hi.columns;
      plot(p3, lineTraces(c, ['P_DC_MW', 'P_AC_MW', 'I_kA', 'V_DC'], {}, { V_DC: 'y2' }), { yaxis: { title: 'MW / kA' }, yaxis2: { overlaying: 'y', side: 'right', title: 'V', showgrid: false } });
      plot(p4, lineTraces(c, ['arc_length_mm', 'arc_stability', 'electrode_length_m'], {}, { arc_stability: 'y2', electrode_length_m: 'y2' }), { yaxis: { title: 'mm' }, yaxis2: { overlaying: 'y', side: 'right', title: 'index / m', showgrid: false } });
      clear(t).append(table(Object.entries(e).filter(([, v]) => typeof v === 'number').map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Quantity' }, { key: 'v', label: 'Value', d: 4 }]));
    };
    await refresh(); C.add(every(5000, refresh));
  },
  destroy() { C.run(); },
};
