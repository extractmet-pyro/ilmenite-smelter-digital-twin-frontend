import { E } from '../api/endpoints.js';
import { h } from '../utils/dom.js';
import { card } from '../components/controls.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup(); const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, txt) => { const e = document.createElementNS(NS, tag); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); if (txt !== undefined) e.textContent = txt; return e; };

function draw(svg, k, io) {
  while (svg.firstChild) svg.firstChild.remove();
  const defs = s('defs'); defs.innerHTML = '<marker id="fa" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0,0 L9,4.5 L0,9 z" fill="#9fb0c3"/></marker>'; svg.append(defs);
  const box = (x, y, w, hh, t, sub, col = '#36c2ff') => { svg.append(s('rect', { x, y, width: w, height: hh, rx: 8, fill: 'var(--panel2)', stroke: col, 'stroke-width': 1.6 })); svg.append(s('text', { x: x + w / 2, y: y + 20, 'text-anchor': 'middle', fill: 'var(--text)', 'font-size': 12.5, 'font-weight': 700 }, t)); (sub || []).forEach((l, i) => svg.append(s('text', { x: x + w / 2, y: y + 38 + i * 14, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 }, l))); };
  const arrow = (pts, label, col = '#9fb0c3', lx, ly) => { svg.append(s('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: col, 'stroke-width': 2.2, 'marker-end': 'url(#fa)' })); if (label) label.forEach((l, i) => svg.append(s('text', { x: lx, y: ly + i * 13, fill: col, 'font-size': 10.5 }, l))); };
  const hrs = Math.max(io.duration_h, 1e-6); const rate = (t) => t / hrs;
  const sl = io.outputs.slag_tapped, mt = io.outputs.metal_tapped, g = io.outputs.offgas;
  box(20, 40, 170, 70, 'Ilmenite storage', [`ore ${fmt(k.ore_t_h, 1)} t/h`]); box(20, 150, 170, 70, 'Reductant storage', [`${fmt(k.reductant_t_h, 2)} t/h`]);
  box(250, 90, 170, 80, 'Batching & weigh feeders', ['charge ratio', `${fmt(100 * k.reductant_t_h / Math.max(k.ore_t_h, 1e-6), 1)} % C-carrier`], '#ff9f43');
  box(470, 60, 280, 260, 'DC ARC SMELTER', [`${fmt(k.P_DC_MW, 1)} MW DC · ${fmt(k.T_slag_C, 0)} °C slag`, `slag ${fmt(k.slag_t, 1)} t · metal ${fmt(k.metal_t, 1)} t`, `TiO2eq ${fmt(k.TiO2eq, 2)} % · FeO ${fmt(k.slag_FeO, 2)} %`, `lining ${fmt(k.lining_mean_m * 1000, 0)} mm (est.)`, `superheat ${fmt(k.superheat_K, 1)} K`], '#ff9f43');
  box(250, 230, 170, 70, 'Grid → rectifier', [`AC ${fmt(k.P_AC_MW, 1)} MW`, `${fmt(k.V_DC, 0)} V / ${fmt(k.I_kA, 1)} kA`], '#f1c40f');
  box(820, 30, 200, 80, 'Off-gas cleaning', ['combustion · quench', 'venturi / bag filter'], '#7fd1ff');
  box(1060, 30, 130, 80, 'Stack / energy', ['recovery / flare', `${fmt(k.offgas_chem_MW, 1)} MW fuel`], '#7fd1ff');
  box(820, 170, 200, 70, 'Slag pots & cooling', [`tapped ${fmt(sl.mass_t, 1)} t`, `avg ${fmt(rate(sl.mass_t), 1)} t/h`], '#ff9f43');
  box(1060, 170, 130, 70, 'Crush & size', ['chloride / sulfate', 'grade slag']);
  box(820, 290, 200, 70, 'Ladle / desulph.', [`tapped ${fmt(mt.mass_t, 1)} t`, `C ${fmt(mt.wt_pct.C, 2)} %`], '#c8d0da');
  box(1060, 290, 130, 70, 'Pig caster', ['pig iron', 'co-product']);
  box(470, 380, 280, 60, 'Cooling-water circuit', [`sidewall ${fmt(k.Q_wall_water_MW, 2)} MW · roof ${fmt(k.Q_roof_MW, 2)} MW`], '#2f78b8');
  box(20, 300, 170, 60, 'Dust recycle', [`${fmt(k.dust_kg_h, 0)} kg/h captured`]);
  arrow([[190, 75], [250, 115]]); arrow([[190, 185], [250, 145]]);
  arrow([[420, 130], [470, 130]], [`${fmt(k.ore_t_h + k.reductant_t_h, 1)} t/h`], '#ff9f43', 424, 120);
  arrow([[420, 265], [470, 265]], ['DC power'], '#f1c40f', 424, 255);
  arrow([[750, 90], [820, 70]], [`${fmt(k.offgas_Nm3_h, 0)} Nm³/h`, `${fmt(k.offgas_T_C, 0)} °C`, `CO ${fmt(k.offgas_CO_pct, 0)} %`], '#7fd1ff', 752, 120);
  arrow([[1020, 70], [1060, 70]], null, '#7fd1ff');
  arrow([[750, 205], [820, 205]], [`${k.slag_tapping ? 'TAPPING ' : ''}slag`], '#ff9f43', 754, 196);
  arrow([[1020, 205], [1060, 205]], null, '#ff9f43');
  arrow([[750, 300], [820, 325]], [`${k.metal_tapping ? 'TAPPING ' : ''}metal`], '#c8d0da', 754, 290);
  arrow([[1020, 325], [1060, 325]], null, '#c8d0da');
  arrow([[610, 380], [610, 320]], null, '#2f78b8');
  arrow([[1000, 110], [1040, 110], [1040, 456], [105, 456], [105, 364]], ['dust recycle'], '#9fb0c3', 560, 450);
  svg.append(s('text', { x: 20, y: 488, fill: 'var(--muted)', 'font-size': 11 }, `Campaign so far: ${fmt(io.duration_h, 2)} h · electricity ${fmt(io.inputs.electricity_AC_MWh, 1)} MWh AC · slag ${fmt(sl.mass_t, 1)} t · metal ${fmt(mt.mass_t, 1)} t · gas ${fmt(g.Nm3, 0)} Nm³ · recoveries Ti→slag ${fmt(io.recovery.Ti_to_slag_pct_of_input, 1)} %, Fe→metal ${fmt(io.recovery.Fe_to_metal_pct_of_input, 1)} % (tapped basis)`));
}

export default {
  title: '3 · Process flowsheet',
  subtitle: 'Material and energy streams from storage and batching through the DC smelter to slag, pig iron, off-gas cleaning, dust recycle, electricity and cooling - values computed by the simulation.',
  async render(el) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1200 500');
    el.append(card('Flowsheet (live streams)', h('div', { class: 'svgbox' }, svg)));
    const refresh = async () => { const [st, io] = await Promise.all([E.state(), E.io()]); draw(svg, st.kpi, io); };
    await refresh(); C.add(every(5000, refresh));
  },
  destroy() { C.run(); },
};
