import { E } from '../api/endpoints.js';
import { pollJob } from '../api/client.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv, jobBar } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';

export default {
  title: '20 · Process optimisation & economics',
  subtitle: 'Every point is a solved steady-state balance (no invented curves): Pareto trade-offs (grade vs net cost vs CO₂), economic optimum by differential evolution, ore-blend LP with impurity constraints, tariff-aware power schedule and power–feed matching. Economic targets go to MPC only after engineering approval.',
  async render(el) {
    const pP = plotDiv('tall'); const pP2 = plotDiv('tall'); const ecoK = h('div'); const bl = h('div'); const pS = plotDiv(); const sch = h('div'); const pf = h('div'); const j1 = jobBar(); const j2 = jobBar();
    el.append(h('div', { class: 'grid g2' }, card('Pareto front: TiO₂eq vs net slag cost (colour = t CO₂/t slag)', h('div', {}, j1.el, pP)), card('Trade-offs vs reductant ratio', pP2),
      card('Economic optimum (differential evolution)', h('div', {}, j2.el, ecoK)), card('Ore blend optimisation (LP)', bl), card('Tariff-aware power schedule (24 h)', h('div', {}, pS, sch)), card('Power–feed matching', pf)));
    (async () => { const j = await E.optimize('pareto', { n: 16 }); const r = await pollJob(j.job_id, j1.update); if (r.status !== 'succeeded') return; const pts = r.result.points; const nd = new Set(r.result.pareto_index);
      plot(pP, [{ x: pts.map((p) => p.net_slag_cost_usd_t), y: pts.map((p) => p.TiO2eq), mode: 'markers+lines', marker: { size: 11, color: pts.map((p) => p.tCO2_per_t_slag), colorscale: 'Viridis', colorbar: { title: 'tCO₂/t' }, symbol: pts.map((_, i) => (nd.has(i) ? 'circle' : 'x')) }, text: pts.map((p) => `ratio ${(p.ratio * 100).toFixed(1)} %, FeO ${p.FeO.toFixed(1)} %, ${p.spec_ok ? 'on-spec' : 'off-spec'}`) }],
        { xaxis: { title: 'net slag cost (USD/t)' }, yaxis: { title: 'TiO₂eq %' }, hovermode: 'closest' });
      plot(pP2, [{ x: pts.map((p) => p.ratio * 100), y: pts.map((p) => p.FeO), name: 'FeO %' }, { x: pts.map((p) => p.ratio * 100), y: pts.map((p) => p.Ti2O3), name: 'Ti₂O₃ %' }, { x: pts.map((p) => p.ratio * 100), y: pts.map((p) => p.kWh_per_t_ore), name: 'kWh/t ore', yaxis: 'y2' }, { x: pts.map((p) => p.ratio * 100), y: pts.map((p) => p.liquidus_C), name: 'liquidus °C', yaxis: 'y3' }],
        { xaxis: { title: 'reductant / ore %', domain: [0, 0.85] }, yaxis: { title: '%' }, yaxis2: { overlaying: 'y', side: 'right', title: 'kWh/t', showgrid: false }, yaxis3: { overlaying: 'y', side: 'right', position: 0.95, anchor: 'free', title: '°C', showgrid: false } }); })();
    (async () => { const j = await E.optimize('economic', {}); const r = await pollJob(j.job_id, j2.update); if (r.status !== 'succeeded') return; const o = r.result.optimum;
      clear(ecoK).append(kpiRow([kpi('Reductant ratio', o.ratio * 100, '%'), kpi('Slag T', o.T_slag_C, '°C', { d: 0 }), kpi('Superheat', o.superheat_K, 'K', { d: 1 }), kpi('TiO₂eq', o.TiO2eq, '%'), kpi('FeO', o.FeO, '%'), kpi('Net slag cost', o.net_slag_cost_usd_t, 'USD/t', { d: 0 }), kpi('kWh/t ore', o.kWh_per_t_ore, '', { d: 0 }), kpi('CO₂', o.tCO2_per_t_slag, 't/t')]),
        h('div', { class: 'small muted' }, `${r.result.method} · ${r.result.evaluations} solved balances · constraints ${JSON.stringify(r.result.constraints)} · ${r.result.note}`)); })();
    const b = await E.optimize('blend', {});
    clear(bl).append(b.feasible ? h('div', {}, table(Object.entries(b.blend_fraction).map(([k, v]) => ({ k, v: v * 100 })), [{ key: 'k', label: 'Ore' }, { key: 'v', label: 'Share %', d: 1 }]),
      h('div', { class: 'small' }, `Cost ${b.cost_usd_per_t_TiO2.toFixed(0)} USD/t TiO₂ · binding: ${b.binding.join(', ') || 'none'}`),
      b.static_check ? h('div', { class: 'small' }, 'Static check: TiO₂eq ', b.static_check.TiO2eq.toFixed(2), ' % · reductant ', b.static_check.reductant_t_h.toFixed(2), ' t/h · ', okPill(b.static_check.spec.all_ok)) : null) : h('div', { class: 'err' }, b.message));
    const s = await E.optimize('schedule', {});
    if (s.feasible) { plot(pS, [{ type: 'bar', x: s.tariff_usd_MWh.map((_, i) => i), y: s.tariff_usd_MWh, name: 'tariff USD/MWh', yaxis: 'y2', opacity: 0.35 }, { x: s.power_MW.map((_, i) => i), y: s.power_MW, name: 'power MW', line: { shape: 'hv', width: 3 } }], { xaxis: { title: 'hour' }, yaxis: { title: 'MW' }, yaxis2: { overlaying: 'y', side: 'right', title: 'USD/MWh', showgrid: false } });
      clear(sch).append(h('div', { class: 'small' }, `Energy cost ${s.cost_usd.toFixed(0)} USD vs flat ${s.flat_cost_usd.toFixed(0)} USD → saving ${s.saving_usd.toFixed(0)} USD/day for ${s.slag_t.toFixed(0)} t slag. ${s.note}`)); }
    const p = await E.optimize('power_feed', {});
    clear(pf).append(kpiRow([kpi('Power', p.power_MW, 'MW'), kpi('Ore feed', p.ore_t_h, 't/h'), kpi('Reductant', p.reductant_t_h, 't/h', { d: 3 }), kpi('Slag', p.slag_t_h, 't/h'), kpi('Metal', p.metal_t_h, 't/h'), kpi('kWh/t ore', p.kWh_per_t_ore, '', { d: 0 })]),
      h('div', { class: 'small muted' }, `Maximum ore rate whose AC requirement equals the available power at TiO₂eq ${p.target_TiO2eq} %.`));
  },
};
