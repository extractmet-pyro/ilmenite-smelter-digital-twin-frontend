import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '11 · Metal (pig iron) chemistry',
  subtitle: 'Fe–C–Ti–Si–Mn–V–Cr–P–S from kinetically limited slag/metal reactions and carbon dissolution; metal liquidus, superheat, quality and tap records.',
  async render(el) {
    const top = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const p3 = plotDiv(); const q = h('div'); const taps = h('div');
    el.append(top, h('div', { class: 'grid g2' }, card('Dissolved elements', p1), card('Temperature & superheat', p2), card('Composition (log scale)', p3), card('Pig-iron quality (configurable limits)', q), card('Metal tap records', taps, { cls: 'spanall' })));
    const refresh = async () => {
      const [st, hi, tp] = await Promise.all([E.state(), E.history('metal_C,metal_Ti,metal_Si,metal_Mn,metal_V,metal_Cr,metal_P,metal_S,T_metal_C,metal_superheat_K', 600), E.taps()]);
      const m = st.metal; const w = m.wt_pct; const c = hi.columns;
      clear(top).append(kpiRow([kpi('Metal T', m.T_C, '°C', { d: 0 }), kpi('Liquidus', m.liquidus_C, '°C', { d: 0 }), kpi('Superheat', m.superheat_K, 'K', { d: 0, lo: 30 }), kpi('C', w.C, '%', { lo: 1.5, hi: 4.5 }),
        kpi('C saturation', m.C_saturation_wt, '%'), kpi('Ti', w.Ti, '%', { d: 3, hi: 0.3 }), kpi('Si', w.Si, '%', { d: 3, hi: 0.3 }), kpi('Mn', w.Mn, '%', { d: 3 }), kpi('V', w.V, '%', { d: 3 }), kpi('Inventory', m.mass_kg / 1000, 't', { d: 1 })]));
      plot(p1, lineTraces(c, ['metal_C', 'metal_Ti', 'metal_Si', 'metal_Mn', 'metal_V', 'metal_Cr', 'metal_P', 'metal_S'], {}, { metal_C: 'y2' }), { yaxis: { title: 'wt % (minor)' }, yaxis2: { overlaying: 'y', side: 'right', title: 'C wt %', showgrid: false } });
      plot(p2, lineTraces(c, ['T_metal_C', 'metal_superheat_K'], {}, { metal_superheat_K: 'y2' }), { yaxis: { title: '°C' }, yaxis2: { overlaying: 'y', side: 'right', title: 'K', showgrid: false } });
      plot(p3, [{ type: 'bar', x: Object.keys(w), y: Object.values(w) }], { yaxis: { type: 'log', title: 'wt %' }, hovermode: 'closest' });
      clear(q).append(okPill(m.spec.all_ok), table(m.spec.rows, [{ key: 'element', label: 'Element' }, { key: 'value', label: 'wt %', d: 3 }, { key: 'min', label: 'Min' }, { key: 'max', label: 'Max' }, { key: 'ok', label: '', fmt: (v) => okPill(v) }]), h('div', { class: 'small muted' }, m.spec.note));
      const mt = tp.taps.filter((t) => t.kind === 'metal').reverse();
      clear(taps).append(table(mt.map((t) => ({ ...t, C: t.composition_wt_pct?.C, Ti: t.composition_wt_pct?.Ti, Si: t.composition_wt_pct?.Si, start: t.t_start_s / 3600 })),
        [{ key: 'tap_id', label: 'Tap' }, { key: 'start', label: 'Start (h)', d: 2 }, { key: 'duration_min', label: 'Duration min', d: 1 }, { key: 'mass_t', label: 'Mass t', d: 2 }, { key: 'T_C', label: 'T °C', d: 0 }, { key: 'C', label: 'C %', d: 2 }, { key: 'Ti', label: 'Ti %', d: 3 }, { key: 'Si', label: 'Si %', d: 3 }, { key: 'status', label: 'Status' }]));
    };
    await refresh(); C.add(every(6000, refresh));
  },
  destroy() { C.run(); },
};
