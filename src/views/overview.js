import { make, lineOpt } from "../lib/charts.js";
import { esc, fmt, statusClass } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, waitSteady, table } from "./ui.js";

let offs = [];
export default {
  title: "Overview", icon: "◧",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    el.innerHTML = `
      <h1>Plant overview</h1>
      <p class="sub">Key performance indicators of the copper flash smelting furnace. Live values come from the running
      simulation session (simulated plant with model mismatch); design-basis values come from the first-principles steady
      state. All data are synthetic.</p>
      <div class="grid g6" id="ov-kpi"></div>
      <div class="grid g3" style="margin-top:12px">
        <div class="card span2"><h2>Live trends</h2><div id="ov-tr" class="chart tall"></div><div id="ov-tr-msg" class="muted small"></div></div>
        <div class="card"><h2>Active alarms</h2><div id="ov-al" class="tscroll" style="max-height:330px"></div></div>
        <div class="card span2"><h2>Design-basis mass flow (steady state, t/h)</h2><div id="ov-sk" class="chart tall"></div></div>
        <div class="card"><h2>Advisory MPC</h2><div id="ov-mpc"></div><h3>Estimator</h3><div id="ov-est"></div></div>
      </div>`;
    const tr = make(el.querySelector("#ov-tr"), lineOpt({ series: [], yAxes: [{ name: "wt%" }, { name: "°C" }] }));
    const sk = make(el.querySelector("#ov-sk"), {});
    drawSankey(sk, ss);
    const draw = () => {
      const r = store.latest();
      const k = ss.kpis;
      const live = !!r;
      const v = (a, b) => (live && r[a] !== undefined && r[a] !== null ? r[a] : k[b]);
      const src = live ? "live" : "design";
      el.querySelector("#ov-kpi").innerHTML = [
        kpi(`Matte grade (${src})`, fmt(v("matte_Cu_wt", "matte_grade_Cu_wt"), 2), "wt% Cu", statusClass(v("matte_Cu_wt", "matte_grade_Cu_wt"), 58, 66, 1), "target 62"),
        kpi("Matte temperature", fmt(v("T_matte_C", "T_matte_C"), 0), "°C", statusClass(v("T_matte_C", "T_matte_C"), 1180, 1290, 15), "target 1235"),
        kpi("Slag temperature", fmt(v("T_slag_C", "T_slag_C"), 0), "°C"),
        kpi("Slag superheat", fmt(v("slag_superheat_K", "slag_superheat_K"), 0), "K", statusClass(v("slag_superheat_K", "slag_superheat_K"), 25, null, 20)),
        kpi("Slag Cu (total)", fmt(v("slag_Cu_wt", "slag_Cu_total_wt"), 2), "wt%", statusClass(v("slag_Cu_wt", "slag_Cu_total_wt"), null, 1.8, 0.3)),
        kpi("Slag Fe/SiO₂", fmt(v("slag_Fe_SiO2", "slag_Fe_SiO2_elemental"), 3), "–", statusClass(v("slag_Fe_SiO2", "slag_Fe_SiO2_elemental"), 1.05, 1.35, 0.05)),
        kpi("Slag Fe₃O₄", fmt(v("slag_Fe3O4_wt", "slag_Fe3O4_wt"), 1), "wt%", statusClass(v("slag_Fe3O4_wt", "slag_Fe3O4_wt"), null, 12, 2)),
        kpi("Off-gas SO₂ (dry)", fmt(v("SO2_dry_vol_pct", "SO2_dry_vol_pct"), 1), "vol%"),
        kpi("Off-gas (wet)", fmt(v("offgas_wet_Nm3h", "offgas_wet_Nm3h"), 0), "Nm³/h", statusClass(v("offgas_wet_Nm3h", "offgas_wet_Nm3h"), null, 45000, 2000)),
        kpi("Bath level", live ? fmt(r.bath_level_m, 2) : fmt(ss.geometry.matte_depth_m + ss.geometry.slag_depth_m, 2), "m"),
        kpi("Matte / slag (design)", `${fmt(k.matte_tph, 1)} / ${fmt(k.slag_tph, 1)}`, "t/h"),
        kpi("O₂ coefficient (design)", fmt(k.oxygen_coefficient_Nm3_per_t, 0), "Nm³/t", "", `enrichment ${fmt(k.enrichment_O2_mol_pct, 1)} %`),
      ].join("");
      if (live) {
        const H = store.history;
        tr.setOption(lineOpt({ zoom: false, yAxes: [{ name: "wt% Cu" }, { name: "°C" }], series: [
          { name: "matte Cu", data: H.map((x) => [x.t_h, x.matte_Cu_wt]) },
          { name: "matte Cu (estimate)", data: H.map((x) => [x.t_h, 100 * x.estimate.x.matte_Cu_frac]), lineStyle: { type: "dashed" } },
          { name: "T matte", yAxisIndex: 1, data: H.map((x) => [x.t_h, x.T_matte_C]) },
          { name: "T slag", yAxisIndex: 1, data: H.map((x) => [x.t_h, x.T_slag_C]) },
        ] }), true);
        el.querySelector("#ov-tr-msg").textContent = "";
      } else el.querySelector("#ov-tr-msg").textContent = "Start a simulation session (status bar ▸ Step / Run) to see live trends.";
      const st = store.sessionState;
      const al = st?.alarms?.active || [];
      el.querySelector("#ov-al").innerHTML = al.length ? table(["Priority", "Alarm", "t (h)"], al.map((a) =>
        [`<span class="pill ${a.priority}">${a.priority}</span>`, esc(a.message), fmt(a.raised_t / 3600, 2)])) : '<p class="muted">No active alarms.</p>';
      const rec = st?.recommendation;
      el.querySelector("#ov-mpc").innerHTML = !st ? '<p class="muted">No session.</p>' : !st.mpc_enabled ? '<p class="muted">Advisory MPC disabled.</p>' :
        rec ? `<p><span class="pill ${rec.status === "recommendation" ? "okp" : "badp"}">${esc(rec.status)}</span> ${esc((rec.reason_codes || []).join(", "))}</p>` +
          (rec.first_move ? table(["MV", "Δ move"], Object.entries(rec.first_move).filter(([, d]) => Math.abs(d) > 1e-6).map(([n, d]) => [esc(n), fmt(d, 2)])) : "") +
          `<p class="small muted">solve ${fmt(rec.solve_time_s, 2)} s · advisory only</p>` : '<p class="muted">Waiting for first cycle…</p>';
      const est = st?.estimator;
      el.querySelector("#ov-est").innerHTML = est ? table(["State", "Estimate", "±1σ"], [
        ["matte Cu (wt%)", fmt(100 * est.states.matte_Cu_frac, 2), fmt(100 * est.std.matte_Cu_frac, 2)],
        ["T slag (°C)", fmt(est.states.T_slag_K - 273.15, 1), fmt(est.std.T_slag_K, 1)],
        ["θ heat loss", fmt(est.states.theta_heat, 3), fmt(est.std.theta_heat, 3)],
        ["θ O₂", fmt(est.states.theta_O2, 3), fmt(est.std.theta_O2, 3)]]) +
        (Object.keys(est.flags || {}).length ? `<p class="warn-t small">${esc(JSON.stringify(est.flags))}</p>` : "") : '<p class="muted">—</p>';
    };
    draw();
    offs = [store.on("records", draw), store.on("state", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};

function drawSankey(chart, ss) {
  const si = ss.streams_in, so = ss.streams_out;
  const ins = [["Concentrate (wet)", si.concentrate.mass_tph], ["Flux", si.flux.mass_tph], ["Recycled dust", si.recycle.mass_tph],
    ["Oxygen stream", si.oxygen.mass_tph], ["Process air", si.process_air.mass_tph], ["Distribution air", si.distribution_air.mass_tph],
    ["Settler burners", si.settler_burner.mass_tph], ["Leakage air", si.leakage_air.mass_tph]].filter((x) => x[1] > 0.01);
  const outs = [["Matte", so.matte.mass_tph], ["Slag", so.slag.mass_tph], ["Off-gas to WHB", so.gas.mass_tph], ["Dust", so.dust.mass_tph]];
  const nodes = [...ins.map((x) => ({ name: x[0] })), { name: "Flash smelting furnace", itemStyle: { color: "#c8783a" } }, ...outs.map((x) => ({ name: x[0] }))];
  const links = [...ins.map((x) => ({ source: x[0], target: "Flash smelting furnace", value: +x[1].toFixed(2) })),
    ...outs.map((x) => ({ source: "Flash smelting furnace", target: x[0], value: +x[1].toFixed(2) }))];
  chart.setOption({ tooltip: { trigger: "item", formatter: (p) => p.dataType === "edge" ? `${p.data.source} → ${p.data.target}: ${p.data.value} t/h` : p.name },
    series: [{ type: "sankey", data: nodes, links, left: 10, right: 120, nodeWidth: 14, nodeGap: 10, emphasis: { focus: "adjacency" },
      label: { color: "#dfe8f0", fontSize: 11, formatter: (p) => p.name }, lineStyle: { color: "gradient", opacity: 0.45 } }] });
}
