import { make, lineOpt, barOpt } from "../lib/charts.js";
import { esc, fmt, lab } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, table, streamTable, waitSteady } from "./ui.js";

const FIELDS = [["dry_concentrate_tph", "Dry concentrate (t/h)"], ["flux_tph", "Silica flux (t/h)"], ["recycle_dry_tph", "Dust recycle (t/h)"],
  ["oxygen_stream_Nm3h", "Oxygen stream (Nm³/h)"], ["oxygen_purity_mol_frac", "O₂ purity (mol frac)"], ["air_stream_Nm3h", "Process air (Nm³/h)"],
  ["distribution_air_Nm3h", "Distribution air (Nm³/h)"], ["leakage_air_Nm3h", "Leakage air, uptake (Nm³/h)"],
  ["settler_burner_fuel_kgph", "Settler fuel CH₄ (kg/h)"], ["shaft_fuel_kgph", "Burner fuel CH₄ (kg/h)"], ["feed_temp_C", "Feed temperature (°C)"],
  ["gas_preheat_C", "Process-gas temperature (°C)"]];

export default {
  title: "Steady state & inverse", icon: "⚖",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    const inp = ss.input;
    el.innerHTML = `<h1>Steady-state heat & mass balance · inverse setpoint calculation</h1>
      <p class="sub">First-principles zone model (shaft → settler → uptake). Element, mass and energy residuals are recomputed
      independently from the final streams and must pass the acceptance criteria (element/mass ≤ 0.1 %, energy ≤ 0.5 % of gross).
      The inverse solver finds O₂/air/flux/fuel setpoints for target matte grade, temperature and slag Fe/SiO₂.</p>
      <div class="card"><h2>Inputs</h2><div class="form" id="st-f">${FIELDS.map(([k, l]) => `<label>${l}<input data-k="${k}" type="number" step="any" value="${inp[k]}"></label>`).join("")}
        <label>Preset<select data-k="preset">${["FSF-S", "FSF-M", "FSF-L"].map((p) => `<option ${p === inp.preset ? "selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>Blend<select id="st-blend"><option value="A">100 % CONC-A</option><option value="AB">60 % A / 40 % B</option><option value="BC">70 % B / 30 % C</option><option value="AC">50 % A / 50 % C</option></select></label>
        <label>Recycle mode<select data-k="recycle_mode"><option>fixed</option><option>closed_loop</option></select></label>
        <label>Pathway<select id="st-path"><option>detailed</option><option>net</option></select></label>
        <label>Heat-loss multiplier<input id="st-hl" type="number" step="0.05" value="1.0"></label></div>
        <div class="row" style="margin-top:8px"><button class="btn primary" id="st-go">Solve steady state</button><span id="st-msg" class="small muted"></span></div></div>
      <div id="st-out"></div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><h2>Inverse: setpoints for targets</h2><div class="form">
          <label>Matte grade (wt% Cu)<input id="iv-g" type="number" value="62" step="0.5"></label>
          <label>Matte temperature (°C)<input id="iv-t" type="number" value="1255" step="5"></label>
          <label>Slag Fe/SiO₂ (elemental)<input id="iv-f" type="number" value="1.40" step="0.01"></label>
          <label>Enrichment preference (%)<input id="iv-e" type="number" value="53.5" step="0.5"></label></div>
          <div class="row" style="margin-top:8px"><button class="btn" id="iv-go">Solve inverse (multi-start)</button><span id="iv-msg" class="small muted"></span></div>
          <div id="iv-out"></div></div>
        <div class="card"><h2>Sensitivity sweep</h2><div class="form"><label>Variable<select id="sw-v">
          <option value="oxygen_stream_Nm3h">oxygen stream</option><option value="air_stream_Nm3h">process air</option><option value="flux_tph">flux</option>
          <option value="dry_concentrate_tph">feed rate</option><option value="settler_burner_fuel_kgph">settler fuel</option><option value="recycle_dry_tph">recycle</option></select></label>
          <label>from<input id="sw-a" type="number" value="13000"></label><label>to<input id="sw-b" type="number" value="15500"></label></div>
          <div class="row" style="margin-top:8px"><button class="btn" id="sw-go">Run sweep (9 converged solves)</button></div><div id="sw-c" class="chart tall"></div></div>
      </div>`;
    const blends = { A: [["CONC-A", 1]], AB: [["CONC-A", 0.6], ["CONC-B", 0.4]], BC: [["CONC-B", 0.7], ["CONC-C", 0.3]], AC: [["CONC-A", 0.5], ["CONC-C", 0.5]] };
    const body = () => {
      const b = {};
      el.querySelectorAll("#st-f [data-k]").forEach((i) => { b[i.dataset.k] = i.tagName === "SELECT" ? i.value : parseFloat(i.value); });
      b.blend_lots = blends[el.querySelector("#st-blend").value].map(([lot_id, fraction]) => ({ lot_id, fraction }));
      b.params = { pathway: el.querySelector("#st-path").value, heat_loss_multiplier: parseFloat(el.querySelector("#st-hl").value) };
      return b;
    };
    const render = (r) => { el.querySelector("#st-out").innerHTML = results(r); drawCharts(el, r); };
    render(store.lastSteadyUser || ss);
    el.querySelector("#st-go").onclick = async () => {
      const m = el.querySelector("#st-msg"); m.textContent = "Solving…";
      try { const r = await ctx.api("/api/v1/steady-state/solve", { method: "POST", body: body() }); store.lastSteadyUser = r; render(r); m.textContent = `converged in ${r.solver_iterations} outer iterations, ${fmt(r.timing_s, 2)} s`; }
      catch (e) { m.innerHTML = `<span class="alarm-t">${esc(ctx.errMsg(e))}</span>`; }
    };
    el.querySelector("#iv-go").onclick = async () => {
      const m = el.querySelector("#iv-msg"); m.textContent = "Solving (≈5–15 s)…";
      try {
        const r = await ctx.api("/api/v1/steady-state/inverse", { method: "POST", body: { base: body(), targets: { matte_grade_Cu_wt: +el.querySelector("#iv-g").value,
          T_matte_C: +el.querySelector("#iv-t").value, slag_Fe_SiO2_elemental: +el.querySelector("#iv-f").value }, enrichment_pref_pct: +el.querySelector("#iv-e").value } });
        m.innerHTML = `<span class="${r.status === "feasible" ? "ok-t" : "alarm-t"}">${esc(r.status)}</span> · ${r.evaluations.n} model evaluations · ${fmt(r.timing_s, 1)} s`;
        el.querySelector("#iv-out").innerHTML = table(["Setpoint", "Value"], Object.entries(r.setpoints).map(([k, v]) => [esc(k), fmt(v, 1)])) +
          table(["Target", "Requested", "Achieved", "Misfit"], Object.keys(r.targets).map((k) => [esc(k), fmt(r.targets[k], 3), fmt(r.achieved[k], 3), fmt(r.misfit[k], 3)])) +
          `<p class="small muted">DOF = ${r.degrees_of_freedom}; ${esc(r.identifiability.note)}; Jacobian rank ${r.identifiability.rank}/${r.identifiability.n_targets};
          active bounds: ${esc(r.active_bounds.join(", ") || "none")}</p>` +
          table(["Multi-start", "cost", "solution"], r.multistart.map((s, i) => [i + 1, fmt(s.cost, 4), (s.solution || []).map((x) => fmt(x, 0)).join(" / ")]));
        store.lastSteadyUser = r.forward; render(r.forward);
      } catch (e) { m.innerHTML = `<span class="alarm-t">${esc(ctx.errMsg(e))}</span>`; }
    };
    const swc = make(el.querySelector("#sw-c"), {});
    el.querySelector("#sw-go").onclick = async () => {
      const v = el.querySelector("#sw-v").value, a = +el.querySelector("#sw-a").value, b2 = +el.querySelector("#sw-b").value;
      const values = Array.from({ length: 9 }, (_, i) => a + (b2 - a) * i / 8);
      try {
        const r = await ctx.api("/api/v1/steady-state/sensitivity", { method: "POST", body: { base: body(), variable: v, values,
          outputs: ["matte_grade_Cu_wt", "T_matte_C", "slag_Cu_total_wt", "slag_Fe3O4_wt", "SO2_dry_vol_pct"] } });
        const rows = r.rows.filter((x) => x.matte_grade_Cu_wt != null);
        swc.setOption(lineOpt({ xName: v, yAxes: [{ name: "wt% / vol%" }, { name: "°C" }], series: [
          { name: "matte grade", data: rows.map((x) => [x.x, x.matte_grade_Cu_wt]), showSymbol: true },
          { name: "slag Cu ×10", data: rows.map((x) => [x.x, 10 * x.slag_Cu_total_wt]), showSymbol: true },
          { name: "slag Fe₃O₄", data: rows.map((x) => [x.x, x.slag_Fe3O4_wt]), showSymbol: true },
          { name: "SO₂ dry", data: rows.map((x) => [x.x, x.SO2_dry_vol_pct]), showSymbol: true },
          { name: "T matte", yAxisIndex: 1, data: rows.map((x) => [x.x, x.T_matte_C]), showSymbol: true }] }), true);
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
  },
};

function results(r) {
  const k = r.kpis, b = r.balances;
  const el = Object.entries(b.elements).filter(([, v]) => v.in_kgps > 1e-6);
  return `<div class="grid g6" style="margin-top:12px">
    ${kpi("Matte", fmt(k.matte_tph, 2), "t/h", "", `grade ${fmt(k.matte_grade_Cu_wt, 2)} wt% Cu`)}
    ${kpi("Slag", fmt(k.slag_tph, 2), "t/h", "", `Cu ${fmt(k.slag_Cu_total_wt, 2)} % (diss. ${fmt(k.slag_Cu_dissolved_wt, 2)} + entr. ${fmt(k.slag_Cu_entrained_wt, 2)})`)}
    ${kpi("T matte / slag", `${fmt(k.T_matte_C, 0)} / ${fmt(k.T_slag_C, 0)}`, "°C", "", `superheat slag ${fmt(k.slag_superheat_K, 0)} K, matte ${fmt(k.matte_superheat_K, 0)} K`)}
    ${kpi("Off-gas", fmt(k.offgas_wet_Nm3h, 0), "Nm³/h wet", "", `SO₂ ${fmt(k.SO2_dry_vol_pct, 1)} % dry · O₂ ${fmt(k.O2_dry_vol_pct, 2)} %`)}
    ${kpi("Cu recovery (direct)", fmt(k.Cu_recovery_direct_pct, 2), "%", "", "Cu matte / external Cu")}
    ${kpi("Balance status", b.status === "accepted" ? "ACCEPTED" : "NOT ACCEPTED", "", b.status === "accepted" ? "" : "alarm", `energy residual ${fmt(k.heat_balance_residual_pct_of_gross, 5)} %`)}
    ${kpi("Fe/SiO₂ · SiO₂", `${fmt(k.slag_Fe_SiO2_elemental, 3)}`, "", "", `FeO-eq/SiO₂ ${fmt(k.slag_FeOeq_SiO2, 3)} · SiO₂ ${fmt(k.slag_SiO2_wt, 1)} %`)}
    ${kpi("Slag Fe₃O₄", fmt(k.slag_Fe3O4_wt, 2), "wt%", "", `saturation ${fmt(k.slag_Fe3O4_saturation_wt, 1)} % · Fe³⁺/Fe²⁺ ${fmt(k.slag_Fe3_Fe2_ratio, 3)}`)}
    ${kpi("O₂ coefficient", fmt(k.oxygen_coefficient_Nm3_per_t, 1), "Nm³/t", "", `utilisation ${fmt(k.oxygen_utilization_pct, 2)} % · enrich. ${fmt(k.enrichment_O2_mol_pct, 1)} %`)}
    ${kpi("Heat loss furnace", fmt(k.heat_loss_furnace_MW, 2), "MW", "", `uptake ${fmt(k.heat_loss_uptake_MW, 2)} MW · ${fmt(k.specific_heat_loss_GJ_per_t, 3)} GJ/t`)}
    ${kpi("WHB recoverable", fmt(k.whb_recoverable_MW, 1), "MW", "", `uptake exit ${fmt(k.T_uptake_exit_C, 0)} °C`)}
    ${kpi("Dust", fmt(k.dust_tph, 2), "t/h", "", `${fmt(k.dust_pct_of_feed, 1)} % of solids fed`)}
  </div>
  ${r.warnings.length ? `<div class="note">${r.warnings.map(esc).join("<br>")}</div>` : ""}
  <div class="grid g2" style="margin-top:12px">
    <div class="card"><h2>Input streams — composition (wt%) and weights</h2><div class="tscroll">${streamTable(r.streams_in)}</div></div>
    <div class="card"><h2>Output streams — composition (wt%) and weights</h2><div class="tscroll">${streamTable(r.streams_out)}</div></div>
    <div class="card"><h2>Elemental distribution of outputs (wt%)</h2><div class="tscroll">${streamTable(r.streams_out, "element_wt_pct", 0.01)}</div></div>
    <div class="card"><h2>Element balance (independent recomputation)</h2><div class="tscroll">${table(["Element", "In (t/h)", "Out (t/h)", "Residual (kg/h)", "Residual %"],
      el.map(([e, v]) => [e, fmt(v.in_kgps * 3.6, 4), fmt(v.out_kgps * 3.6, 4), fmt(v.residual_kgps * 3600, 6), fmt(v.residual_pct, 8)]))}</div>
      <p class="small muted">mass residual ${fmt(b.mass.residual_pct, 10)} % · stoichiometric consistency |out − in − N·ξ| = ${fmt(b.stoichiometric_consistency_max_abs_kmolps, 12)} kmol/s</p></div>
    <div class="card"><h2>Energy balance (formation-enthalpy basis, MW)</h2>${table(["Boundary", "ΣH in", "ΣH out", "Q loss", "Residual", "% of gross"],
      Object.entries(b.energy).map(([n, e]) => [n, fmt(e.H_in_W / 1e6, 2), fmt(e.H_out_W / 1e6, 2), fmt(e.Q_loss_W / 1e6, 3), fmt(e.residual_W / 1e6, 5), fmt(e.residual_pct_of_scale, 6)]))}
      <div id="st-heat" class="chart"></div></div>
    <div class="card"><h2>Gas analysis at uptake exit</h2>${table(["Species", "vol% wet", "vol% dry"], Object.keys(r.streams_out.gas.gas.vol_pct_wet).map((s) =>
      [lab(s), fmt(r.streams_out.gas.gas.vol_pct_wet[s], 3), fmt(r.streams_out.gas.gas.vol_pct_dry[s], 3)]))}
      <p class="small muted">${esc(r.provenance.gas_basis)}</p><div id="st-s" class="chart short"></div></div>
  </div>`;
}

function drawCharts(el, r) {
  const L = r.heat_losses;
  const c = make(el.querySelector("#st-heat"), barOpt({ title: "Heat loss by region (MW)", cats: Object.keys(L), stack: "q",
    series: [{ name: "refractory/shell", data: Object.values(L).map((v) => +(v.q_refractory_W / 1e6).toFixed(3)) },
      { name: "water-cooled", data: Object.values(L).map((v) => +(v.q_cooled_W / 1e6).toFixed(3)) }] }));
  c.setOption({ legend: { top: 18 } });
  const S = r.kpis.S_distribution_pct;
  make(el.querySelector("#st-s"), { tooltip: { trigger: "item" }, series: [{ type: "pie", radius: ["40%", "70%"], data: Object.entries(S).map(([n, v]) => ({ name: `S → ${n}`, value: +v.toFixed(2) })),
    label: { color: "#dfe8f0", formatter: "{b}: {c} %" } }] });
}
