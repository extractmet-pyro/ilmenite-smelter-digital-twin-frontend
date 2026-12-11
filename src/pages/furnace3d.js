import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { createScene, webglAvailable } from '../threejs/scene.js';
import { buildFurnace } from '../threejs/furnace.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup(); let ctx = null;
export default {
  title: '2 · Live 3D furnace',
  subtitle: 'Procedural Three.js model bound to backend state: bath levels, electrode position/wear, arc length, zonal freeze-lining and refractory fields, cooling duty, taps. Animations (arc flicker, particles) are illustrative; field colours are computed values - not CFD.',
  async render(el) {
    if (!webglAvailable()) { el.append(h('div', { class: 'card' }, 'WebGL is not available in this browser. Use the 2D ', h('a', { href: '#/schematic' }, 'smelter schematic'), ' (fallback view).')); return; }
    const cfg = await E.config();
    const wrap = h('div', { class: 'three-wrap' }); el.append(wrap);
    ctx = createScene(wrap);
    const F = buildFurnace(ctx, cfg);
    const info = h('div', { class: 'three-info' }, h('b', {}, 'Click any component'), h('div', { class: 'small muted' }, 'for engineering details and live values.'));
    const legend = h('div', { class: 'three-legend' });
    const ui = h('div', { class: 'three-ui' },
      h('b', {}, 'View controls'),
      h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: (e) => F.setCutaway(e.target.checked) }), ' Cutaway (quarter section)'),
      h('label', {}, 'Shell/roof opacity', h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: 1, oninput: (e) => F.setOpacity(+e.target.value) })),
      h('label', {}, 'Exploded view', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: 0, oninput: (e) => F.setExplode(+e.target.value) })),
      h('label', {}, 'Wall field', h('select', { onchange: (e) => { F.setMode(e.target.value); setLegend(e.target.value); } },
        h('option', { value: 'thickness' }, 'Freeze-lining thickness'), h('option', { value: 'temperature' }, 'Refractory temperature'), h('option', { value: 'flux' }, 'Hot-face heat flux'))),
      h('button', { onclick: () => { ctx.camera.position.set(13, 9, 15); ctx.controls.target.set(0, 1.6, 0); } }, 'Reset camera'));
    function setLegend(m) {
      const t = { thickness: ['Lining thickness', 'thick 300 mm (blue) → thin 0 mm (red)'], temperature: ['Refractory node T', '100 °C (blue) → 1200 °C (red)'], flux: ['Hot-face heat flux', '0 (blue) → 60 kW/m² (red)'] }[m];
      clear(legend).append(h('b', {}, t[0]), h('div', {}, h('span', { style: 'display:inline-block;width:140px;height:10px;background:linear-gradient(90deg,#3050ff,#30ff70,#ffd030,#ff3030)' })), h('div', { class: 'small' }, t[1]),
        h('div', { class: 'small' }, '■ slag  ■ metal  ■ freeze lining  ■ refractory  ■ cooling panel'));
    }
    setLegend('thickness');
    wrap.append(ui, info, legend, h('div', { class: 'three-note' }, 'Geometry from configuration · fields from /state · illustrative animation flagged'));
    ctx.setOnPick((obj) => {
      const s = F.state; const k = s?.kpi || {}; const d = obj.userData; const rows = [];
      if (d.kind === 'lining' || d.kind === 'refractory') Object.entries(d.values || {}).forEach(([a, b]) => rows.push([a, fmt(b, 1)]));
      if (d.kind === 'panel') Object.entries(d.values || {}).forEach(([a, b]) => rows.push([a, fmt(b, 1)]));
      const name = d.name || (d.kind === 'lining' ? `Freeze lining zone S${d.sector + 1}/B${d.band + 1}` : `Refractory zone S${d.sector + 1}/B${d.band + 1}`);
      if (/slag bath/i.test(name)) rows.push(['T (°C)', fmt(k.T_slag_C, 0)], ['liquidus (°C)', fmt(k.liquidus_C, 0)], ['mass (t)', fmt(k.slag_t, 1)], ['TiO₂eq (%)', fmt(k.TiO2eq, 2)], ['FeO (%)', fmt(k.slag_FeO, 2)], ['µ_eff (Pa·s)', fmt(k.mu_eff_Pa_s, 3)], ['σ (S/cm)', fmt(k.sigma_S_cm, 0)]);
      if (/pig iron/i.test(name)) rows.push(['T (°C)', fmt(k.T_metal_C, 0)], ['mass (t)', fmt(k.metal_t, 1)], ['C (%)', fmt(k.metal_C, 2)], ['Ti (%)', fmt(k.metal_Ti, 3)]);
      if (/electrode|torch/i.test(name)) rows.push(['length above roof (m)', fmt(k.electrode_length_m, 2)], ['current (kA)', fmt(k.I_kA, 1)], ['voltage (V)', fmt(k.V_DC, 0)], ['diameter (m)', fmt(cfg.furnace.electrode.diameter_m, 2)]);
      if (/arc/i.test(name)) rows.push(['arc length (mm)', fmt(k.arc_length_mm, 0)], ['R_arc (mΩ)', fmt(k.R_arc_mohm, 3)], ['stability index', fmt(k.arc_stability, 2)]);
      if (/off-gas/i.test(name)) rows.push(['flow (Nm³/h)', fmt(k.offgas_Nm3_h, 0)], ['T (°C)', fmt(k.offgas_T_C, 0)], ['CO dry (%)', fmt(k.offgas_CO_pct, 1)]);
      if (/raft/i.test(name)) rows.push(['burden (t)', fmt(k.burden_t, 2)], ['T (°C)', fmt(k.T_burden_C, 0)], ['cover fraction', fmt(k.feed_cover, 2)], ['carbon (t)', fmt(k.carbon_t, 2)]);
      if (/shell|hearth|roof/i.test(name)) Object.entries(d.info || {}).forEach(([a, b]) => rows.push([a, String(b)]));
      clear(info).append(h('b', {}, name), h('table', { class: 'tbl' }, rows.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', { class: 'num' }, b)))),
        h('div', { class: 'small muted' }, 'Values: backend model state (simulation).'));
    });
    const refresh = async () => { const s = await E.state(); s.cooling = s.cooling || {}; F.update(s); };
    await refresh(); C.add(every(3000, refresh));
  },
  destroy() { C.run(); if (ctx) { ctx.dispose(); ctx = null; } },
};
