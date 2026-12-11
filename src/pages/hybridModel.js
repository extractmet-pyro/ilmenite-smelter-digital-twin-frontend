import { E } from '../api/endpoints.js';
import { pollJob } from '../api/client.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv, jobBar } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { kpi, kpiRow } from '../components/kpiCards.js';
import { every, cleanup } from '../utils/page.js';
import { fmt } from '../utils/format.js';

const C = cleanup(); const trend = { t: [], phys: [], ml: [], fused: [], truth: [] };
export default {
  title: '18 · Hybrid physics–ML model & state estimation',
  subtitle: 'EKF on the reduced-order physics model with multi-rate measurements and DELAYED lab assays (fixed-lag replay), ML soft sensors fused by inverse variance with OOD gating and physics-only fallback; residual learning projected onto the elemental-closure set; constrained WLS data reconciliation; ROM parameter estimation with identifiability.',
  async render(el) {
    const top = h('div'); const fz = h('div'); const pF = plotDiv(); const pI = plotDiv(); const th = h('div'); const rec = h('div'); const pA = plotDiv('tall'); const abT = h('div'); const jb = jobBar();
    el.append(top, h('div', { class: 'grid g2' }, card('Physics vs ML vs fused (FeO)', pF), card('Estimator innovations (NIS)', pI), card('Fusion detail', fz), card('ROM parameters θ (calibration)', h('div', {}, h('button', { onclick: async () => { const r = await E.calibrate(); showTheta(r.theta, r); } }, 'Calibrate θ on recent history'), th)),
      card('Data reconciliation (WLS with Fe, Ti, C balances)', h('div', {}, h('button', { onclick: async () => showRec(await E.reconcile({})) }, 'Reconcile example hourly measurements'), rec)),
      card('Ablation: physics-only vs ML-only vs hybrid (hold-out campaign)', h('div', {}, h('button', { class: 'primary', onclick: async () => { const j = await E.ablation(); const r = await pollJob(j.job_id, jb.update); if (r.status === 'succeeded') showAbl(r.result); } }, 'Run ablation (job)'), jb.el, abT, pA), { cls: 'spanall' })));
    const showTheta = (t, r) => clear(th).append(...[table(Object.entries(t).map(([k, v]) => ({ k, v, sd: r?.std?.[k] })), [{ key: 'k', label: 'θ' }, { key: 'v', label: 'Value', d: 4 }, { key: 'sd', label: 'Std', d: 4 }]),
      r ? h('div', { class: 'small muted' }, `Jacobian condition ${fmt(r.jacobian_condition, 0)} · identifiable ${r.identifiable} · converged ${r.converged}`) : null].filter(Boolean));
    const showRec = (r) => clear(rec).append(table(Object.keys(r.measured).map((k) => ({ k, m: r.measured[k], rr: r.reconciled[k], a: r.adjustment[k], n: r.normalised_adjustment[k] })),
      [{ key: 'k', label: 'Flow' }, { key: 'm', label: 'Measured', d: 3 }, { key: 'rr', label: 'Reconciled', d: 3 }, { key: 'a', label: 'Adjustment', d: 3 }, { key: 'n', label: 'Adj/σ', d: 2 }]),
    h('div', { class: 'small muted' }, `Constraint residual before ${r.constraint_residual_before.map((x) => x.toFixed(3)).join(', ')} → after ${r.constraint_residual_after.map((x) => x.toExponential(1)).join(', ')} · gross-error suspects: ${r.gross_error_suspects.join(', ') || 'none'}`));
    const showAbl = (r) => {
      clear(abT).append(table(['FeO', 'TiO2eq'].flatMap((k) => ['physics_only', 'ml_only', 'hybrid_residual'].map((m) => ({ k, m, mae: r[k][m].MAE, rmse: r[k][m].RMSE, bias: r[k][m].bias, r2: r[k][m].R2 })))
        , [{ key: 'k', label: 'Target' }, { key: 'm', label: 'Model' }, { key: 'mae', label: 'MAE', d: 3 }, { key: 'rmse', label: 'RMSE', d: 3 }, { key: 'bias', label: 'Bias', d: 3 }, { key: 'r2', label: 'R²', d: 3 }]), h('div', { class: 'small muted' }, r.note));
      const s = r.FeO.series; plot(pA, [{ x: s.t_h, y: s.truth, name: 'synthetic truth' }, { x: s.t_h, y: s.physics, name: 'physics ROM' }, { x: s.t_h, y: s.ml, name: 'ML only' }, { x: s.t_h, y: s.hybrid, name: 'hybrid' }], { yaxis: { title: 'FeO %' }, xaxis: { title: 't (h)' } });
    };
    const refresh = async () => {
      const [r, es] = await Promise.all([E.hybrid(), E.estimator()]); const f = r.fused; const x = r.estimator;
      clear(top).append(kpiRow([kpi('FeO fused', f.FeO.value, '%', { sub: `±${fmt(f.FeO.sigma, 2)} · ${f.FeO.source}` }), kpi('FeO physics (EKF)', f.FeO.physics, '%'), kpi('FeO ML', f.FeO.ml, '%'), kpi('FeO sim. truth', f.FeO.simulation_truth, '%'),
        kpi('TiO₂eq fused', f.TiO2eq.value, '%', { sub: `±${fmt(f.TiO2eq.sigma, 2)}` }), kpi('Superheat (EKF)', x.x.superheat_K, 'K', { sub: `±${fmt(x.sigma.superheat_K, 1)}` }), kpi('Lining (EKF)', x.x.delta_mean_m * 1000, 'mm', { d: 0 }), kpi('Projection moved', r.projection.moved_by, 'wt %', { d: 4 })]));
      trend.t.push(new Date().toLocaleTimeString()); trend.phys.push(f.FeO.physics); trend.ml.push(f.FeO.ml); trend.fused.push(f.FeO.value); trend.truth.push(f.FeO.simulation_truth);
      Object.values(trend).forEach((a) => a.length > 120 && a.shift());
      plot(pF, [{ x: trend.t, y: trend.truth, name: 'simulation truth' }, { x: trend.t, y: trend.phys, name: 'physics (EKF)' }, { x: trend.t, y: trend.ml, name: 'ML' }, { x: trend.t, y: trend.fused, name: 'fused' }], { yaxis: { title: 'FeO %' } });
      plot(pI, [{ x: es.innovations.map((i) => i.t_h), y: es.innovations.map((i) => i.nis), mode: 'markers', marker: { color: es.innovations.map((i) => (i.label.includes('lab') ? '#ff9f43' : '#36c2ff')) }, text: es.innovations.map((i) => i.label) }], { yaxis: { title: 'NIS' }, xaxis: { title: 'estimator t (h)' }, hovermode: 'closest' });
      clear(fz).append(table(Object.entries(f).map(([k, v]) => ({ k, ...v })), [{ key: 'k', label: 'Variable' }, { key: 'physics', label: 'Physics', d: 3 }, { key: 'ml', label: 'ML', d: 3 }, { key: 'value', label: 'Fused', d: 3 }, { key: 'sigma', label: 'σ', d: 3 }, { key: 'simulation_truth', label: 'Truth (sim.)', d: 3 }, { key: 'source', label: 'Source' }]),
        h('div', { class: 'small muted' }, `Labels: ${Object.entries(r.labels).map(([a, b]) => `${a} = ${b}`).join(' · ')}`));
      if (!th.firstChild) showTheta(es.theta);
    };
    await refresh(); C.add(every(6000, refresh));
  },
  destroy() { C.run(); },
};
