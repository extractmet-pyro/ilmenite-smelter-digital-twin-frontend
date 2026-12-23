import { make, lineOpt, barOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { sessionGate, table, kpi } from "./ui.js";

let offs = [], timer = null;
const band = (H, key, f, sd = 2) => ({
  lo: H.map((r) => [r.t_h, f(r.estimate.x[key] - sd * r.estimate.std[key])]),
  hi: H.map((r) => [r.t_h, f(r.estimate.x[key] + sd * r.estimate.std[key])]),
});

export default {
  title: "State estimation", icon: "◎",
  async mount(el, ctx) {
    if (sessionGate(el, ctx, "The estimator runs on the live simulation.")) return;
    el.innerHTML = `<h1>State estimation, reconciliation and calibration</h1>
      <p class="sub">Extended Kalman filter on the reduced physics model with delayed laboratory assays processed at their sample time
      (correction propagated with stored transition matrices), innovation outlier rejection (NIS) and CUSUM drift detection.
      θ_heat and θ_O₂ are slow parameters absorbing heat-loss and oxygen-supply mismatch — the simulated plant deliberately differs from the model.
      Shaded bands are ±2σ.</p>
      <div class="grid g4" id="e-k"></div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><div id="e1" class="chart"></div></div><div class="card"><div id="e2" class="chart"></div></div>
        <div class="card"><div id="e3" class="chart"></div></div><div class="card"><div id="e4" class="chart"></div></div>
        <div class="card"><h2>Recent innovations</h2><div id="e5" class="tscroll"></div></div>
        <div class="card"><div id="e6" class="chart"></div><p class="small muted" id="e6m"></p></div>
        <div class="card"><h2>Data reconciliation (Cu, Fe, S, SiO₂ balances)</h2><button class="btn" id="rc-go">Reconcile a noisy steady window</button><div id="rc-out" class="tscroll"></div></div>
        <div class="card"><h2>Parameter calibration (engineer, background job)</h2>
          <div class="form"><label>Parameters<select id="cl-p" multiple size="5"><option selected>heat_loss_multiplier</option><option selected>overox_scale</option><option>k_mag_per_s</option><option>droplet_d50_um</option><option>gamma_CuO05</option></select></label>
          <label>Windows<input id="cl-n" type="number" value="4" min="1" max="12"></label><label>Max evaluations<input id="cl-e" type="number" value="12"></label></div>
          <button class="btn" id="cl-go">Start calibration job</button><div id="cl-out"></div></div>
      </div>`;
    const C = [1, 2, 3, 4, 6].reduce((a, i) => ({ ...a, [i]: make(el.querySelector("#e" + i), {}) }), {});
    const draw = async () => {
      const H = store.history; if (!H.length) return;
      const bandSeries = (b, name, color) => [
        { name: name + " −2σ", data: b.lo, lineStyle: { opacity: 0.25, type: "dotted", color } },
        { name: name + " +2σ", data: b.hi, lineStyle: { opacity: 0.25, type: "dotted", color } }];
      const labs = (tag) => H.flatMap((r) => (r.lab || []).filter((m) => m.tag === tag).map((m) => [m.sample_time / 3600, m.value]));
      C[1].setOption(lineOpt({ title: "Matte Cu: plant vs estimate (wt%)", series: [{ name: "plant (truth)", data: H.map((r) => [r.t_h, r.matte_Cu_wt]) },
        { name: "estimate", data: H.map((r) => [r.t_h, 100 * r.estimate.x.matte_Cu_frac]) }, ...bandSeries(band(H, "matte_Cu_frac", (v) => 100 * v), "est", "#f2a65a"),
        { name: "lab", type: "scatter", data: labs("LAB.MATTE.CU_PCT"), symbolSize: 7 }] }), true);
      C[2].setOption(lineOpt({ title: "Slag temperature: plant vs estimate (°C)", series: [{ name: "plant (truth)", data: H.map((r) => [r.t_h, r.T_slag_C]) },
        { name: "estimate", data: H.map((r) => [r.t_h, r.estimate.x.T_slag_K - 273.15]) }, ...bandSeries(band(H, "T_slag_K", (v) => v - 273.15), "est", "#f2a65a")] }), true);
      C[3].setOption(lineOpt({ title: "Slow parameters θ (estimate ±2σ)", series: [{ name: "θ heat loss", data: H.map((r) => [r.t_h, r.estimate.x.theta_heat]) },
        ...bandSeries(band(H, "theta_heat", (v) => v), "θh", "#4aa3ff"), { name: "θ O₂", data: H.map((r) => [r.t_h, r.estimate.x.theta_O2]) },
        ...bandSeries(band(H, "theta_O2", (v) => v), "θO", "#f2a65a")] }), true);
      C[4].setOption(lineOpt({ title: "Slag Fe₃O₄ & SiO₂ (wt%)", series: [{ name: "Fe₃O₄ plant", data: H.map((r) => [r.t_h, r.slag_Fe3O4_wt]) },
        { name: "Fe₃O₄ est.", data: H.map((r) => [r.t_h, 100 * r.estimate.x.slag_Fe3O4_frac]), lineStyle: { type: "dashed" } },
        { name: "SiO₂ plant", data: H.map((r) => [r.t_h, r.slag_SiO2_wt]) }, { name: "SiO₂ est.", data: H.map((r) => [r.t_h, 100 * r.estimate.x.slag_SiO2_frac]), lineStyle: { type: "dashed" } },
        { name: "Fe₃O₄ lab", type: "scatter", data: labs("LAB.SLAG.FE3O4_PCT"), symbolSize: 6 }] }), true);
      try {
        const e = await ctx.api(`/api/v1/estimation/${store.session}`);
        const inn = e.innovations.slice(-40).reverse();
        el.querySelector("#e5").innerHTML = table(["t (h)", "Tag", "Measured", "Predicted", "NIS", "Delay steps", "Applied"], inn.map((i) => [fmt(i.t / 3600, 2), esc(i.tag), fmt(i.value, 2),
          fmt(i.predicted, 2), fmt(i.nis, 2), i.delayed_steps, i.applied ? '<span class="ok-t">yes</span>' : `<span class="alarm-t">${esc(i.reason)}</span>`]));
        const o = e.observability;
        if (o && o.state_sensitivity_ranking) {
          C[6].setOption(barOpt({ title: `Observability: rank ${o.rank}/${o.n_states} (scaled sensitivity)`, horizontal: true,
            cats: o.state_sensitivity_ranking.map((x) => x.state).reverse(), series: [{ name: "score", data: o.state_sensitivity_ranking.map((x) => +x.score.toFixed(3)).reverse() }] }), true);
          el.querySelector("#e6m").textContent = "Column norms of the measurement-scaled observability matrix over 8 steps: low scores = weakly observable states (bounded soft objectives in MPC).";
        }
        const s = e.summary;
        el.querySelector("#e-k").innerHTML = [kpi("Matte Cu estimate", fmt(100 * s.states.matte_Cu_frac, 2), "wt%", "", `±${fmt(200 * s.std.matte_Cu_frac, 2)} (2σ)`),
          kpi("T slag estimate", fmt(s.states.T_slag_K - 273.15, 1), "°C", "", `±${fmt(2 * s.std.T_slag_K, 1)}`), kpi("θ heat loss", fmt(s.states.theta_heat, 3), "", "", `±${fmt(2 * s.std.theta_heat, 3)}`),
          kpi("Sensor flags", Object.keys(s.flags).length, "", Object.keys(s.flags).length ? "warn" : "", esc(Object.entries(s.flags).map(([a, b]) => `${a}: ${b}`).join("; ")))].join("");
      } catch (_) {}
    };
    draw();
    offs = [store.on("records", () => { clearTimeout(timer); timer = setTimeout(draw, 400); })];
    el.querySelector("#rc-go").onclick = async () => {
      try {
        const r = await ctx.api("/api/v1/estimation/reconcile", { method: "POST", body: {} });
        el.querySelector("#rc-out").innerHTML = `<p class="small">χ² = ${fmt(r.chi_square, 2)} (critical ${fmt(r.chi_square_critical_95, 2)}, dof ${r.degrees_of_freedom}) →
          <span class="${r.global_test_passed ? "ok-t" : "warn-t"}">${r.global_test_passed ? "no gross error" : "gross error suspected"}</span></p>` +
          table(["Stream", "Qty", "Measured", "σ", "Reconciled", "Adj/σ", "Flag"], r.rows.map((x) => [esc(x.stream), esc(x.quantity), fmt(x.measured, 3), fmt(x.sigma, 3), fmt(x.reconciled, 3),
            fmt(x.adjustment_sigma, 2), x.gross_error_suspect ? '<span class="alarm-t">suspect</span>' : ""])) +
          table(["Balance", "Before (t/h)", "After (t/h)"], Object.keys(r.imbalance_before).map((c) => [c, fmt(r.imbalance_before[c], 4), fmt(r.imbalance_after[c], 8)]));
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    el.querySelector("#cl-go").onclick = async () => {
      const ps = [...el.querySelector("#cl-p").selectedOptions].map((o) => o.value);
      try {
        const j = await ctx.api("/api/v1/estimation/calibrate", { method: "POST", body: { parameters: ps, n_windows: +el.querySelector("#cl-n").value, max_nfev: +el.querySelector("#cl-e").value } });
        const out = el.querySelector("#cl-out");
        const poll = setInterval(async () => {
          const s = await ctx.api(`/api/v1/jobs/${j.job_id}`);
          out.innerHTML = `<p class="small">job ${esc(j.job_id)}: ${esc(s.status)} ${fmt(100 * s.progress, 0)} %</p>`;
          if (["succeeded", "failed", "cancelled"].includes(s.status)) {
            clearInterval(poll);
            if (s.result) out.innerHTML += table(["Parameter", "Prior", "Estimate", "±σ", "Identifiable"], s.result.parameters.map((p) => [esc(p.name), fmt(p.prior, 4), fmt(p.estimate, 4), fmt(p.std, 4), p.identifiable ? "yes" : "no"])) +
              `<p class="small muted">objective data ${fmt(s.result.objective.data, 2)} + reg ${fmt(s.result.objective.regularisation, 3)} · ${s.result.evaluations} evaluations · SYNTHETIC windows</p>`;
            if (s.error) out.innerHTML += `<p class="alarm-t">${esc(s.error)}</p>`;
          }
        }, 1500);
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
  },
  unmount() { offs.forEach((o) => o()); offs = []; clearTimeout(timer); },
};
