import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '14 · Freeze-lining & refractory monitor',
  subtitle: 'Zonal (sectors × bands) moving-boundary model ρ_f·L_eff·dδ/dt = q_out − q_in with transient refractory nodes and coupled shell conduction/convection/radiation. Inverse estimate from simulated thermocouples ± 1σ. Model estimates - not measurements; no absolute thickness accuracy is claimed.',
  async render(el) {
    const top = h('div'); const hm1 = plotDiv('tall'); const hm2 = plotDiv('tall'); const hm3 = plotDiv('tall'); const pol = plotDiv('tall'); const inv = plotDiv('tall'); const tr = plotDiv(); const t = h('div');
    el.append(top, h('div', { class: 'grid g2' }, card('Freeze-lining thickness (mm) - model', hm1), card('Hot-face heat flux (kW/m²)', hm2), card('Refractory node temperature (°C)', hm3), card('Plan view: slag-band thickness by sector', pol),
      card('Inverse estimate vs model (slag band, ±1σ)', inv), card('Lining trajectories', tr), card('Zone table', t, { cls: 'spanall' })));
    const refresh = async () => {
      const L = await E.lining(); const ns = L.n_sectors; const bands = L.band_edges_m.slice(0, -1).map((e, j) => `B${j + 1} ${e.toFixed(2)}-${L.band_edges_m[j + 1].toFixed(2)} m (${L.band_modes[j]})`);
      const sec = Array.from({ length: ns }, (_, i) => `S${i + 1}`);
      const T = (m) => m[0].map((_, j) => m.map((r) => r[j]));
      clear(top).append(kpiRow([kpi('Mean thickness', L.mean_delta_m * 1000, 'mm', { d: 0 }), kpi('Minimum', L.min_delta_m * 1000, 'mm', { d: 0, lo: 50, warnLo: 80 }),
        kpi('Max refractory T', Math.max(...L.T_refractory_C.flat()), '°C', { d: 0 }), kpi('Min refractory left', Math.min(...L.refractory_thickness_m.flat()) * 1000, 'mm', { d: 0 }),
        kpi('Max hot-face flux', Math.max(...L.q_hotface_W_m2.flat()) / 1000, 'kW/m²', { d: 1 }), kpi('Max shell T', Math.max(...L.T_shell_C.flat()), '°C', { d: 0 })]));
      plot(hm1, [{ type: 'heatmap', x: sec, y: bands, z: T(L.delta_m).map((r) => r.map((v) => v * 1000)), colorscale: 'RdBu', zmin: 0, zmax: 300, colorbar: { title: 'mm' } }], { hovermode: 'closest', margin: { l: 190 } });
      plot(hm2, [{ type: 'heatmap', x: sec, y: bands, z: T(L.q_hotface_W_m2).map((r) => r.map((v) => v / 1000)), colorscale: 'Hot', reversescale: true, colorbar: { title: 'kW/m²' } }], { hovermode: 'closest', margin: { l: 190 } });
      plot(hm3, [{ type: 'heatmap', x: sec, y: bands, z: T(L.T_refractory_C), colorscale: 'Turbo', colorbar: { title: '°C' } }], { hovermode: 'closest', margin: { l: 190 } });
      const th = sec.map((_, i) => (i + 0.5) * 360 / ns);
      plot(pol, [1, 2].map((j) => ({ type: 'barpolar', r: L.delta_m.map((r) => r[j] * 1000), theta: th, name: bands[j], opacity: 0.75 })), { polar: { radialaxis: { title: 'mm' }, angularaxis: { direction: 'clockwise' } }, hovermode: 'closest' });
      if (L.inverse_estimate) {
        const ie = L.inverse_estimate; const j = 2;
        plot(inv, [{ x: sec, y: L.delta_m.map((r) => r[j] * 1000), name: 'model state', mode: 'lines+markers' },
          { x: sec, y: ie.delta_est_m.map((r) => r[j] * 1000), name: 'inverse estimate', mode: 'markers', error_y: { type: 'data', array: ie.sigma_m.map((r) => r[j] * 1000), visible: true } }],
        { yaxis: { title: 'mm' }, hovermode: 'closest', annotations: [{ text: ie.note, showarrow: false, xref: 'paper', yref: 'paper', x: 0, y: 1.08, font: { size: 9 } }] });
      }
      plot(tr, lineTraces(L.history, ['lining_mean_m', 'lining_min_m', 'lining_slag_band_m', 'lining_top_band_m', 'refractory_min_m']), { yaxis: { title: 'm' } });
      const rows = []; for (let i = 0; i < ns; i++) for (let j = 0; j < L.band_edges_m.length - 1; j++) rows.push({ z: `S${i + 1}/B${j + 1}`, d: L.delta_m[i][j] * 1000, lr: L.refractory_thickness_m[i][j] * 1000, Tr: L.T_refractory_C[i][j], q: L.q_hotface_W_m2[i][j] / 1000, qc: L.q_cool_W_m2[i][j] / 1000, Ts: L.T_shell_C[i][j], tc: L.T_thermocouple_C[i][j], est: L.inverse_estimate ? L.inverse_estimate.delta_est_m[i][j] * 1000 : null, sig: L.inverse_estimate ? L.inverse_estimate.sigma_m[i][j] * 1000 : null });
      clear(t).append(table(rows, [{ key: 'z', label: 'Zone' }, { key: 'd', label: 'δ model mm', d: 0 }, { key: 'est', label: 'δ inverse mm', d: 0 }, { key: 'sig', label: '±1σ mm', d: 0 }, { key: 'lr', label: 'Refr. mm', d: 0 }, { key: 'Tr', label: 'T_ref °C', d: 0 }, { key: 'tc', label: 'TC °C', d: 0 }, { key: 'q', label: 'q_hot kW/m²', d: 1 }, { key: 'qc', label: 'q_cool kW/m²', d: 1 }, { key: 'Ts', label: 'Shell °C', d: 0 }], { max: 200 }));
    };
    await refresh(); C.add(every(8000, refresh));
  },
  destroy() { C.run(); },
};
