import { E } from '../api/endpoints.js';
import { h, clear, toast } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '21 · Tapping management',
  subtitle: 'Torricelli taphole discharge from computed heads; tapped mass, temperature, enthalpy and composition withdrawn from the bath (conservative discontinuities); delayed laboratory assays (sample vs release time).',
  async render(el) {
    const top = h('div'); const pL = plotDiv('tall'); const pR = plotDiv(); const t = h('div'); const lab = h('div'); let cfg = await E.config();
    el.append(top, h('div', { class: 'row', style: 'margin-bottom:10px' }, h('button', { class: 'primary', onclick: () => E.tap('slag').then(() => toast('Slag tap scheduled (simulation event)', 'success')) }, 'Open slag tap'),
      h('button', { onclick: () => E.tap('metal').then(() => toast('Metal tap scheduled (simulation event)', 'success')) }, 'Open metal tap'), h('span', { class: 'small muted' }, 'Abstract simulation events - not plant tapping procedures.')),
    h('div', { class: 'grid g2' }, card('Bath levels vs taphole elevations', pL), card('Tap rates (t/h)', pR), card('Tap ledger', t, { cls: 'spanall' }), card('Laboratory samples (delayed release)', lab, { cls: 'spanall' })));
    const refresh = async () => {
      const [tp, hi] = await Promise.all([E.taps(), E.history('h_slag_m,h_metal_m,h_burden_top_m,slag_tap_t_h,metal_tap_t_h,slag_t,metal_t', 800)]); const c = hi.columns; const f = cfg.furnace;
      const last = hi.columns.t_h.at(-1);
      clear(top).append(kpiRow([kpi('Slag level', c.h_slag_m.at(-1), 'm'), kpi('Metal level', c.h_metal_m.at(-1), 'm'), kpi('Slag inventory', c.slag_t.at(-1), 't', { d: 1 }), kpi('Metal inventory', c.metal_t.at(-1), 't', { d: 1 }),
        kpi('Next slag tap', tp.next_slag_tap_h - last, 'h'), kpi('Next metal tap', tp.next_metal_tap_h - last, 'h'), kpi('Taps recorded', tp.taps.length, '', { d: 0 })]));
      plot(pL, [...lineTraces(c, ['h_slag_m', 'h_metal_m', 'h_burden_top_m']), { x: [c.t_h[0], last], y: [f.slag_taphole_height_m, f.slag_taphole_height_m], name: 'slag taphole', line: { dash: 'dash', color: '#ff8c1a' } },
        { x: [c.t_h[0], last], y: [f.metal_taphole_height_m, f.metal_taphole_height_m], name: 'metal taphole', line: { dash: 'dash', color: '#ccc' } }], { yaxis: { title: 'm above hearth' } });
      plot(pR, lineTraces(c, ['slag_tap_t_h', 'metal_tap_t_h']), { yaxis: { title: 't/h' } });
      clear(t).append(table([...tp.taps].reverse().map((x) => ({ ...x, start: x.t_start_s / 3600, TiO2: x.composition_wt_pct?.TiO2, FeO: x.composition_wt_pct?.FeO, Ti2O3: x.composition_wt_pct?.Ti2O3, C: x.composition_wt_pct?.C, ok: x.quality?.all_ok })),
        [{ key: 'tap_id', label: 'Tap ID' }, { key: 'kind', label: 'Phase' }, { key: 'start', label: 'Start h', d: 2 }, { key: 'duration_min', label: 'Min', d: 1 }, { key: 'mass_t', label: 'Mass t', d: 2 }, { key: 'T_C', label: 'T °C', d: 0 }, { key: 'enthalpy_GJ', label: 'H GJ', d: 2 },
          { key: 'TiO2', label: 'TiO₂ %', d: 2 }, { key: 'Ti2O3', label: 'Ti₂O₃ %', d: 2 }, { key: 'FeO', label: 'FeO %', d: 2 }, { key: 'C', label: 'C %', d: 2 }, { key: 'ok', label: 'Spec OK' }, { key: 'reason', label: 'Reason' }, { key: 'predicted_or_measured', label: 'Basis' }]));
      clear(lab).append(table([...tp.lab_pending.map((s) => ({ ...s, st: 'pending' })), ...tp.lab_released.map((s) => ({ ...s, st: 'released' }))].map((s) => ({ tap: s.tap_id, ts: s.sample_t_s / 3600, tr: s.release_t_s / 3600, st: s.st, teq: s.TiO2eq, feo: s.assay_wt_pct.FeO, ti2o3: s.assay_wt_pct.Ti2O3, m: s.method })),
        [{ key: 'tap', label: 'Tap' }, { key: 'ts', label: 'Sampled h', d: 2 }, { key: 'tr', label: 'Released h', d: 2 }, { key: 'st', label: 'Status' }, { key: 'teq', label: 'TiO₂eq', d: 2 }, { key: 'feo', label: 'FeO', d: 2 }, { key: 'ti2o3', label: 'Ti₂O₃', d: 2 }, { key: 'm', label: 'Method' }]));
    };
    await refresh(); C.add(every(5000, refresh));
  },
  destroy() { C.run(); },
};
