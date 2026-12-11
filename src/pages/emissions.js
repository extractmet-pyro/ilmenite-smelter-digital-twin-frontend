import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '16 · Off-gas & emissions',
  subtitle: 'Furnace-outlet gas (wet and dry), standard volume at 273.15 K / 101.325 kPa, temperature, calorific value, post-combustion, dust; Scope 1 / Scope 2 CO₂ with dated, configurable factors and a declared reporting boundary.',
  async render(el) {
    const top = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv(); const p4 = plotDiv(); const t = h('div');
    el.append(top, h('div', { class: 'grid g2' }, card('Off-gas composition (dry vol %)', p1), card('Off-gas trends', p2), card('Flow, temperature & fuel value', p3), card('CO₂ accounting (cumulative)', p4), card('Emission summary', t, { cls: 'spanall' })));
    const refresh = async () => {
      const [st, hi, io] = await Promise.all([E.state(), E.history('offgas_CO_pct,offgas_CO2_pct,offgas_H2_pct,offgas_N2_pct,offgas_Nm3_h,offgas_T_C,offgas_LHV_MJ_Nm3,offgas_chem_MW,dust_kg_h', 600), E.io()]);
      const g = st.offgas; const em = io.emissions;
      clear(top).append(kpiRow([kpi('Flow', g.flow_Nm3_h, 'Nm³/h', { d: 0 }), kpi('Temperature', g.T_C, '°C', { d: 0 }), kpi('CO (dry)', g.dry_vol_pct?.CO, '%', { d: 1 }), kpi('CO₂ (dry)', g.dry_vol_pct?.CO2, '%', { d: 2 }),
        kpi('LHV', g.LHV_MJ_Nm3, 'MJ/Nm³'), kpi('Fuel value', g.chemical_energy_MW, 'MW', { d: 1 }), kpi('Dust', g.dust_kg_h, 'kg/h', { d: 0 }), kpi('Scope 1', em.scope1_tCO2, 't CO₂', { d: 1 }), kpi('Scope 2', em.scope2_tCO2, 't CO₂', { d: 1 }), kpi('Intensity', em.tCO2_per_t_slag, 't CO₂/t slag')]));
      plot(p1, [{ type: 'bar', x: Object.keys(g.dry_vol_pct || {}), y: Object.values(g.dry_vol_pct || {}), name: 'dry' }, { type: 'bar', x: Object.keys(g.wet_vol_pct || {}), y: Object.values(g.wet_vol_pct || {}), name: 'wet' }], { barmode: 'group', hovermode: 'closest', yaxis: { title: 'vol %' } });
      const c = hi.columns;
      plot(p2, lineTraces(c, ['offgas_CO_pct', 'offgas_CO2_pct', 'offgas_H2_pct', 'offgas_N2_pct']), { yaxis: { title: 'dry vol %' } });
      plot(p3, lineTraces(c, ['offgas_Nm3_h', 'offgas_T_C', 'offgas_chem_MW'], {}, { offgas_T_C: 'y2', offgas_chem_MW: 'y2' }), { yaxis: { title: 'Nm³/h' }, yaxis2: { overlaying: 'y', side: 'right', title: '°C / MW', showgrid: false } });
      plot(p4, [{ type: 'bar', x: ['Scope 1 (process carbon)', 'Scope 2 (electricity)'], y: [em.scope1_tCO2, em.scope2_tCO2] }], { hovermode: 'closest', yaxis: { title: 't CO₂' } });
      clear(t).append(table(Object.entries(em).map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Item' }, { key: 'v', label: 'Value', d: 3 }]), h('p', { class: 'small muted' }, `Standard conditions: ${g.standard_conditions}. Grid factor date: ${em.grid_factor_date}. Electricity is not double counted in Scope 1. Plant limits are jurisdiction-specific and require authorised configuration.`));
    };
    await refresh(); C.add(every(6000, refresh));
  },
  destroy() { C.run(); },
};
