import { make, lineOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { sessionGate, table } from "./ui.js";

let offs = [];
const INPUTS = [["dry_concentrate_tph", "Dry concentrate (t/h)", "dry_feed_tph"], ["oxygen_stream_Nm3h", "Oxygen stream (Nm³/h)", "oxygen_Nm3h"],
  ["air_stream_Nm3h", "Process air (Nm³/h)", "air_Nm3h"], ["flux_tph", "Silica flux (t/h)", "flux_tph"],
  ["settler_burner_fuel_kgph", "Settler fuel (kg/h)", "fuel_kgph"], ["recycle_dry_tph", "Dust recycle (t/h)", "recycle_tph"]];

export default {
  title: "Dynamic simulation", icon: "∿",
  async mount(el, ctx) {
    if (sessionGate(el, ctx)) return;
    el.innerHTML = `<h1>Dynamic simulation & process trajectories</h1>
      <p class="sub">Multizone dynamic plant: quasi-steady reaction shaft, settler matte/slag inventories with interface reactions,
      tap events, refractory thermal nodes and the dust loop. Dashed lines are estimator values (EKF on the reduced model);
      dots are delayed laboratory assays at their sample time. Operator changes apply to the simulated plant only.</p>
      <div class="grid g3">
        <div class="card span2"><h2>Operator inputs (simulated plant)</h2><div class="form" id="dy-in"></div>
          <div class="row" style="margin-top:8px"><button class="btn primary" id="dy-apply">Apply to simulation</button>
          <span class="muted small">Changes are audited. No plant write path exists.</span></div></div>
        <div class="card"><h2>Scenario & events</h2><div id="dy-ev" class="tscroll" style="max-height:200px"></div></div>
      </div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><div id="c1" class="chart"></div></div><div class="card"><div id="c2" class="chart"></div></div>
        <div class="card"><div id="c3" class="chart"></div></div><div class="card"><div id="c4" class="chart"></div></div>
        <div class="card"><div id="c5" class="chart"></div></div><div class="card"><div id="c6" class="chart"></div></div>
        <div class="card"><div id="c7" class="chart"></div></div><div class="card"><div id="c8" class="chart"></div></div>
        <div class="card"><div id="c9" class="chart"></div></div><div class="card"><div id="c10" class="chart"></div></div>
      </div>
      <div class="grid g2" style="margin-top:12px"><div class="card"><h2>Latest laboratory results</h2><div id="dy-lab" class="tscroll"></div></div>
      <div class="card"><h2>Model health (per interval)</h2><div id="dy-h"></div></div></div>`;
    if (!store.sessionState) await ctx.refreshState();
    const st = store.sessionState || {};
    const inp = st.inputs || {};
    el.querySelector("#dy-in").innerHTML = INPUTS.map(([k, l]) => `<label>${l}<input data-k="${k}" type="number" step="any" value="${inp[k] ?? ""}"></label>`).join("");
    el.querySelector("#dy-apply").onclick = async () => {
      const changes = {};
      el.querySelectorAll("#dy-in input").forEach((i) => { if (i.value !== "") changes[i.dataset.k] = parseFloat(i.value); });
      try { await ctx.api(`/api/v1/simulations/${store.session}/inputs`, { method: "POST", body: { changes } }); ctx.toast("Inputs applied to the simulated plant"); }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const C = {};
    for (let i = 1; i <= 10; i++) C[i] = make(el.querySelector("#c" + i), {});
    const draw = () => {
      const H = store.history; if (!H.length) return;
      const s = (k) => H.map((r) => [r.t_h, r[k]]);
      const e = (k, f = (x) => x) => H.map((r) => [r.t_h, f(r.estimate.x[k])]);
      const labs = (tag) => H.flatMap((r) => (r.lab || []).filter((m) => m.tag === tag).map((m) => [m.sample_time / 3600, m.value]));
      C[1].setOption(lineOpt({ title: "Matte grade (wt% Cu)", series: [{ name: "simulated plant", data: s("matte_Cu_wt") },
        { name: "estimate", data: e("matte_Cu_frac", (x) => 100 * x), lineStyle: { type: "dashed" } },
        { name: "lab assay", type: "scatter", data: labs("LAB.MATTE.CU_PCT"), symbolSize: 7 }] }), true);
      C[2].setOption(lineOpt({ title: "Temperatures (°C)", series: [{ name: "matte", data: s("T_matte_C") }, { name: "slag", data: s("T_slag_C") },
        { name: "slag est.", data: e("T_slag_K", (x) => x - 273.15), lineStyle: { type: "dashed" } },
        { name: "slag liquidus", data: s("slag_liquidus_C"), lineStyle: { type: "dotted" } },
        { name: "matte dip TC", type: "scatter", data: H.filter((r) => r.measurements["FSF.MATTE.T_DIP_C"] != null).map((r) => [r.t_h, r.measurements["FSF.MATTE.T_DIP_C"]]), symbolSize: 6 }] }), true);
      C[3].setOption(lineOpt({ title: "Layer levels (m)", series: [{ name: "matte", data: s("h_matte_m"), areaStyle: { opacity: 0.15 } },
        { name: "slag", data: s("h_slag_m") }, { name: "bath top", data: s("bath_level_m") },
        { name: "sounding", type: "scatter", data: H.filter((r) => r.measurements["FSF.BATH.LEVEL_M"] != null).map((r) => [r.t_h, r.measurements["FSF.BATH.LEVEL_M"]]), symbolSize: 6 }] }), true);
      C[4].setOption(lineOpt({ title: "Tapping (t/h)", series: [{ name: "matte tap", data: s("matte_tap_tph"), areaStyle: { opacity: 0.2 }, step: "end" },
        { name: "slag tap", data: s("slag_tap_tph"), areaStyle: { opacity: 0.2 }, step: "end" }] }), true);
      C[5].setOption(lineOpt({ title: "Slag chemistry", yAxes: [{ name: "wt%" }, { name: "Fe/SiO₂" }], series: [{ name: "Cu", data: s("slag_Cu_wt") },
        { name: "Cu entrained", data: s("slag_Cu_entrained_wt") }, { name: "Fe₃O₄", data: s("slag_Fe3O4_wt") },
        { name: "Fe/SiO₂", yAxisIndex: 1, data: s("slag_Fe_SiO2") }, { name: "Fe₃O₄ lab", type: "scatter", data: labs("LAB.SLAG.FE3O4_PCT"), symbolSize: 6 }] }), true);
      C[6].setOption(lineOpt({ title: "Off-gas", yAxes: [{ name: "vol% dry" }, { name: "Nm³/h" }], series: [{ name: "SO₂ (plant)", data: s("SO2_dry_vol_pct") },
        { name: "SO₂ analyser", data: H.map((r) => [r.t_h, r.measurements["FSF.OFFGAS.SO2_DRY_PCT"]]), lineStyle: { type: "dotted" } },
        { name: "O₂", data: s("O2_dry_vol_pct") }, { name: "wet flow", yAxisIndex: 1, data: s("offgas_wet_Nm3h") }] }), true);
      C[7].setOption(lineOpt({ title: "Heat flows (MW)", series: [{ name: "gas→bath", data: s("Q_gas_to_bath_MW") }, { name: "cooling water", data: s("Q_cooling_MW") },
        { name: "shell", data: s("Q_shell_MW") }, { name: "shaft", data: s("Q_shaft_MW") }, { name: "uptake", data: s("Q_uptake_MW") }, { name: "WHB recoverable", data: s("whb_recoverable_MW") }] }), true);
      C[8].setOption(lineOpt({ title: "Operator inputs", yAxes: [{ name: "Nm³/h" }, { name: "t/h, kg/h" }], series: [
        { name: "O₂", data: H.map((r) => [r.t_h, r.inputs.oxygen_Nm3h]), step: "end" }, { name: "air", data: H.map((r) => [r.t_h, r.inputs.air_Nm3h]), step: "end" },
        { name: "feed t/h", yAxisIndex: 1, data: H.map((r) => [r.t_h, r.inputs.dry_feed_tph]), step: "end" },
        { name: "flux t/h", yAxisIndex: 1, data: H.map((r) => [r.t_h, r.inputs.flux_tph]), step: "end" },
        { name: "fuel kg/h", yAxisIndex: 1, data: H.map((r) => [r.t_h, r.inputs.fuel_kgph]), step: "end" }] }), true);
      C[9].setOption(lineOpt({ title: "Settler physics", yAxes: [{ name: "h / Pa s" }, { name: "%" }], series: [{ name: "slag residence (h)", data: s("slag_residence_h") },
        { name: "slag viscosity (Pa s)", data: s("slag_viscosity_Pa_s") }, { name: "entrainment (%)", yAxisIndex: 1, data: H.map((r) => [r.t_h, 100 * r.entrainment_frac]) },
        { name: "superheat (K)", data: s("slag_superheat_K") }] }), true);
      C[10].setOption(lineOpt({ title: "Dust loop & shaft", yAxes: [{ name: "t, t/h" }, { name: "η O₂ %" }], series: [{ name: "dust (t/h)", data: s("dust_tph") },
        { name: "dust bin (t)", data: s("dust_bin_t") }, { name: "in transit (t)", data: s("dust_in_transit_t") },
        { name: "shaft O₂ utilisation", yAxisIndex: 1, data: H.map((r) => [r.t_h, 100 * r.shaft_eta_O2]) }] }), true);
      const labsAll = H.flatMap((r) => r.lab || []).slice(-30).reverse();
      el.querySelector("#dy-lab").innerHTML = labsAll.length ? table(["Sample", "Tag", "Value", "Sampled (h)", "Released (h)"],
        labsAll.map((m) => [esc(m.sample_id || ""), esc(m.tag), fmt(m.value, 2), fmt(m.sample_time / 3600, 2), fmt(m.ingestion_time / 3600, 2)])) :
        '<p class="muted">No assays released yet (samples are taken at tap openings; release delay 45–60 min).</p>';
      const last = H[H.length - 1];
      el.querySelector("#dy-h").innerHTML = table(["Check", "Value"], [["max element residual (interval)", fmt(last.balance.max_element_residual_pct, 8) + " %"],
        ["energy residual (interval)", fmt(last.balance.energy_residual_pct, 6) + " %"], ["ODE RHS evaluations", fmt(last.solver?.nfev, 0)],
        ["step wall time", fmt(last.solver?.wall_s, 3) + " s"], ["integrator", "BDF (Radau retry)"]]);
      const ss = store.sessionState;
      el.querySelector("#dy-ev").innerHTML = ss ? `<p class="small">Scenario: <b>${esc(ss.scenario)}</b></p>` +
        table(["t (h)", "Event"], [...(ss.applied_events || []).map((x) => [fmt(x.t_h, 2), "✓ " + esc(x.action + " " + (x.field || x.tag || x.phase || ""))]),
          ...(ss.pending_events || []).map((x) => [fmt(x.t_h, 2), "… " + esc(x.action + " " + (x.field || x.tag || x.phase || ""))]),
          ...H.flatMap((r) => r.events || []).slice(-12).map((x) => [fmt(x.t_s / 3600, 2), esc(x.event)])]) : "";
    };
    draw();
    offs = [store.on("records", draw), store.on("state", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};
