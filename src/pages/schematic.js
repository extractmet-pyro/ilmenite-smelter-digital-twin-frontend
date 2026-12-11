import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card } from '../components/controls.js';
import { table } from '../components/tables.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup();
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); kids.forEach((k) => e.append(typeof k === 'string' ? document.createTextNode(k) : k)); return e; };

function draw(svg, cfg, st) {
  while (svg.firstChild) svg.firstChild.remove();
  const f = cfg.furnace; const k = st.kpi; const lv = st.levels; const L = st.lining;
  const D = f.inner_diameter_m, H = f.wall_height_m, tr = f.refractory.thickness_m;
  const px = 560 / (D + 2 * tr + 0.2); const cx = 470; const y0 = 640;  // hearth top at y0
  const X = (m) => cx + m * px; const Y = (m) => y0 - m * px;
  const R = D / 2; const edges = f.zone_band_edges_m; const ns = f.n_sectors;
  const defs = s('defs');
  defs.innerHTML = `<linearGradient id="gSlag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#d9661f"/></linearGradient>
  <linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f5"/><stop offset="1" stop-color="#9aa3ad"/></linearGradient>
  <linearGradient id="gGas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3550"/><stop offset="1" stop-color="#2b4a68"/></linearGradient>
  <pattern id="pRef" width="10" height="6" patternUnits="userSpaceOnUse"><rect width="10" height="6" fill="#8a5a40"/><path d="M0 3h10M5 0v3M0 6v-3" stroke="#6e4430" stroke-width="1"/></pattern>
  <marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#9fb0c3"/></marker>`;
  svg.append(defs);
  svg.append(s('rect', { x: 0, y: 0, width: 1200, height: 820, fill: 'var(--panel)' }));
  // hearth
  svg.append(s('rect', { x: X(-R - tr - 0.04), y: Y(0), width: (D + 2 * tr + 0.08) * px, height: 1.2 * px, fill: 'url(#pRef)' }));
  for (let i = -3; i <= 3; i++) svg.append(s('rect', { x: X(i * R / 4) - 3, y: Y(0), width: 6, height: 1.45 * px, fill: '#c58b44' }));
  svg.append(s('rect', { x: X(-R - tr) - 20, y: Y(-1.45), width: (D + 2 * tr) * px + 40, height: 8, fill: '#c58b44' }));
  // refractory + shell + cooling panels
  [-1, 1].forEach((side) => {
    const xr = side < 0 ? X(-R - tr) : X(R);
    svg.append(s('rect', { x: xr, y: Y(H), width: tr * px, height: H * px, fill: 'url(#pRef)' }));
    const xs = side < 0 ? X(-R - tr) - 4 : X(R + tr);
    svg.append(s('rect', { x: xs, y: Y(H), width: 4, height: H * px + 1.2 * px, fill: '#59636f' }));
    edges.slice(0, -1).forEach((e0, j) => {
      const mode = f.cooling.band_modes[j]; const e1 = edges[j + 1];
      const xp = side < 0 ? xs - 9 : xs + 5;
      svg.append(s('rect', { x: xp, y: Y(e1), width: 7, height: (e1 - e0) * px - 2, fill: mode === 'water' ? '#2f78b8' : '#3a3f47', rx: 2 }));
    });
  });
  // freeboard gas
  svg.append(s('rect', { x: X(-R), y: Y(H), width: D * px, height: (H - lv.h_slag_m) * px, fill: 'url(#gGas)' }));
  // metal, slag, foam, burden
  svg.append(s('rect', { x: X(-R), y: Y(lv.h_metal_m), width: D * px, height: lv.h_metal_m * px, fill: 'url(#gMetal)' }));
  svg.append(s('rect', { x: X(-R), y: Y(lv.h_slag_m), width: D * px, height: (lv.h_slag_m - lv.h_metal_m) * px, fill: 'url(#gSlag)' }));
  const foam = Math.min(k.foam_m || 0, 1.0);
  if (foam > 0.01) svg.append(s('rect', { x: X(-R), y: Y(lv.h_slag_m + foam), width: D * px, height: foam * px, fill: '#ffb36680' }));
  const bw = Math.sqrt(Math.max(k.feed_cover, 0.02)) * R * 0.85; const bh = Math.max(lv.h_burden_top_m - lv.h_slag_m, 0.04);
  svg.append(s('path', { d: `M${X(-bw)},${Y(lv.h_slag_m)} L${X(-bw * 0.6)},${Y(lv.h_slag_m + bh * 2.2)} L${X(bw * 0.6)},${Y(lv.h_slag_m + bh * 2.2)} L${X(bw)},${Y(lv.h_slag_m)} Z`, fill: '#3b2f2a', stroke: '#5a4a40' }));
  // freeze lining per band, left half / right half average
  edges.slice(0, -1).forEach((e0, j) => {
    const e1 = edges[j + 1];
    const left = L.delta_m.slice(ns / 2).reduce((a, r) => a + r[j], 0) / (ns / 2); const right = L.delta_m.slice(0, ns / 2).reduce((a, r) => a + r[j], 0) / (ns / 2);
    svg.append(s('rect', { x: X(-R), y: Y(e1), width: left * px, height: (e1 - e0) * px, fill: '#8e7cc3', opacity: 0.95 }));
    svg.append(s('rect', { x: X(R - right), y: Y(e1), width: right * px, height: (e1 - e0) * px, fill: '#8e7cc3', opacity: 0.95 }));
    svg.append(s('text', { x: X(-R) + 3, y: Y((e0 + e1) / 2) + 4, fill: '#fff', 'font-size': 10 }, `${fmt(left * 1000, 0)}`));
    svg.append(s('text', { x: X(R) - 22, y: Y((e0 + e1) / 2) + 4, fill: '#fff', 'font-size': 10 }, `${fmt(right * 1000, 0)}`));
    svg.append(s('line', { x1: X(-R - tr) - 14, x2: X(R + tr) + 14, y1: Y(e0), y2: Y(e0), stroke: '#ffffff22', 'stroke-dasharray': '3 4' }));
  });
  // roof
  svg.append(s('path', { d: `M${X(-R - tr) - 4},${Y(H)} Q${X(0)},${Y(H + 1.6)} ${X(R + tr) + 4},${Y(H)}`, fill: '#4f6a85', stroke: '#2f78b8', 'stroke-width': 6 }));
  // electrode and arc
  const sub = (st.electrical.mode || '').includes('submerged'); const arcL = (k.arc_length_mm || 0) / 1000;
  const tip = sub ? lv.h_slag_m - 0.15 : lv.h_slag_m + arcL; const ed = f.electrode.diameter_m;
  svg.append(s('rect', { x: X(-ed / 2), y: Y(H + 2.2), width: ed * px, height: (H + 2.2 - tip) * px, fill: '#4b5563', stroke: '#9aa4b1' }));
  svg.append(s('rect', { x: X(-0.08), y: Y(H + 2.2), width: 0.16 * px, height: (H + 2.2 - tip) * px, fill: '#111' }));
  if (!sub && k.P_DC_MW > 0.1) svg.append(s('path', { d: `M${X(-ed / 2.2)},${Y(tip)} L${X(-ed * 0.9)},${Y(lv.h_slag_m)} L${X(ed * 0.9)},${Y(lv.h_slag_m)} L${X(ed / 2.2)},${Y(tip)} Z`, fill: '#9fdcff', opacity: 0.85 }));
  // off-gas duct + feed chutes
  svg.append(s('path', { d: `M${X(R * 0.6)},${Y(H + 0.6)} L${X(R * 0.6)},${Y(H + 2.0)} L${X(R + tr + 1.2)},${Y(H + 2.0)}`, stroke: '#6b7b8c', 'stroke-width': 0.9 * px, fill: 'none' }));
  [-0.55, 0.3].forEach((xx) => svg.append(s('line', { x1: X(xx * R - 1.0), y1: Y(H + 2.4), x2: X(xx * R * 0.4), y2: Y(H + 0.5), stroke: '#8c96a3', 'stroke-width': 0.3 * px })));
  // tapholes
  svg.append(s('rect', { x: X(-R - tr) - 30, y: Y(f.slag_taphole_height_m) - 5, width: tr * px + 30, height: 10, fill: k.slag_tapping ? '#ff8c1a' : '#222' }));
  svg.append(s('rect', { x: X(R), y: Y(f.metal_taphole_height_m) - 5, width: tr * px + 30, height: 10, fill: k.metal_tapping ? '#ffe0b0' : '#222' }));
  // callouts
  const call = (x, y, tx, ty, title, lines, color = '#9fb0c3') => {
    svg.append(s('line', { x1: x, y1: y, x2: tx, y2: ty + 8, stroke: color, 'stroke-width': 1, 'marker-end': '' }));
    svg.append(s('circle', { cx: x, cy: y, r: 3, fill: color }));
    const g = s('g'); const w = 214; const hgt = 22 + lines.length * 14;
    g.append(s('rect', { x: tx, y: ty, width: w, height: hgt, rx: 6, fill: 'var(--panel2)', stroke: color }));
    g.append(s('text', { x: tx + 8, y: ty + 13, fill: color, 'font-size': 11.5, 'font-weight': 700 }, title));
    lines.forEach((ln, i) => g.append(s('text', { x: tx + 8, y: ty + 28 + i * 14, fill: 'var(--text)', 'font-size': 11 }, ln)));
    svg.append(g);
  };
  const xR = 900, xL = 10;
  call(X(0), Y(lv.h_slag_m - (lv.h_slag_m - lv.h_metal_m) / 2), xR, 330, 'SLAG BATH', [`T ${fmt(k.T_slag_C, 0)} °C · liquidus ${fmt(k.liquidus_C, 0)} °C`, `superheat ${fmt(k.superheat_K, 1)} K · ${fmt(k.slag_t, 1)} t`, `TiO2eq ${fmt(k.TiO2eq, 2)} % · FeO ${fmt(k.slag_FeO, 2)} %`, `Ti2O3 ${fmt(k.slag_Ti2O3, 1)} % · µ ${fmt(k.mu_eff_Pa_s, 3)} Pa·s`, `σ ${fmt(k.sigma_S_cm, 0)} S/cm · Fe drops ${fmt(k.slag_Fe, 2)} %`], '#ff9f43');
  call(X(R * 0.5), Y(lv.h_metal_m / 2), xR, 470, 'METAL BATH (pig iron)', [`T ${fmt(k.T_metal_C, 0)} °C · ${fmt(k.metal_t, 1)} t`, `C ${fmt(k.metal_C, 2)} % · Ti ${fmt(k.metal_Ti, 3)} %`, `Si ${fmt(k.metal_Si, 3)} % · Mn ${fmt(k.metal_Mn, 2)} %`, `level ${fmt(lv.h_metal_m, 2)} m`], '#c8d0da');
  call(X(0), Y(H - 0.6), xR, 60, 'FREEBOARD / OFF-GAS', [`${fmt(k.offgas_Nm3_h, 0)} Nm³/h · ${fmt(k.offgas_T_C, 0)} °C`, `CO ${fmt(k.offgas_CO_pct, 1)} % · CO2 ${fmt(k.offgas_CO2_pct, 1)} % dry`, `H2 ${fmt(k.offgas_H2_pct, 1)} % · LHV ${fmt(k.offgas_LHV_MJ_Nm3, 2)} MJ/Nm³`, `roof loss ${fmt(k.Q_roof_MW, 2)} MW`], '#7fd1ff');
  call(X(ed / 2), Y((tip + H) / 2), xR, 190, 'ELECTRODE / ARC', [`${fmt(k.P_DC_MW, 1)} MW · ${fmt(k.V_DC, 0)} V · ${fmt(k.I_kA, 1)} kA`, `arc ${fmt(k.arc_length_mm, 0)} mm · stability ${fmt(k.arc_stability, 2)}`, `R ${fmt(k.R_total_mohm, 2)} mΩ · slag ${fmt(k.R_slag_mohm, 3)} mΩ`, `length ${fmt(k.electrode_length_m, 2)} m · Ø ${fmt(ed, 2)} m`], '#36c2ff');
  call(X(-bw * 0.5), Y(lv.h_slag_m + bh), xL, 60, 'FEED RAFT / BURDEN', [`ore ${fmt(k.ore_t_h, 1)} t/h · reductant ${fmt(k.reductant_t_h, 2)} t/h`, `burden ${fmt(k.burden_t, 2)} t at ${fmt(k.T_burden_C, 0)} °C`, `carbon inventory ${fmt(k.carbon_t, 2)} t`, `cover ${fmt(k.feed_cover * 100, 0)} % · foam ${fmt(k.foam_m, 2)} m`], '#b08968');
  call(X(-R + 0.05), Y(1.2), xL, 200, 'FREEZE LINING (model est.)', [`mean ${fmt(k.lining_mean_m * 1000, 0)} mm · min ${fmt(k.lining_min_m * 1000, 0)} mm`, `slag band ${fmt(k.lining_slag_band_m * 1000, 0)} mm`, `freeboard band ${fmt(k.lining_top_band_m * 1000, 0)} mm`, `freeze ${fmt(k.freeze_kg_h, 0)} / melt ${fmt(k.melt_kg_h, 0)} kg/h`], '#a594e0');
  call(X(-R - tr / 2), Y(2.4), xL, 340, 'REFRACTORY + SHELL', [`${f.refractory.material} ${fmt(tr * 1000, 0)} mm`, `T_ref max ${fmt(k.T_ref_max_C, 0)} °C`, `min remaining ${fmt(k.refractory_min_m * 1000, 0)} mm`, `wall water ${fmt(k.Q_wall_water_MW, 2)} MW · air ${fmt(k.Q_shell_air_MW, 2)} MW`], '#c08060');
  call(X(-R - tr) - 30, Y(f.slag_taphole_height_m), xL, 470, 'SLAG TAPHOLE', [`elev. ${fmt(f.slag_taphole_height_m, 2)} m · ${k.slag_tapping ? 'TAPPING' : 'closed'}`, `slag level ${fmt(lv.h_slag_m, 2)} m`, `tap rate ${fmt(k.slag_tap_t_h, 1)} t/h`], '#ff8c1a');
  call(X(R + tr) + 30, Y(f.metal_taphole_height_m), xR, 590, 'METAL TAPHOLE / HEARTH', [`elev. ${fmt(f.metal_taphole_height_m, 2)} m · ${k.metal_tapping ? 'TAPPING' : 'closed'}`, `hearth+anode loss ${fmt(k.Q_hearth_MW, 2)} MW`, `metal superheat ${fmt(k.metal_superheat_K, 0)} K`], '#e0e6ee');
  // dimensions
  svg.append(s('line', { x1: X(-R), x2: X(R), y1: Y(-1.9), y2: Y(-1.9), stroke: '#9fb0c3', 'marker-end': 'url(#arr)' }));
  svg.append(s('text', { x: X(-0.6), y: Y(-1.9) + 16, fill: 'var(--muted)', 'font-size': 11 }, `ID ${fmt(D, 1)} m · wall ${fmt(H, 1)} m · ${cfg.preset}`));
  svg.append(s('text', { x: 10, y: 805, fill: 'var(--muted)', 'font-size': 10.5 }, 'Vertical section (left/right = half-furnace sector averages of zonal model). Numbers in lining = thickness mm. Geometry to scale; arc drawn at computed length. Not a CFD field.'));
}

