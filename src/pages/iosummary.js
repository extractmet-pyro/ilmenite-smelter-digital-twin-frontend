import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
const comp = (o, top = 30) => table(Object.entries(o.kg || {}).filter(([, v]) => v > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => ({ k, t: v / 1000, w: o.wt_pct[k] })),
  [{ key: 'k', label: 'Species' }, { key: 't', label: 't', d: 3 }, { key: 'w', label: 'wt %', d: 3 }], { height: '300px' });
export default {
  title: '7b · Final inputs and outputs - compositions and weights',
  subtitle: 'Cumulative totals since the start of the run: every input (ore, reductant, electrode, air, electricity) and output (slag, pig iron, off-gas, dust) with composition and mass, initial vs final inventories, recoveries, specific consumptions and emissions.',
  async render(el) {
    const top = h('div'); const grid = h('div', { class: 'grid g4' }); const p1 = plotDiv('tall'); const p2 = plotDiv('tall'); const p3 = plotDiv('tall'); const inv = h('div');
    el.append(top, grid, h('div', { class: 'grid g3', style: 'margin-top:12px' }, card('Mass in / out / accumulated (t)', p1), card('Slag vs pig iron composition', p2), card('Element routing (t)', p3)), h('div', { style: 'height:12px' }), card('Inventory: initial vs final', inv));
    const refresh = async () => {
      const io = await E.io(); const o = io.outputs; const i = io.inputs;
      clear(top).append(kpiRow([kpi('Duration', io.duration_h, 'h'), kpi('Feed (total)', i.feed_total.mass_t, 't', { d: 1 }), kpi('Electricity AC', i.electricity_AC_MWh, 'MWh', { d: 1 }),
        kpi('Slag tapped', o.slag_tapped.mass_t, 't', { d: 1 }), kpi('Metal tapped', o.metal_tapped.mass_t, 't', { d: 1 }), kpi('Off-gas', o.offgas.Nm3 / 1000, 'kNm³', { d: 1 }),
        kpi('Ti → slag', io.recovery.Ti_to_slag_pct_of_input, '%', { d: 1, sub: 'tapped basis' }), kpi('Fe → metal', io.recovery.Fe_to_metal_pct_of_input, '%', { d: 1, sub: 'tapped basis' }),
        kpi('kWh / t ore', io.specific.kWh_AC_per_t_ore, '', { d: 0 }), kpi('kWh / t slag', io.specific.kWh_AC_per_t_slag, '', { d: 0 }), kpi('Electrode', io.specific.electrode_kg_per_MWh, 'kg/MWh'),
        kpi('CO₂ total', io.emissions.total_tCO2, 't', { d: 1, sub: `${io.emissions.tCO2_per_t_slag.toFixed(2)} t/t slag` }), kpi('Element closure', io.element_balance.max_relative_residual_pct, '%', { d: 6 }), kpi('Energy closure', io.energy_balance.relative_residual_pct, '%', { d: 6 })]));
      clear(grid).append(card('INPUT · solids fed (ore + reductant + electrode)', comp(i.feed_total)), card('OUTPUT · titania slag tapped', comp(o.slag_tapped)), card('OUTPUT · pig iron tapped', comp(o.metal_tapped)),
        card('OUTPUT · off-gas', table(Object.entries(o.offgas.vol_pct).map(([k, v]) => ({ k, v, t: o.offgas.kg[k] / 1000 })), [{ key: 'k', label: 'Gas' }, { key: 'v', label: 'vol %', d: 2 }, { key: 't', label: 't', d: 2 }])),
        card('OUTPUT · dust', comp(o.dust)), card('INVENTORY · freeze lining (final)', comp(io.inventory_final.freeze_lining)), card('INVENTORY · burden (final)', comp(io.inventory_final.burden)),
        card('Emissions', table(Object.entries(io.emissions).map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Item' }, { key: 'v', label: 'Value', d: 3 }])));
      const gasT = Object.values(o.offgas.kg).reduce((a, b) => a + b, 0) / 1000;
      const dInv = ['slag', 'metal', 'burden'].reduce((a, p) => a + io.inventory_final[p].mass_t - io.inventory_initial[p].mass_t, 0);
      plot(p1, [{ type: 'bar', name: 'Inputs', x: ['Feed solids', 'Air'], y: [i.feed_total.mass_t, 0] },
        { type: 'bar', name: 'Outputs', x: ['Slag', 'Metal', 'Off-gas', 'Dust'], y: [o.slag_tapped.mass_t, o.metal_tapped.mass_t, gasT, o.dust.mass_t] },
        { type: 'bar', name: 'Δ inventory (bath+burden)', x: ['Δ inventory'], y: [dInv] }], { barmode: 'group', yaxis: { title: 't' }, hovermode: 'closest' });
      const sk = ['TiO2', 'Ti2O3', 'FeO', 'Fe', 'SiO2', 'Al2O3', 'MgO', 'MnO'];
      plot(p2, [{ type: 'bar', name: 'Slag', x: sk, y: sk.map((k) => o.slag_tapped.wt_pct[k] || 0) }, { type: 'bar', name: 'Pig iron', x: ['Fe', 'C', 'Ti', 'Si', 'Mn', 'V', 'Cr', 'P', 'S'], y: ['Fe', 'C', 'Ti', 'Si', 'Mn', 'V', 'Cr', 'P', 'S'].map((k) => o.metal_tapped.wt_pct[k] || 0), yaxis: 'y2', xaxis: 'x2' }],
        { grid: { rows: 2, columns: 1 }, yaxis: { title: 'slag wt %' }, yaxis2: { title: 'metal wt % (log)', type: 'log' }, hovermode: 'closest' });
      const rows = io.element_balance.rows.filter((r) => r.input_kg > 1);
      plot(p3, [{ type: 'bar', name: 'input', x: rows.map((r) => r.element), y: rows.map((r) => r.input_kg / 1000) }, { type: 'bar', name: 'output', x: rows.map((r) => r.element), y: rows.map((r) => r.output_kg / 1000) },
        { type: 'bar', name: 'Δ inventory', x: rows.map((r) => r.element), y: rows.map((r) => r.inventory_change_kg / 1000) }], { barmode: 'group', yaxis: { title: 't', type: 'log' }, hovermode: 'closest' });
      const ph = ['slag', 'metal', 'burden'];
      clear(inv).append(table(ph.map((p) => ({ p, a: io.inventory_initial[p].mass_t, b: io.inventory_final[p].mass_t, d: io.inventory_final[p].mass_t - io.inventory_initial[p].mass_t,
        main: Object.entries(io.inventory_final[p].wt_pct).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(2)}%`).join(', ') })).concat([{ p: 'freeze lining', a: null, b: io.inventory_final.freeze_lining.mass_t, d: null, main: '' }]),
      [{ key: 'p', label: 'Phase' }, { key: 'a', label: 'Initial (t)', d: 2 }, { key: 'b', label: 'Final (t)', d: 2 }, { key: 'd', label: 'Change (t)', d: 2 }, { key: 'main', label: 'Final main species' }]));
    };
    await refresh(); C.add(every(10000, refresh));
  },
  destroy() { C.run(); },
};
