import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, field, num, plotDiv, formValues } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '12 · Slag properties & maps',
  subtitle: 'Liquidus/solidus (FeTi₂O₅–Ti₃O₅ pseudo-binary), homogeneous and multiphase (Einstein–Roscoe) viscosity, electrical conductivity (45–141 S/cm literature band), density, cp, surface tension. Reduced-order correlations - flagged for calibration.',
  async render(el) {
    const top = h('div'); const pV = plotDiv('tall'); const pS = plotDiv('tall'); const pL = plotDiv(); const pT = plotDiv(); const calcOut = h('div');
    const f = h('div', { class: 'form' }, ...['TiO2', 'Ti2O3', 'FeO', 'SiO2', 'Al2O3', 'MgO', 'CaO', 'MnO'].map((k) => field(`${k} wt%`, num(k, { TiO2: 52, Ti2O3: 30, FeO: 10, SiO2: 2, Al2O3: 1.6, MgO: 1.2, CaO: 0.1, MnO: 1.3 }[k]))), field('T (°C)', num('T_C', 1660)));
    const calc = async () => { const v = formValues(f); const T = v.T_C; delete v.T_C; const r = await E.slagProps({ wt_pct: v, T_C: T });
      clear(calcOut).append(table(Object.entries(r.properties).filter(([, x]) => typeof x === 'number').map(([k, x]) => ({ k, x })), [{ key: 'k', label: 'Property' }, { key: 'x', label: 'Value', d: 4 }])); };
    el.append(top, h('div', { class: 'grid g2' }, card('log₁₀ effective viscosity (Pa·s) vs T and FeO', pV), card('Electrical conductivity (S/cm) vs T and FeO', pS), card('Liquidus vs FeO (bath impurities)', pL), card('Viscosity / conductivity trajectory', pT),
      card('Property calculator', h('div', {}, f, h('button', { class: 'primary', style: 'margin-top:8px', onclick: calc }, 'Calculate'), calcOut), { cls: 'spanall' })));
    let mapsDone = false;
    const refresh = async () => {
      const [st, hi] = await Promise.all([E.state(), E.history('mu_eff_Pa_s,sigma_S_cm,rho_slag,superheat_K', 500)]); const p = st.slag.properties;
      clear(top).append(kpiRow([kpi('Liquidus', p.liquidus_C, '°C', { d: 0 }), kpi('Solidus', p.solidus_C, '°C', { d: 0 }), kpi('Superheat', p.superheat_K, 'K', { d: 1 }), kpi('Liquid fraction', p.liquid_fraction, '', { d: 3 }),
        kpi('µ liquid', p.mu_liquid_Pa_s, 'Pa·s', { d: 4 }), kpi('µ effective', p.mu_effective_Pa_s, 'Pa·s', { d: 4 }), kpi('σ', p.conductivity_S_cm, 'S/cm', { d: 0 }), kpi('Density', p.density_kg_m3, 'kg/m³', { d: 0 }),
        kpi('cp', p.cp_J_kgK, 'J/kg/K', { d: 0 }), kpi('Surface tension', p.surface_tension_N_m, 'N/m', { d: 3 }), kpi('k (liquid)', p.thermal_conductivity_W_mK, 'W/m/K', { d: 1 }), kpi('Valid', p.valid ? 1 : 0, '', { d: 0, sub: p.status })]));
      if (!mapsDone) {
        const m = await E.slagMaps({ wt_pct: st.slag.wt_pct, T_C: p.T_C }); mapsDone = true;
        plot(pV, [{ type: 'contour', x: m.T_C, y: m.FeO_wt, z: m.log10_mu_eff, colorscale: 'Viridis', contours: { showlabels: true }, colorbar: { title: 'log µ' } }, { x: m.liquidus_C, y: m.FeO_wt, mode: 'lines', name: 'liquidus', line: { color: '#fff', dash: 'dash' } }], { xaxis: { title: 'T (°C)' }, yaxis: { title: 'FeO wt %' }, hovermode: 'closest' });
        plot(pS, [{ type: 'contour', x: m.T_C, y: m.FeO_wt, z: m.sigma_S_cm, colorscale: 'Hot', contours: { showlabels: true }, colorbar: { title: 'S/cm' } }], { xaxis: { title: 'T (°C)' }, yaxis: { title: 'FeO wt %' }, hovermode: 'closest' });
        plot(pL, [{ x: m.FeO_wt, y: m.liquidus_C, mode: 'lines+markers', name: 'liquidus (model)' }, { x: [st.slag.wt_pct.FeO], y: [p.T_C], mode: 'markers', marker: { size: 12, color: '#ff9f43' }, name: 'bath now' }], { xaxis: { title: 'FeO wt %' }, yaxis: { title: '°C' }, hovermode: 'closest' });
      }
      plot(pT, lineTraces(hi.columns, ['mu_eff_Pa_s', 'sigma_S_cm'], {}, { sigma_S_cm: 'y2' }), { yaxis: { title: 'Pa·s', type: 'log' }, yaxis2: { overlaying: 'y', side: 'right', title: 'S/cm', showgrid: false } });
    };
    await refresh(); await calc(); C.add(every(8000, refresh));
  },
  destroy() { C.run(); },
};
