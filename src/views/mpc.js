import { make, lineOpt, barOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { sessionGate, table, kpi } from "./ui.js";

let offs = [];
const CVS = ["production_grade_wt", "T_matte_C", "slag_Fe_SiO2", "slag_Fe3O4_wt", "SO2_dry_vol_pct", "offgas_wet_Nm3h"];
export default {
  title: "Advisory MPC", icon: "⟲",
  async mount(el, ctx) {
    if (sessionGate(el, ctx, "The advisory MPC works on the live simulation's estimated state.")) return;
    const cfgR = await ctx.api("/api/v1/mpc/config");
    const cfg = cfgR.config;
    el.innerHTML = `<h1>Advisory model predictive control</h1>
      <div class="note"><b>ADVISORY ONLY.</b> Recommendations are suggestions to the operator; there is no write path to a DCS/PLC.
      Accepting applies the move to the SIMULATED plant only. MPC limits are guardrails, not safety instrumented functions; the DCS/BMS
      keep authority. Stale recommendations expire and are never replayed.</div>
      <div class="grid g4" id="m-k"></div>
      <div class="card" style="margin-top:12px"><div class="row">
        <label class="small muted"><input type="checkbox" id="m-en" ${store.sessionState?.mpc_enabled ? "checked" : ""}> advisory MPC enabled</label>
        <label class="small muted"><input type="checkbox" id="m-auto" ${store.sessionState?.mpc_auto_apply ? "checked" : ""}> auto-apply in simulation (benchmarking only)</label>
        <button class="btn" id="m-now">Compute recommendation now</button>
        <button class="btn ok" id="m-acc">Accept (simulation)</button><button class="btn danger" id="m-rej">Reject</button>
        <span id="m-msg" class="small muted"></span></div></div>
      <div class="grid g3" style="margin-top:12px">
        <div class="card"><h2>First move</h2><div id="m-mv"></div><h3>Active constraints</h3><div id="m-ac"></div><h3>Objective & economics</h3><div id="m-ob"></div></div>
        <div class="card span2"><div class="grid g2" id="m-cv"></div></div>
        <div class="card span3"><div id="m-mvt" class="chart tall"></div></div>
        <div class="card span2"><h2>Configuration (engineer)</h2><div class="tscroll" id="m-cfg"></div><div class="row" style="margin-top:6px"><button class="btn" id="m-save">Validate & save configuration</button></div></div>
        <div class="card"><h2>Recommendation log</h2><div id="m-log" class="tscroll"></div></div>
        <div class="card span3"><h2>Closed-loop benchmark on the mismatched plant (simulation)</h2><div class="row"><button class="btn" id="b-ref">Show stored reference (4 h, blend change)</button>
          <button class="btn" id="b-run">Run new benchmark job (engineer, ≈3 min)</button><span id="b-msg" class="small muted"></span></div>
          <div class="grid g2"><div id="b-c1" class="chart tall"></div><div id="b-c2" class="chart tall"></div></div><div id="b-t" class="tscroll"></div></div>
      </div>`;
    el.querySelector("#m-cfg").innerHTML = table(["MV", "enabled", "lo", "hi", "rate/step", "R", "DCS loop"], cfg.mvs.map((m, i) => [esc(m.name),
      `<input type="checkbox" data-mv="${i}" data-f="enabled" ${m.enabled ? "checked" : ""}>`, `<input data-mv="${i}" data-f="lo" value="${m.lo}" style="width:80px">`,
      `<input data-mv="${i}" data-f="hi" value="${m.hi}" style="width:80px">`, `<input data-mv="${i}" data-f="rate" value="${m.rate}" style="width:70px">`,
      `<input data-mv="${i}" data-f="R" value="${m.R}" style="width:50px">`, `<span class="small muted">${esc(m.dcs_loop)}</span>`])) +
      table(["CV", "kind", "target", "lo", "hi", "Q"], cfg.cvs.map((c, i) => [esc(c.name), esc(c.kind), `<input data-cv="${i}" data-f="target" value="${c.target ?? ""}" style="width:80px">`,
        `<input data-cv="${i}" data-f="lo" value="${c.lo ?? ""}" style="width:80px">`, `<input data-cv="${i}" data-f="hi" value="${c.hi ?? ""}" style="width:80px">`, `<input data-cv="${i}" data-f="Q" value="${c.Q}" style="width:50px">`]));
    el.querySelector("#m-save").onclick = async () => {
      el.querySelectorAll("[data-mv]").forEach((i) => { const m = cfg.mvs[+i.dataset.mv]; m[i.dataset.f] = i.type === "checkbox" ? i.checked : parseFloat(i.value); });
      el.querySelectorAll("[data-cv]").forEach((i) => { const c = cfg.cvs[+i.dataset.cv]; c[i.dataset.f] = i.value === "" ? null : parseFloat(i.value); });
      try { const r = await ctx.api("/api/v1/mpc/config", { method: "PUT", body: cfg }); ctx.toast(`Configuration saved (${r.hash})`); } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const toggle = async () => {
      try { await ctx.api(`/api/v1/mpc/${store.session}/toggle`, { method: "POST", body: { enabled: el.querySelector("#m-en").checked, auto_apply: el.querySelector("#m-auto").checked } }); await ctx.refreshState(); }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    el.querySelector("#m-en").onchange = toggle; el.querySelector("#m-auto").onchange = toggle;
    el.querySelector("#m-now").onclick = async () => {
      el.querySelector("#m-msg").textContent = "solving…";
      try { const r = await ctx.api("/api/v1/mpc/recommend", { method: "POST", body: { session_id: store.session } }); store.sessionState.recommendation = r; draw(); el.querySelector("#m-msg").textContent = `${r.status} in ${fmt(r.total_time_s, 2)} s`; }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const decide = async (d) => {
      const r = store.sessionState?.recommendation; if (!r) return;
      try { const x = await ctx.api(`/api/v1/mpc/${store.session}/decision`, { method: "POST", body: { recommendation_id: r.id, decision: d } }); ctx.toast(`${d}: ${x.note}`); await ctx.refreshState(); }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    el.querySelector("#m-acc").onclick = () => decide("accept"); el.querySelector("#m-rej").onclick = () => decide("reject");
    const cvCharts = {};
    el.querySelector("#m-cv").innerHTML = CVS.map((c) => `<div id="cv-${c}" class="chart short"></div>`).join("");
    CVS.forEach((c) => (cvCharts[c] = make(el.querySelector("#cv-" + c), {})));
    const mvt = make(el.querySelector("#m-mvt"), {});
    const draw = () => {
      const st = store.sessionState; const r = st?.recommendation;
      el.querySelector("#m-k").innerHTML = [kpi("Status", r ? esc(r.status) : "—", "", r && r.status !== "recommendation" ? "warn" : ""),
        kpi("Reason codes", r ? esc((r.reason_codes || []).join(", ")) : "—"), kpi("Solve time", r ? fmt(r.solve_time_s, 3) : "—", "s", "", r ? `total ${fmt(r.total_time_s, 2)} s · ${esc(r.solver || "")}` : ""),
        kpi("Config", esc(r?.config_hash || cfgR.hash), "", "", `Np ${cfg.prediction_horizon} × ${cfg.dt_s} s · ${cfg.control_moves} move blocks`)].join("");
      if (!r || r.status !== "recommendation") {
        el.querySelector("#m-mv").innerHTML = r ? `<p class="warn-t">${esc((r.reason_text || []).join("; "))}</p>` : '<p class="muted">No recommendation yet — enable MPC and step/run the simulation, or compute now.</p>';
      } else {
        el.querySelector("#m-mv").innerHTML = table(["MV", "current", "recommended", "Δ"], Object.keys(r.first_move).map((n) => [esc(n), fmt(r.current_u[n], 1), fmt(r.recommended_u[n], 1),
          `<b class="${Math.abs(r.first_move[n]) > 1e-6 ? "accent-t" : "muted"}">${fmt(r.first_move[n], 2)}</b>`]));
        el.querySelector("#m-ac").innerHTML = r.active_constraints.length ? r.active_constraints.map((a) => `<span class="pill">${esc(a)}</span>`).join(" ") : '<span class="muted">none</span>';
        el.querySelector("#m-ob").innerHTML = table(["Term", "Value"], [...Object.entries(r.objective).map(([a, b]) => [esc(a), fmt(b, 3)]),
          ...Object.entries(r.economics_first_step || {}).map(([a, b]) => [esc("$/h " + a), fmt(b, 1)]), ...Object.entries(r.slacks || {}).filter(([, v]) => v > 1e-6).map(([a, b]) => ["slack " + esc(a), fmt(b, 3)])]) +
          `<p class="small muted">Steady targets: ${Object.entries(r.steady_targets?.attainable || {}).map(([a, b]) => `${esc(a)} ${fmt(b, 3)} (op. ${fmt(r.steady_targets.operator[a], 3)})`).join(" · ")}</p>`;
        const cvd = Object.fromEntries((cfg.cvs || []).map((c) => [c.name, c]));
        const t0 = store.latest()?.t_h || 0;
        CVS.forEach((c) => {
          const tax = r.time_axis_min.map((m) => t0 + m / 60);
          const ml = [];
          if (cvd[c]?.lo != null) ml.push({ yAxis: cvd[c].lo, lineStyle: { color: "#d29922" } });
          if (cvd[c]?.hi != null) ml.push({ yAxis: cvd[c].hi, lineStyle: { color: cvd[c].kind === "hard" ? "#f85149" : "#d29922" } });
          if (r.references[c] != null) ml.push({ yAxis: r.references[c], lineStyle: { color: "#3fb950", type: "dashed" } });
          cvCharts[c].setOption(lineOpt({ title: c, legend: false, series: [{ name: "with moves", data: tax.map((t, i) => [t, r.cv_prediction[c][i]]), markLine: { symbol: "none", data: ml, label: { show: false } } },
            { name: "free response", data: tax.map((t, i) => [t, r.cv_free_response[c][i]]), lineStyle: { type: "dotted" } }] }), true);
        });
        const tax = r.time_axis_min;
        mvt.setOption(lineOpt({ title: "Planned MV trajectories (only the first move is published)", xName: "min ahead", yAxes: [{ name: "Nm³/h" }, { name: "t/h, kg/h" }], series:
          Object.entries(r.mv_trajectory).map(([n, v]) => ({ name: n, data: tax.map((t, i) => [t, v[i]]), step: "end", yAxisIndex: /Nm3h/.test(n) ? 0 : 1 })) }), true);
      }
      el.querySelector("#m-log").innerHTML = table(["t (h)", "status", "reasons", "solve s"], store.history.filter((h) => h.mpc).slice(-40).reverse().map((h) => [fmt(h.t_h, 2), esc(h.mpc.status), esc((h.mpc.reason_codes || []).join(",")), fmt(h.mpc.solve_time_s, 3)]));
    };
    draw();
    offs = [store.on("state", draw)];
    const c1 = make(el.querySelector("#b-c1"), {}), c2 = make(el.querySelector("#b-c2"), {});
    const showBench = (b) => {
      const R = b.results;
      const col = { open_loop: "#9aa5b1", pi_baseline: "#f2a65a", mpc: "#4aa3ff" };
      c1.setOption(lineOpt({ title: "Matte grade on the simulated plant (wt% Cu)", series: Object.entries(R).map(([k, v]) => ({ name: k, data: v.trajectory.t_h.map((t, i) => [t, v.trajectory.matte_Cu_wt[i]]), lineStyle: { color: col[k] }, itemStyle: { color: col[k] } })) }), true);
      c2.setOption(lineOpt({ title: "Matte temperature (°C)", series: Object.entries(R).map(([k, v]) => ({ name: k, data: v.trajectory.t_h.map((t, i) => [t, v.trajectory.T_matte_C[i]]), lineStyle: { color: col[k] }, itemStyle: { color: col[k] } })) }), true);
      const keys = ["IAE_matte_Cu_wt", "IAE_T_matte_C", "IAE_slag_Fe_SiO2", "oxygen_used_kNm3", "fuel_used_t", "cu_to_slag_t", "TV_oxygen_Nm3h", "TV_flux_tph", "offgas_limit_violations", "mpc_no_recommendation_count", "mpc_solve_time_s_p50", "mpc_solve_time_s_p95"];
      el.querySelector("#b-t").innerHTML = table(["Metric", ...Object.keys(R)], keys.map((k) => [esc(k), ...Object.values(R).map((v) => fmt(v.metrics[k], 3))])) +
        `<p class="small muted">${esc(b.note)} · scenario ${esc(b.scenario)}, ${b.hours} h, seed ${b.seed}. IAE in (unit·h).</p>`;
    };
    el.querySelector("#b-ref").onclick = async () => { try { showBench(await ctx.api("/api/v1/mpc/benchmark/reference")); } catch (e) { ctx.toast(ctx.errMsg(e), true); } };
    el.querySelector("#b-run").onclick = async () => {
      try {
        const j = await ctx.api("/api/v1/mpc/benchmark", { method: "POST", body: { hours: 4, scenario: "blend_change" } });
        const poll = setInterval(async () => {
          const s = await ctx.api(`/api/v1/jobs/${j.job_id}`);
          el.querySelector("#b-msg").textContent = `${s.status} ${fmt(100 * s.progress, 0)} %`;
          if (["succeeded", "failed", "cancelled"].includes(s.status)) { clearInterval(poll); if (s.result) showBench(s.result); if (s.error) ctx.toast(s.error, true); }
        }, 2000);
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    el.querySelector("#b-ref").click();
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};