export default {
  title: '2b · Smelter schematic - the big picture',
  subtitle: 'Scaled cross-section of the DC ilmenite smelter with every region (electrode/arc, feed raft, foam, freeboard, slag, metal, freeze lining by band, refractory, shell, cooling, tapholes, hearth/anode) and its live parameters. Change capacity / dimensions in Furnace configuration.',
  async render(el) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1200 820');
    const tbl = h('div');
    el.append(card('Process cross-section (live)', h('div', { class: 'svgbox' }, svg)), h('div', { style: 'height:12px' }), card('Region parameter table', tbl));
    const cfg = await E.config();
    const refresh = async () => {
      const st = await E.state(); draw(svg, cfg, st); const k = st.kpi;
      clear(tbl).append(table([
        { region: 'Electrode / arc', T: '–', mass: '–', key: `${fmt(k.P_DC_MW, 1)} MW, arc ${fmt(k.arc_length_mm, 0)} mm, ${st.electrical.arc_mode}` },
        { region: 'Feed raft (burden)', T: fmt(k.T_burden_C, 0), mass: fmt(k.burden_t, 2), key: `carbon ${fmt(k.carbon_t, 2)} t, cover ${fmt(k.feed_cover, 2)}` },
        { region: 'Slag bath', T: fmt(k.T_slag_C, 0), mass: fmt(k.slag_t, 1), key: `TiO2eq ${fmt(k.TiO2eq, 2)} %, FeO ${fmt(k.slag_FeO, 2)} %, superheat ${fmt(k.superheat_K, 1)} K` },
        { region: 'Metal bath', T: fmt(k.T_metal_C, 0), mass: fmt(k.metal_t, 1), key: `C ${fmt(k.metal_C, 2)} %, Ti ${fmt(k.metal_Ti, 3)} %` },
        { region: 'Freeboard gas', T: fmt(k.offgas_T_C, 0), mass: '–', key: `${fmt(k.offgas_Nm3_h, 0)} Nm³/h, CO ${fmt(k.offgas_CO_pct, 1)} %` },
        { region: 'Freeze lining', T: '–', mass: '–', key: `mean ${fmt(k.lining_mean_m * 1000, 0)} mm, min ${fmt(k.lining_min_m * 1000, 0)} mm` },
        { region: 'Refractory', T: fmt(k.T_ref_max_C, 0), mass: '–', key: `min ${fmt(k.refractory_min_m * 1000, 0)} mm remaining` },
      ], [{ key: 'region', label: 'Region' }, { key: 'T', label: 'T (°C)' }, { key: 'mass', label: 'Mass (t)' }, { key: 'key', label: 'Key parameters' }]));
    };
    await refresh(); C.add(every(4000, refresh));
  },
  destroy() { C.run(); },
};
