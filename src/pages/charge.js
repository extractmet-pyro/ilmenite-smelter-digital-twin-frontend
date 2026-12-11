import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, field, num, select, formValues, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot, COLORS } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { fmt } from '../utils/format.js';

const tblOf = (obj, unit = 'kg/h') => table(Object.entries(obj.kg_h || {}).filter(([, v]) => v > 1e-6).map(([k, v]) => ({ k, v, w: obj.wt_pct ? obj.wt_pct[k] : 100 * v / Object.values(obj.kg_h).reduce((a, b) => a + b, 0) })),
  [{ key: 'k', label: 'Species' }, { key: 'v', label: unit, d: 1 }, { key: 'w', label: 'wt %', d: 2 }], { height: '260px' });

export default {
  title: '6 · Static model - charge calculation & steady-state heat/mass balance',
  subtitle: 'Algebraic steady-state balance (same species and enthalpy data as the dynamic model): reductant requirement or resulting slag chemistry, power requirement, all input/output compositions and weights per hour, recoveries, costs and CO₂. Redox closure from the M₃O₅ (pseudobrookite) relation.',
  async render(el) {
    const mats = await E.materials();
    const form = h('div', { class: 'form' },
      field('Mode', select('mode', [['given_reductant', 'Given reductant → slag chemistry'], ['target_FeO', 'Target FeO → reductant'], ['target_TiO2eq', 'Target TiO₂eq → reductant']], 'given_reductant')),
      field('Ore', select('ore_id', mats.filter((m) => m.type === 'ore').map((m) => m.id))), field('Reductant', select('reductant_id', mats.filter((m) => m.type === 'reductant').map((m) => m.id))),
      field('Ore (t/h)', num('ore_t_h', 25)), field('Reductant (t/h)', num('reductant_t_h', 2.5)), field('Target FeO (%)', num('target_FeO', 10)),
      field('Target TiO₂eq (%)', num('target_TiO2eq', 86)), field('Slag T (°C)', num('T_slag_C', 1660)), field('Metal T (°C)', num('T_metal_C', 1520)),
      field('Off-gas T (°C)', num('T_offgas_C', 1300)), field('Metal C (%)', num('metal_C_wt', 2.0)), field('Rutile excess (M₃O₅)', num('rutile_excess', 0.02)),
      field('CO₂ fraction of reduction gas', num('co2_fraction', 0.06)), field('Thermal losses (MW, blank = auto)', num('losses_MW', '')), field('Electrode (kg/h)', num('electrode_kg_h', 60)));
    const out = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv(); const p4 = plotDiv();
    const run = async () => {
      const v = formValues(form); if (v.losses_MW === undefined) delete v.losses_MW;
      const r = await E.charge(v); const sl = r.outputs.slag, mt = r.outputs.metal, g = r.outputs.offgas, en = r.energy; const p = r.slag_properties;
      clear(out).append(kpiRow([kpi('Reductant', r.reductant_t_h, 't/h', { d: 3, sub: `${fmt(r.reductant_pct_of_ore, 2)} % of ore` }), kpi('Slag', sl.mass_t_h, 't/h'), kpi('Pig iron', mt.mass_t_h, 't/h'),
        kpi('TiO₂eq', p.TiO2eq, '%', { lo: 85 }), kpi('FeO', sl.wt_pct.FeO, '%', { hi: 12 }), kpi('Ti₂O₃', sl.wt_pct.Ti2O3, '%', { hi: 35 }), kpi('Liquidus', p.liquidus_C, '°C', { d: 0 }),
        kpi('Power required (AC)', en.P_AC_MW, 'MW', { d: 2, sub: `balance vs set-point ${fmt(en.power_balance_MW, 2)} MW` }), kpi('Specific energy', en.kWh_AC_per_t_ore, 'kWh/t ore', { d: 0 }), kpi('per t slag', en.kWh_AC_per_t_slag, 'kWh/t', { d: 0 }),
        kpi('Ti → slag', r.recovery.Ti_to_slag_pct, '%', { d: 1 }), kpi('Fe → metal', r.recovery.Fe_to_metal_pct, '%', { d: 1 }), kpi('Net slag cost', r.economics.net_slag_cost_usd_t, 'USD/t', { d: 0 }), kpi('CO₂', r.emissions.tCO2_per_t_slag, 't/t slag', { d: 2 })]),
      h('div', { class: 'grid g4' }, card('INPUT · ore (kg/h)', tblOf(r.inputs.ore)), card('INPUT · reductant (kg/h)', tblOf(r.inputs.reductant)), card('OUTPUT · slag (kg/h)', tblOf(sl)), card('OUTPUT · pig iron (kg/h)', tblOf(mt)),
        card('OUTPUT · off-gas', h('div', {}, table(Object.entries(g.vol_pct).map(([k, v]) => ({ k, v, kg: g.kg_h[k] })), [{ key: 'k', label: 'Gas' }, { key: 'v', label: 'vol %', d: 2 }, { key: 'kg', label: 'kg/h', d: 0 }]), h('div', { class: 'small muted' }, `${fmt(g.Nm3_h, 0)} Nm³/h`))),
        card('OUTPUT · dust (kg/h)', tblOf(r.outputs.dust)),
        card('Energy balance (MW)', table(Object.entries(en).filter(([k]) => k.endsWith('MW')).map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Term' }, { key: 'v', label: 'MW', d: 3 }])),
        card('Chloride specification', table(r.spec_chloride.rows, [{ key: 'component', label: 'Comp.' }, { key: 'value', label: 'Value', d: 2 }, { key: 'min', label: 'Min' }, { key: 'max', label: 'Max' }, { key: 'ok', label: '', fmt: (v) => okPill(v) }]))));
      plot(p1, [{ type: 'pie', hole: 0.45, labels: Object.keys(sl.wt_pct), values: Object.values(sl.wt_pct), textinfo: 'label+percent' }], { title: 'Slag composition (actual species)', showlegend: false });
      plot(p2, [{ type: 'bar', x: ['Ore', 'Reductant', 'Electrode', 'Air'], y: [r.inputs.ore.t_h, r.inputs.reductant.t_h, r.inputs.electrode_kg_h / 1000, r.inputs.air_kg_h / 1000], name: 'Inputs', marker: { color: COLORS[1] } },
        { type: 'bar', x: ['Slag', 'Metal', 'Off-gas', 'Dust'], y: [sl.mass_t_h, mt.mass_t_h, Object.values(g.kg_h).reduce((a, b) => a + b, 0) / 1000, r.outputs.dust.mass_t_h], name: 'Outputs', marker: { color: COLORS[0] } }], { title: 'Mass in / out (t/h)', yaxis: { title: 't/h' } });
      plot(p3, [{ type: 'bar', orientation: 'h', y: ['Slag enthalpy', 'Metal enthalpy', 'Gas enthalpy', 'Dust enthalpy', 'Feed enthalpy', 'Thermal losses', 'Net required'], x: [en.H_slag_MW, en.H_metal_MW, en.H_gas_MW, en.H_dust_MW, en.H_feed_MW, en.losses_MW, en.P_net_required_MW], marker: { color: COLORS[3] } }],
        { title: 'Enthalpy terms (formation basis, MW)', margin: { l: 120 } });
      // sweep
      const ratios = [0.085, 0.09, 0.095, 0.1, 0.105, 0.11, 0.115]; const pts = [];
      for (const rr of ratios) { try { const q = await E.charge({ ...v, mode: 'given_reductant', reductant_t_h: rr * (v.ore_t_h || 25) }); pts.push([rr * 100, q.slag_properties.TiO2eq, q.outputs.slag.wt_pct.FeO, q.outputs.slag.wt_pct.Ti2O3, q.energy.kWh_AC_per_t_ore]); } catch { /* infeasible */ } }
      plot(p4, [{ x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), name: 'TiO₂eq %', mode: 'lines+markers' }, { x: pts.map((q) => q[0]), y: pts.map((q) => q[2]), name: 'FeO %', yaxis: 'y2', mode: 'lines+markers' },
        { x: pts.map((q) => q[0]), y: pts.map((q) => q[3]), name: 'Ti₂O₃ %', yaxis: 'y2', mode: 'lines+markers' }], { title: 'Sensitivity to reductant ratio (each point a solved balance)', xaxis: { title: 'reductant / ore (%)' }, yaxis: { title: 'TiO₂eq %' }, yaxis2: { overlaying: 'y', side: 'right', title: 'FeO, Ti₂O₃ %', showgrid: false } });
    };
    el.append(card('Inputs', h('div', {}, form, h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'primary', onclick: run }, 'Solve steady-state balance')))), h('div', { style: 'height:10px' }), out,
      h('div', { class: 'grid g2', style: 'margin-top:12px' }, card('Slag composition', p1), card('Mass balance (t/h)', p2), card('Energy terms', p3), card('Reductant sweep', p4)));
    await run();
  },
};
