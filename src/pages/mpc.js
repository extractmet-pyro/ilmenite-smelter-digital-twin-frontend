import { E } from '../api/endpoints.js';
import { pollJob } from '../api/client.js';
import { h, clear, toast } from '../utils/dom.js';
import { card, field, num, select, formValues, plotDiv, jobBar } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { fmt } from '../utils/format.js';

export default {
  title: '19 · MPC control centre (advisory)',
  subtitle: 'Linear (successive-linearisation QP/OSQP), nonlinear (single-shooting SLSQP) and economic MPC on the reduced-order hybrid model; J = Σ‖y−y_sp‖²_Q + Σ‖Δu‖²_R + Σ C_op + ρ‖ε‖². Independent supervisor validates every move; approval is audited and NEVER actuates plant equipment.',
  async render(el) {
    const tgt = h('div'); const cons = h('div'); const recBox = h('div'); const pY = plotDiv('xtall'); const pU = plotDiv('tall'); const hist = h('div'); const bench = h('div'); const pB = plotDiv('tall'); const jb = jobBar();
    const ctrl = select('controller', [['nonlinear_mpc', 'Nonlinear MPC'], ['linear_mpc', 'Linear / adaptive MPC (OSQP)'], ['economic_mpc', 'Economic MPC']], 'nonlinear_mpc');
    const applySim = h('input', { type: 'checkbox' });
    let current = null;
    const run = async () => { btn.disabled = true; try { current = await E.mpc(ctrl.value); show(current); loadHist(); } finally { btn.disabled = false; } };
    const btn = h('button', { class: 'primary', onclick: run }, 'Optimise now');
    const decide = async (decision) => { if (!current) return; try { const r = await E.approve({ rec_id: current.rec_id, decision, comment: `${decision} via operator desk`, apply_in_simulation: applySim.checked }); toast(r.note, 'success', 7000); loadHist(); } catch { /* toast shown */ } };
    el.append(h('div', { class: 'grid g3' },
      card('Optimise', h('div', {}, h('div', { class: 'row' }, ctrl, btn), h('div', { class: 'row', style: 'margin-top:8px' }, h('label', {}, applySim, ' apply approved move to the SIMULATED furnace (training only)')),
        h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'good', onclick: () => decide('approve') }, 'Approve'), h('button', { class: 'danger', onclick: () => decide('reject') }, 'Reject'), h('button', { onclick: () => decide('defer') }, 'Defer')),
        h('p', { class: 'small muted' }, 'Approval records user, time, recommendation ID, state version, expiry, disposition and supervisor checks. Actuator writes are disabled in this package.'))),
      card('Targets (soft tracking)', tgt), card('Constraints & weights', cons),
      card('Recommendation & explanation', recBox, { cls: 'spanall' }), card('Predicted output trajectories', pY, { cls: 'span2' }), card('Input plan', pU),
      card('Recommendation / approval history', hist, { cls: 'spanall' }),
      card('Closed-loop benchmark on the detailed simulator (software-in-the-loop)', h('div', {}, h('button', { onclick: async () => { const j = await E.benchmark({ hours: 8 }); const r = await pollJob(j.job_id, jb.update); if (r.status === 'succeeded') showBench(r.result); } }, 'Run benchmark: rules vs PI vs MPC-physics vs MPC-hybrid (job, ~1-2 min)'), jb.el, bench, pB), { cls: 'spanall' })));
    function show(r) {
      const c = r.candidate; const ex = r.explanation; const Y = c.Y_pred || []; const t = Y.map((_, i) => (i + 1) * c.dt_h * 60);
      clear(recBox).append(h('div', { class: 'row' }, h('b', {}, r.rec_id), okPill(r.supervisor.disposition === 'PASS', `Supervisor ${r.supervisor.disposition}`), h('span', { class: 'muted' }, `${c.controller} · ${c.solver} · ${c.status} · ${fmt(c.solve_ms, 0)} ms · it ${c.iterations} · expires ${r.expires_utc.slice(11, 19)} UTC · ${r.mode}`)),
        h('div', { class: 'grid g2', style: 'margin-top:8px' }, h('div', { class: 'explain' }, h('div', {}, h('b', {}, 'Current state: '), ex.current_state), h('b', {}, 'Proposed first move:'), h('ul', {}, ex.proposed_move.map((m) => h('li', {}, m))),
          h('div', {}, h('b', {}, 'Predicted: '), ex.predicted_end_of_horizon), h('div', {}, h('b', {}, 'Active constraints: '), ex.active_constraints.join(', ') || 'none'), h('div', {}, h('b', {}, 'Risks: '), ex.risks.join('; ')), h('div', { class: 'small muted' }, ex.validity)),
        h('div', {}, table(r.supervisor.checks, [{ key: 'check', label: 'Independent check' }, { key: 'pass', label: '', fmt: (v) => okPill(v) }, { key: 'detail', label: 'Detail' }]),
          table(Object.entries(c.objective || {}).map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Objective term' }, { key: 'v', label: 'Value', d: 3 }]),
          r.fallback ? h('div', { class: 'err small' }, `Fallback: ${r.fallback.policy} - ${r.fallback.message}`) : null)));
      if (!Y.length) return;
      const ysp = c.ysp; const names = ['FeO %', 'TiO₂eq %', 'superheat K', 'lining m'];
      const tr = []; names.forEach((n, i) => { tr.push({ x: t, y: Y.map((y) => y[i]), name: n, xaxis: 'x', yaxis: `y${i + 1}`, mode: 'lines+markers' }, { x: [0, t.at(-1)], y: [ysp[i], ysp[i]], name: `${n} target`, line: { dash: 'dash', color: '#888' }, yaxis: `y${i + 1}`, showlegend: false }); });
      tr.push({ x: [0, t.at(-1)], y: [0, 0], yaxis: 'y3', line: { color: '#ff5c5c', dash: 'dot' }, name: 'superheat min' });
      plot(pY, tr, { grid: { rows: 4, columns: 1, shared_xaxes: true }, yaxis: { title: 'FeO' }, yaxis2: { title: 'TiO₂eq' }, yaxis3: { title: 'SH K' }, yaxis4: { title: 'δ m' }, xaxis: { title: 'prediction horizon (min)' }, height: 540 });
      const U = c.U_plan; plot(pU, ['Power MW', 'Ore t/h', 'Reductant t/h'].map((n, i) => ({ x: [0, ...t], y: [c.u_prev[i], ...U.map((u) => u[i])], name: n, line: { shape: 'hv' }, yaxis: i === 2 ? 'y2' : 'y' })),
        { yaxis: { title: 'MW, t/h' }, yaxis2: { overlaying: 'y', side: 'right', title: 'reductant t/h', showgrid: false }, xaxis: { title: 'min' } });
    }
    function showBench(r) {
      clear(bench).append(table(r.results.map((x) => ({ s: x.strategy, ...x.metrics })), [{ key: 's', label: 'Strategy' }, { key: 'IAE_FeO', label: 'IAE FeO (%·h)', d: 2 }, { key: 'IAE_TiO2eq', label: 'IAE TiO₂eq', d: 2 }, { key: 'superheat_violations_h', label: 'SH viol. h', d: 2 },
        { key: 'lining_std_mm', label: 'δ std mm', d: 1 }, { key: 'move_smoothness', label: 'Moves', d: 2 }, { key: 'energy_MWh', label: 'MWh', d: 1 }, { key: 'reductant_t', label: 'Red. t', d: 2 }, { key: 'ore_t', label: 'Ore t', d: 1 }, { key: 'final_FeO', label: 'FeO end', d: 2 }, { key: 'final_TiO2eq', label: 'TiO₂eq end', d: 2 }]),
      h('div', { class: 'small muted' }, `${r.disturbance} · best IAE(FeO): ${r.best_IAE_FeO} · ${r.disclosure}`));
      plot(pB, r.results.map((x) => ({ x: x.trajectory.map((p) => p.t_h), y: x.trajectory.map((p) => p.FeO), name: x.strategy })), { yaxis: { title: 'slag FeO %' }, xaxis: { title: 't (h)' } });
    }
    async function loadHist() {
      const rs = await E.recs();
      clear(hist).append(table([...rs].reverse().map((r) => ({ id: r.rec_id, t: r.sim_time_h, c: r.controller, d: r.supervisor.disposition, u: (r.candidate.u_first || []).map((v) => v.toFixed(2)).join(' / '), ap: r.approval ? `${r.approval.decision} by ${r.approval.user_name}${r.approval.applied_in_simulation ? ' (applied to sim.)' : ''}` : '–' })),
        [{ key: 'id', label: 'Rec ID' }, { key: 't', label: 't_sim h', d: 2 }, { key: 'c', label: 'Controller' }, { key: 'd', label: 'Supervisor' }, { key: 'u', label: 'First move P/ore/red' }, { key: 'ap', label: 'Disposition' }]));
    }
    const cs = await E.constraints();
    const tf = h('div', { class: 'form' }, ...Object.entries(cs.targets).map(([k, v]) => field(k, num(k, v))));
    clear(tgt).append(tf, h('button', { style: 'margin-top:8px', onclick: async () => { await E.targets(formValues(tf)); toast('Targets updated (audited)', 'success'); } }, 'Update targets'));
    clear(cons).append(table([{ k: 'u_min [P, ore, red]', v: cs.constraints.u_min.join(' / ') }, { k: 'u_max', v: cs.constraints.u_max.join(' / ') }, { k: 'Δu_max per step', v: cs.constraints.du_max.join(' / ') }, { k: 'superheat (soft) K', v: cs.constraints.superheat_K.join(' … ') },
      { k: 'lining (soft) m', v: cs.constraints.lining_m.join(' … ') }, { k: 'Q [TiO₂eq, FeO, SH, δ]', v: cs.weights.Q.join(' / ') }, { k: 'R [P, ore, red]', v: cs.weights.R.join(' / ') }, { k: 'Horizon / Np / Nc', v: `${cs.horizon_min} min / ${cs.Np} / ${cs.Nc}` }],
    [{ key: 'k', label: 'Item' }, { key: 'v', label: 'Value' }]), h('div', { class: 'small muted' }, cs.constraints.type.inputs));
    await loadHist(); await run();
  },
};
