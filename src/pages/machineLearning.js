import { E } from '../api/endpoints.js';
import { pollJob } from '../api/client.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv, jobBar } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { fmt } from '../utils/format.js';

export default {
  title: '17 · Machine learning',
  subtitle: 'Soft sensors (TiO₂eq, FeO, Ti₂O₃, bath T, metal C, kWh/t, lining), classifiers (arc instability, tapping risk) and anomaly / drift detection. Chronological campaign hold-outs, leakage-safe pipelines, conformal 90 % intervals, registry with rollback. Trained on LABELLED SYNTHETIC data - not proof of plant performance.',
  async render(el) {
    const ds = h('div'); const reg = h('div'); const live = h('div'); const met = h('div'); const pPV = plotDiv('tall'); const pFI = plotDiv('tall'); const pDr = plotDiv('tall'); const pDS = plotDiv();
    const jb = jobBar(); const sel = h('select');
    const train = h('button', { class: 'primary', onclick: async () => { train.disabled = true; try { const j = await E.mlTrain(); const r = await pollJob(j.job_id, jb.update); if (r.status === 'succeeded') showReport(r.result); load(); } finally { train.disabled = false; } } }, 'Train / retrain all models (job)');
    el.append(h('div', { class: 'grid g2' }, card('Dataset (synthetic campaigns)', h('div', {}, ds, pDS)), card('Training', h('div', {}, train, jb.el, met)),
      card('Predicted vs actual (hold-out campaign)', h('div', {}, sel, pPV)), card('Permutation feature importance', pFI), card('Live soft-sensor predictions', live), card('Drift (PSI live vs training)', pDr), card('Model registry', reg, { cls: 'spanall' })));
    let report = null;
    function showReport(r) {
      report = r; clear(sel); Object.keys(r.regressors).forEach((k) => sel.append(h('option', { value: k }, k))); sel.onchange = drawSel; drawSel();
      clear(met).append(table(Object.entries(r.regressors).map(([k, v]) => ({ k, sel: v.selected, mr: v.metrics.ridge.test.MAE, mg: v.metrics.gbr.test.MAE, r2: v.metrics[v.selected].test.R2, cov: v.metrics[v.selected].test.PI90_coverage, bias: v.metrics[v.selected].test.bias })),
        [{ key: 'k', label: 'Target' }, { key: 'sel', label: 'Selected (by val.)' }, { key: 'mr', label: 'MAE ridge', d: 3 }, { key: 'mg', label: 'MAE GBR', d: 3 }, { key: 'r2', label: 'R² test', d: 3 }, { key: 'bias', label: 'Bias', d: 3 }, { key: 'cov', label: 'PI90 coverage', d: 2 }]),
      h('div', {}, table(Object.entries(r.classifiers).map(([k, v]) => ({ k, ...v })), [{ key: 'k', label: 'Classifier' }, { key: 'precision', label: 'Precision', d: 2 }, { key: 'recall', label: 'Recall', d: 2 }, { key: 'false_alarm_rate', label: 'False alarm', d: 3 }, { key: 'status', label: 'Status' }])),
      h('div', { class: 'small muted' }, `Split: train campaigns ${r.split.train.join(',')} · validation ${r.split.validation} · test ${r.split.test} · data hash ${r.training_data_hash} · ${r.disclosure}`));
    }
    function drawSel() {
      const v = report.regressors[sel.value]; const s = v.series;
      plot(pPV, [{ x: s.t_h, y: s.truth, name: 'synthetic truth', mode: 'lines' }, { x: s.t_h, y: s.pred, name: `prediction (${v.selected})`, mode: 'lines' },
        { x: s.t_h, y: s.pred.map((p) => p + s.halfwidth), name: 'PI90 upper', line: { dash: 'dot', width: 1 } }, { x: s.t_h, y: s.pred.map((p) => p - s.halfwidth), name: 'PI90 lower', line: { dash: 'dot', width: 1 } }], { xaxis: { title: 't (h)' } });
      plot(pFI, [{ type: 'bar', orientation: 'h', y: v.importance.map((x) => x.feature).reverse(), x: v.importance.map((x) => x.importance).reverse() }], { margin: { l: 170 }, hovermode: 'closest' });
    }
    async function load() {
      const [d, m, p] = await Promise.all([E.mlData(), E.mlModels(), E.mlPredict()]);
      clear(ds).append(h('div', { class: 'small' }, `${d.rows} rows · ${d.campaigns} campaigns · ${d.label} · valid schema: `, okPill(d.validation.valid)),
        table(d.per_campaign, [{ key: 'campaign', label: 'Campaign', d: 0 }, { key: 'ore', label: 'Ore' }, { key: 'red', label: 'Reductant' }, { key: 'hours', label: 'Hours', d: 1 }]));
      const sr = d.series;
      plot(pDS, [0, 1, 2, 3, 4].map((c) => ({ x: sr.t_h.filter((_, i) => sr.campaign[i] === c), y: sr.y_TiO2eq.filter((_, i) => sr.campaign[i] === c), name: `C${c} TiO₂eq`, mode: 'lines' })), { yaxis: { title: 'TiO₂eq %' } });
      clear(reg).append(table(m.models, [{ key: 'name', label: 'Model' }, { key: 'version', label: 'Version' }, { key: 'model_type', label: 'Type' }, { key: 'target', label: 'Target' }, { key: 'approval_state', label: 'Approval' }, { key: 'training_data_hash', label: 'Data hash' }, { key: 'created_utc', label: 'Created' }]));
      clear(live).append(table(Object.entries(p.soft_sensors).map(([k, v]) => ({ k, v: v.value, lo: v.pi90?.[0], hi: v.pi90?.[1], conf: v.confidence, gated: v.gated, ood: (v.out_of_domain_features || []).join(', '), st: v.status })),
        [{ key: 'k', label: 'Soft sensor' }, { key: 'v', label: 'Prediction', d: 3 }, { key: 'lo', label: 'PI90 low', d: 3 }, { key: 'hi', label: 'PI90 high', d: 3 }, { key: 'conf', label: 'Confidence', d: 2 }, { key: 'gated', label: 'Gated' }, { key: 'ood', label: 'Out-of-domain features' }]));
      try { const dr = await E.mlDrift(); const e = Object.entries(dr.psi).sort((a, b) => b[1] - a[1]).slice(0, 15);
        plot(pDr, [{ type: 'bar', orientation: 'h', y: e.map((x) => x[0]).reverse(), x: e.map((x) => x[1]).reverse(), marker: { color: e.map((x) => (x[1] > 0.25 ? '#ff5c5c' : x[1] > 0.1 ? '#f1c40f' : '#2ecc71')).reverse() } }], { margin: { l: 170 }, title: `status: ${dr.status} (max PSI ${fmt(dr.max_psi, 2)})`, hovermode: 'closest' }); } catch { /* optional */ }
      const rep = await E.mlReport(); if (rep.regressors) showReport(rep);
    }
    await load();
  },
};
