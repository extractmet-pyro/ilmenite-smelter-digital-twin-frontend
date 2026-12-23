import { make, barOpt, lineOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { table } from "./ui.js";

export default {
  title: "Scenarios & optimisation", icon: "⚑",
  async mount(el, ctx) {
    const lib = await ctx.api("/api/v1/scenarios/library");
    el.innerHTML = `<h1>Scenario library, sensitivity and trade-offs</h1>
      <p class="sub">Dynamic scenarios start a new simulation session with scheduled disturbances or faults. Steady studies run
      converged first-principles solves: a tornado for ±5 % input changes and an oxygen-supply trade-off (grade vs Cu losses).</p>
      <div class="card"><h2>Dynamic scenarios</h2>${table(["Scenario", "Description", "Events", ""], Object.entries(lib).map(([k, v]) => [esc(k), esc(v.title), v.events.length,
        `<button class="btn small" data-scn="${esc(k)}">Start session</button>`]))}<p class="small muted">Starting a scenario replaces the current session in this browser.</p></div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><div class="row"><button class="btn" id="tor-go">Run tornado (12 solves)</button><select id="tor-o"><option>matte_grade_Cu_wt</option><option>T_matte_C</option><option>slag_Cu_total_wt</option><option>slag_Fe3O4_wt</option></select></div><div id="tor" class="chart tall"></div></div>
        <div class="card"><div class="row"><button class="btn" id="par-go">Run O₂ trade-off (7 solves)</button></div><div id="par" class="chart tall"></div><div id="par-t" class="tscroll small"></div></div>
      </div>`;
    el.querySelectorAll("[data-scn]").forEach((b) => (b.onclick = async () => {
      try { await ctx.ensureSession({ scenario: b.dataset.scn, force: true }); await ctx.step(2); ctx.toast(`Scenario ${b.dataset.scn} started`); ctx.navigate("dynamic"); }
      catch (e) { if (e.message !== "login required") ctx.toast(ctx.errMsg(e), true); }
    }));
    const tor = make(el.querySelector("#tor"), {});
    let torData = null;
    const drawTor = () => {
      if (!torData) return;
      const o = el.querySelector("#tor-o").value;
      tor.setOption(barOpt({ title: `Δ ${o} for ±5 % (fuel/recycle ±50 %)`, horizontal: true, cats: torData.rows.map((r) => r.variable),
        series: [{ name: "low", data: torData.rows.map((r) => +(r.low[o] ?? 0).toFixed(4)) }, { name: "high", data: torData.rows.map((r) => +(r.high[o] ?? 0).toFixed(4)) }] }), true);
    };
    el.querySelector("#tor-o").onchange = drawTor;
    el.querySelector("#tor-go").onclick = async () => {
      try { torData = await ctx.api("/api/v1/scenarios/tornado", { method: "POST", body: {} }); drawTor(); } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const par = make(el.querySelector("#par"), {});
    el.querySelector("#par-go").onclick = async () => {
      try {
        const r = await ctx.api("/api/v1/scenarios/pareto", { method: "POST", body: {} });
        const p = r.points.filter((x) => !x.infeasible);
        par.setOption(lineOpt({ title: "Oxygen supply trade-off", xName: "matte grade (wt% Cu)", yAxes: [{ name: "slag Cu (wt%)" }, { name: "T matte (°C)" }], series: [
          { name: "slag Cu", data: p.map((x) => [x.grade, x.slag_Cu]), showSymbol: true }, { name: "T matte", yAxisIndex: 1, data: p.map((x) => [x.grade, x.T_matte]), showSymbol: true }] }), true);
        el.querySelector("#par-t").innerHTML = table(["O₂ factor", "O₂ Nm³/h", "grade", "slag Cu", "Cu recovery", "T matte", "SO₂"], r.points.map((x) => x.infeasible ? [fmt(x.o2_factor, 2), "", esc(x.infeasible), "", "", "", ""] :
          [fmt(x.o2_factor, 2), fmt(x.oxygen_Nm3h, 0), fmt(x.grade, 2), fmt(x.slag_Cu, 3), fmt(x.cu_recovery, 2), fmt(x.T_matte, 0), fmt(x.SO2, 1)]));
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
  },
};
