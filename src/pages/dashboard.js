import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { alarmList } from '../components/alarms.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup();
export default {
  title: '1 · Executive dashboard',
  subtitle: 'Process state, production, quality, energy, lining, alarms and the latest MPC advisory - all values computed by the backend physics engine.',
  async render(el) {
    const kp = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv(); const p4 = plotDiv('short'); const p5 = plotDiv('short');
    const al = h('div'); const adv = h('div', { class: 'small' }, 'Press "Get advice" for a supervisory recommendation.'); const st = h('div');
    const advBtn = h('button', { class: 'primary', onclick: async () => { advBtn.disabled = true; try { showAdvice(await E.mpc('nonlinear_mpc')); } finally { advBtn.disabled = false; } } }, 'Get advice (NMPC)');
    function showAdvice(r) {
      const ex = r.explanation;
      clear(adv).append(h('div', { class: 'row' }, h('span', { class: `pill ${r.supervisor.disposition === 'PASS' ? 'ok' : 'bad'}` }, `Supervisor: ${r.supervisor.disposition}`), h('span', { class: 'muted' }, `${r.controller} · ${fmt(r.candidate.solve_ms, 0)} ms · confidence ${fmt(r.confidence, 2)}`)),
        h('div', { class: 'explain' }, h('div', {}, h('b', {}, 'State: '), ex.current_state), h('ul', {}, ex.proposed_move.map((m) => h('li', {}, m))),
          h('div', {}, h('b', {}, 'Predicted (end of horizon): '), ex.predicted_end_of_horizon), h('div', { class: 'small muted' }, `Active constraints: ${ex.active_constraints.join(', ') || 'none'} · ${r.mode}`)),
        h('a', { href: '#/mpc' }, 'Open MPC control centre →'));
    }
    el.append(kp, h('div', { class: 'grid g3' },
      card('Slag quality trajectory', p1), card('Bath temperatures & liquidus', p2), card('Electrical & feed', p3),
      card('Freeze lining (zonal model estimate)', p4), card('Bath levels & taps', p5),
      card('Supervisory advisory', h('div', {}, advBtn, h('div', { style: 'margin-top:8px' }, adv)), { tag: 'advisory only' }),
      card('Active alarms', al, { cls: 'span2' }), card('Process state', st)));
    async function refresh() {
      const [s, hi] = await Promise.all([E.state(), E.history('TiO2eq,slag_FeO,slag_Ti2O3,T_slag_C,T_metal_C,liquidus_C,P_DC_MW,arc_length_mm,ore_t_h,reductant_t_h,lining_mean_m,lining_min_m,lining_top_band_m,h_slag_m,h_metal_m,slag_tapping', 500)]);
      const k = s.kpi; const c = hi.columns;
      clear(kp).append(kpiRow([
        kpi('Slag TiO₂eq', k.TiO2eq, '%', { d: 2, lo: 85, sub: 'target ≥ 85 % (chloride)' }), kpi('Slag FeO', k.slag_FeO, '%', { hi: 12, warnHi: 11 }),
        kpi('Slag Ti₂O₃', k.slag_Ti2O3, '%', { hi: 35 }), kpi('Slag temperature', k.T_slag_C, '°C', { d: 0 }),
        kpi('Superheat', k.superheat_K, 'K', { d: 1, lo: -5, warnLo: 0, hi: 80 }), kpi('Metal temperature', k.T_metal_C, '°C', { d: 0 }),
        kpi('DC power', k.P_DC_MW, 'MW', { d: 1, sub: `${fmt(k.V_DC, 0)} V × ${fmt(k.I_kA, 1)} kA` }), kpi('Arc length', k.arc_length_mm, 'mm', { d: 0 }),
        kpi('Lining min (est.)', k.lining_min_m * 1000, 'mm', { d: 0, lo: 50, warnLo: 80 }), kpi('Metal carbon', k.metal_C, '%', { lo: 1.0, hi: 4.5 }),
        kpi('Slag inventory', k.slag_t, 't', { d: 1 }), kpi('Energy (AC)', k.E_AC_MWh, 'MWh', { d: 1 }),
      ]));
      plot(p1, lineTraces(c, ['TiO2eq', 'slag_FeO', 'slag_Ti2O3'], { TiO2eq: 'TiO₂eq %', slag_FeO: 'FeO %', slag_Ti2O3: 'Ti₂O₃ %' }, { slag_FeO: 'y2', slag_Ti2O3: 'y2' }),
        { yaxis: { title: 'TiO₂eq %' }, yaxis2: { title: 'FeO, Ti₂O₃ %', overlaying: 'y', side: 'right', showgrid: false }, xaxis: { title: 't (h)' } });
      plot(p2, lineTraces(c, ['T_slag_C', 'liquidus_C', 'T_metal_C'], { T_slag_C: 'Slag', liquidus_C: 'Slag liquidus', T_metal_C: 'Metal' }), { yaxis: { title: '°C' }, xaxis: { title: 't (h)' } });
      plot(p3, lineTraces(c, ['P_DC_MW', 'ore_t_h', 'arc_length_mm'], { P_DC_MW: 'Power MW', ore_t_h: 'Ore t/h', arc_length_mm: 'Arc mm' }, { arc_length_mm: 'y2' }),
        { yaxis: { title: 'MW, t/h' }, yaxis2: { title: 'mm', overlaying: 'y', side: 'right', showgrid: false }, xaxis: { title: 't (h)' } });
      plot(p4, lineTraces(c, ['lining_mean_m', 'lining_min_m', 'lining_top_band_m'], { lining_mean_m: 'mean', lining_min_m: 'min', lining_top_band_m: 'freeboard band' }), { yaxis: { title: 'm' } });
      plot(p5, lineTraces(c, ['h_slag_m', 'h_metal_m'], { h_slag_m: 'slag surface', h_metal_m: 'metal surface' }), { yaxis: { title: 'm above hearth' } });
      clear(al).append(alarmList(s.alarms, async (t) => { await E.ack(t); refresh(); }));
      clear(st).append(h('div', {}, h('div', {}, h('b', {}, 'Status: '), s.status, ' · ', h('b', {}, 'valid: '), String(s.valid)),
        h('div', {}, h('b', {}, 'Mode: '), s.electrical.arc_mode, ' · ', s.electrical.mode), h('div', {}, h('b', {}, 'Taps open: '), (s.taps_active || []).join(', ') || 'none'),
        h('div', {}, h('b', {}, 'Off-gas: '), `${fmt(s.offgas.flow_Nm3_h, 0)} Nm³/h, ${fmt(s.offgas.T_C, 0)} °C, CO ${fmt(s.offgas?.dry_vol_pct?.CO, 1)} %`),
        h('div', {}, h('b', {}, 'Spec (chloride): '), s.slag.spec_chloride.all_ok ? 'ON-SPEC' : 'OFF-SPEC', ` · QI ${fmt(s.slag.spec_chloride.quality_index, 0)}`),
        h('div', { class: 'small muted' }, `Model ${s.model_version} · source ${s.source} · t = ${fmt(s.t_h, 2)} h`)));
    }
    await refresh(); C.add(every(5000, refresh));
    try { const recs = await E.recs(); if (recs.length) showAdvice(recs[recs.length - 1]); } catch { /* none yet */ }
  },
  destroy() { C.run(); },
};
