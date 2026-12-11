import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup(); let tern = null;
const specTbl = (sp) => h('div', {}, h('div', { class: 'row' }, okPill(sp.all_ok), h('span', { class: 'muted small' }, `Quality index ${sp.quality_index.toFixed(0)} · ${sp.source}`)),
  table(sp.rows, [{ key: 'component', label: 'Comp.' }, { key: 'value', label: 'Value %', d: 3 }, { key: 'min', label: 'Min' }, { key: 'max', label: 'Max' }, { key: 'deviation', label: 'Deviation', d: 3 }, { key: 'ok', label: '', fmt: (v) => okPill(v) }]));
export default {
  title: '10 · Slag chemistry & product quality',
  subtitle: 'Actual species (TiO₂, Ti₂O₃, TiO, FeO, impurities) kept separate from the TiO₂-equivalent assay (TiO₂ + 1.1113·Ti₂O₃). FeO–TiO₂–Ti₂O₃ trajectory on an illustrative reduced-order liquidus map; chloride and sulfate specifications.',
  async render(el) {
    const top = h('div'); const p1 = plotDiv('tall'); const p2 = plotDiv('tall'); const p3 = plotDiv(); const p4 = plotDiv(); const s1 = h('div'); const s2 = h('div'); const comp = h('div');
    el.append(top, h('div', { class: 'grid g2' }, card('FeO–TiO₂–Ti₂O₃ trajectory (normalised)', p1, { tag: 'illustrative liquidus' }), card('Composition (actual species, wt %)', p2),
      card('Chloride-grade specification', s1), card('Sulfate-grade specification', s2), card('Redox trajectory', p3), card('Ti³⁺/Ti⁴⁺ and M₃O₅ deviation', p4), card('Full composition', comp, { cls: 'spanall' })));
    if (!tern) tern = await E.ternary();
    const refresh = async () => {
      const [st, hi] = await Promise.all([E.state(), E.history('TiO2eq,slag_FeO,slag_Ti2O3,slag_TiO2,slag_TiO,slag_TiC,Ti3_Ti4,M3O5_excess,slag_MgO,slag_SiO2', 600)]);
      const w = st.slag.wt_pct; const p = st.slag.properties; const c = hi.columns;
      clear(top).append(kpiRow([kpi('TiO₂eq (assay)', p.TiO2eq, '%', { lo: 85 }), kpi('Actual TiO₂', w.TiO2, '%'), kpi('Ti₂O₃', w.Ti2O3, '%', { hi: 35 }), kpi('FeO', w.FeO, '%', { hi: 12 }),
        kpi('TiO', w.TiO, '%', { d: 3 }), kpi('TiC (susp.)', w.TiC, '%', { d: 3 }), kpi('Fe droplets', w.Fe, '%', { d: 2 }), kpi('Ti³⁺/Ti⁴⁺', p.Ti3_Ti4, '', { d: 3 }), kpi('FeO/Ti₂O₃', p.FeO_Ti2O3_ratio, '', { d: 3 }),
        kpi('Impurities Σ', p.impurities_wt, '%'), kpi('Actual total', p.actual_total_wt, '%', { sub: 'not normalised to TiO₂eq' }), kpi('Quality index', st.slag.spec_chloride.quality_index, '', { d: 0 })]));
      const n = c.slag_FeO.map((_, i) => c.slag_FeO[i] + c.slag_TiO2[i] + c.slag_Ti2O3[i]);
      plot(p1, [{ type: 'scatterternary', mode: 'markers', a: tern.FeO, b: tern.TiO2, c: tern.Ti2O3, marker: { color: tern.liquidus_C, colorscale: 'Turbo', size: 6, opacity: 0.55, colorbar: { title: 'T_liq °C', thickness: 10 } }, name: 'liquidus (model)', hovertemplate: 'T_liq %{marker.color:.0f} °C' },
        { type: 'scatterternary', mode: 'lines+markers', a: c.slag_FeO.map((v, i) => 100 * v / n[i]), b: c.slag_TiO2.map((v, i) => 100 * v / n[i]), c: c.slag_Ti2O3.map((v, i) => 100 * v / n[i]), name: 'bath trajectory', line: { color: '#fff', width: 2 }, marker: { size: 3, color: '#fff' } }],
      { ternary: { sum: 100, aaxis: { title: { text: 'FeO' }, min: 0 }, baxis: { title: { text: 'TiO₂' } }, caxis: { title: { text: 'Ti₂O₃' } }, bgcolor: 'rgba(0,0,0,0)' }, hovermode: 'closest', showlegend: true });
      const keys = Object.entries(w).filter(([, v]) => v > 0.02).sort((a, b) => b[1] - a[1]);
      plot(p2, [{ type: 'pie', hole: 0.5, labels: keys.map((k) => k[0]), values: keys.map((k) => k[1]), textinfo: 'label+percent', sort: false }], { showlegend: false, annotations: [{ text: `TiO₂eq<br>${p.TiO2eq.toFixed(2)} %`, showarrow: false, font: { size: 15 } }] });
      clear(s1).append(specTbl(st.slag.spec_chloride)); clear(s2).append(specTbl(st.slag.spec_sulfate));
      plot(p3, lineTraces(c, ['TiO2eq', 'slag_FeO', 'slag_Ti2O3', 'slag_TiO2'], {}, { slag_FeO: 'y2', slag_Ti2O3: 'y2' }), { yaxis: { title: '%' }, yaxis2: { overlaying: 'y', side: 'right', showgrid: false } });
      plot(p4, lineTraces(c, ['Ti3_Ti4', 'M3O5_excess', 'slag_TiO', 'slag_TiC'], {}, { slag_TiO: 'y2', slag_TiC: 'y2' }), { yaxis2: { overlaying: 'y', side: 'right', showgrid: false, title: 'TiO, TiC %' } });
      clear(comp).append(table(keys.map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Species' }, { key: 'v', label: 'wt %', d: 4 }]));
    };
    await refresh(); C.add(every(6000, refresh));
  },
  destroy() { C.run(); },
};
