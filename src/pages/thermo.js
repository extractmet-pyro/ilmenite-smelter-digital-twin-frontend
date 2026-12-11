import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, field, num, plotDiv, formValues } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup();
export default {
  title: '12b · Thermodynamics & kinetics',
  subtitle: 'Element-balanced reaction network (A·S = 0), standard Gibbs energies, log K, reaction quotients and driving forces at the bath state, finite-rate kinetics r = k(T)·A_eff·f(a)·(1−Q/K), Ellingham lines and constrained Gibbs-energy minimisation (ideal-solution baseline; CALPHAD adapter for plant calibration).',
  async render(el) {
    const rx = h('div'); const pK = plotDiv('tall'); const pE = plotDiv('tall'); const pR = plotDiv('tall'); const gOut = h('div'); const op = h('div');
    const gf = h('div', { class: 'form' }, field('T (°C)', num('T_C', 1660)), ...['TiO2', 'FeO', 'Fe2O3', 'C', 'SiO2', 'MgO', 'MnO'].map((k) => field(`${k} kg`, num(k, { TiO2: 520, FeO: 300, Fe2O3: 150, C: 110, SiO2: 10, MgO: 8, MnO: 10 }[k]))));
    const runG = async () => { const v = formValues(gf); const T = v.T_C; delete v.T_C; const r = await E.gibbs({ T_C: T, feed_kg: v });
      clear(gOut).append(h('div', { class: 'small' }, `${r.method} · converged ${r.converged} · element residual ${r.element_residual_max.toExponential(2)} kmol · ${r.status}`),
        h('div', { class: 'grid g3' }, ...Object.entries(r.phases).map(([ph, d]) => card(`${ph} (${fmt(d.mass_kg, 1)} kg)`, table(Object.entries(d.wt_pct).filter(([, x]) => x > 0.01).sort((a, b) => b[1] - a[1]).map(([k, x]) => ({ k, x })), [{ key: 'k', label: 'Species' }, { key: 'x', label: 'wt %', d: 3 }]))))); };
    el.append(h('div', { class: 'grid g2' }, card('Reaction network at current bath state', rx, { cls: 'spanall' }), card('log₁₀ K vs temperature', pK), card('Ellingham diagram (ΔG° per mol O₂)', pE),
      card('Reaction / transfer rates at current state (kmol/h)', pR), card('Oxygen potential', op), card('Gibbs-energy minimisation (ideal baseline)', h('div', {}, gf, h('button', { class: 'primary', style: 'margin-top:8px', onclick: runG }, 'Equilibrate'), gOut), { cls: 'spanall' })));
    const [kv, el2] = await Promise.all([E.kvt(), E.ellingham()]);
    plot(pK, Object.entries(kv.series).map(([k, v]) => ({ x: kv.T_C, y: v, name: k, mode: 'lines' })), { xaxis: { title: 'T (°C)' }, yaxis: { title: 'log₁₀ K' }, legend: { font: { size: 9 } } });
    plot(pE, Object.entries(el2.lines).map(([k, v]) => ({ x: el2.T_K.map((t) => t - 273.15), y: v, name: k, mode: 'lines' })), { xaxis: { title: 'T (°C)' }, yaxis: { title: 'kJ / mol O₂' }, legend: { font: { size: 9 } } });
    const refresh = async () => {
      const st = await E.state(); const s = st.slag; const thermo = await E.thermo({ T_C: s.properties.T_C, slag_wt: s.wt_pct, metal_wt: st.metal.wt_pct });
      const rates = Object.fromEntries(st.reactions.map((r) => [r.id, r.rate_kmol_h]));
      clear(rx).append(table(thermo.reactions.map((r) => ({ ...r, rate: rates[r.id] })), [{ key: 'id', label: 'ID' }, { key: 'equation', label: 'Reaction' }, { key: 'dG0_kJ', label: 'ΔG° kJ', d: 1 }, { key: 'log10K', label: 'log K', d: 2 },
        { key: 'log10Q', label: 'log Q', d: 2 }, { key: 'dG_kJ', label: 'ΔG kJ', d: 1 }, { key: 'dH0_kJ', label: 'ΔH kJ', d: 1 }, { key: 'rate', label: 'rate kmol/h', d: 3 }]), h('div', { class: 'small muted' }, `${thermo.model} · T = ${fmt(thermo.T_C, 0)} °C · validity: ${thermo.validity.flag}`));
      const rr = st.reactions.filter((r) => Math.abs(r.rate_kmol_h) > 1e-4 && r.kind === 'chemical');
      plot(pR, [{ type: 'bar', orientation: 'h', y: rr.map((r) => r.equation), x: rr.map((r) => r.rate_kmol_h), text: rr.map((r) => `DF ${fmt(r.driving_force, 2)}`), textposition: 'auto' }], { margin: { l: 220 }, xaxis: { type: 'log', title: 'kmol/h' }, hovermode: 'closest' });
      clear(op).append(table([{ k: 'log10 pO₂ (Fe/FeO couple, slag T)', v: st.oxygen_potential.Fe_FeO_log10_pO2 }, { k: 'log10 pO₂ (Ti₂O₃/TiO₂ couple)', v: st.oxygen_potential.Ti2O3_TiO2_log10_pO2 },
        { k: 'RT ln pO₂ (kJ/mol O₂)', v: thermo.oxygen_potential_Fe_FeO.RTlnpO2_kJ }, { k: 'Carbon saturation in Fe (wt %)', v: thermo.carbon_saturation_wt }, ...Object.entries(st.activities.slag).filter(([, v]) => v < 0.999).map(([k, v]) => ({ k: `a(${k}) slag`, v }))],
      [{ key: 'k', label: 'Quantity' }, { key: 'v', label: 'Value', d: 4 }]));
    };
    await refresh(); await runG(); C.add(every(10000, refresh));
  },
  destroy() { C.run(); },
};
