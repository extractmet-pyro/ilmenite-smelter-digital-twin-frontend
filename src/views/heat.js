import { make, lineOpt, barOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, table, waitSteady } from "./ui.js";

let offs = [];
export default {
  title: "Heat transfer & refractory", icon: "♨",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    const r = store.lastSteadyUser || ss;
    const L = r.heat_losses, S = r.heat_loss_summary;
    el.innerHTML = `<h1>Heat losses — conduction, convection, radiation, water cooling</h1>
      <p class="sub">Each region splits into a refractory path (multi-layer conduction to a shell losing heat by natural/forced
      convection and radiation) and a water-cooled copper-element path. At the slag line a freeze lining forms: the cooled flux
      equals h·(T_slag − T_liquidus), linking superheat to cooling load. In the dynamic model every lining layer is a thermal node.</p>
      <div class="grid g6">${[kpi("Furnace total", fmt(S.furnace_total_W / 1e6, 2), "MW"), kpi("Uptake", fmt(S.uptake_total_W / 1e6, 2), "MW"),
        kpi("Water-cooled", fmt(S.cooled_total_W / 1e6, 2), "MW"), kpi("Through shell", fmt(S.refractory_total_W / 1e6, 2), "MW"),
        kpi("Slag-line accretion", fmt(1000 * (L.slag_line.accretion_m || 0), 0), "mm"), kpi("Slag-line water ΔT", fmt(L.slag_line.water_dT_K, 2), "K")].join("")}</div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><div id="h1" class="chart tall"></div></div>
        <div class="card"><div id="h2" class="chart tall"></div></div>
        <div class="card span2"><h2>Region detail</h2><div class="tscroll">${table(["Region", "Inner", "Area m²", "T inner °C", "Hot face °C", "Shell °C",
          "q refr. kW/m²", "q cooled kW/m²", "Q MW", "Water kg/s", "Water ΔT K"], Object.entries(L).map(([n, v]) => [esc(n), v.inner, fmt(v.area_m2, 0),
          fmt(v.T_inner_K - 273.15, 0), v.hot_face_T_K ? fmt(v.hot_face_T_K - 273.15, 0) : "—", fmt(v.shell_T_K - 273.15, 0), fmt(v.flux_refractory_W_m2 / 1000, 2),
          fmt(v.flux_cooled_W_m2 / 1000, 2), fmt(v.q_total_W / 1e6, 3), fmt(v.water_flow_kg_s, 0), v.water_dT_K != null ? fmt(v.water_dT_K, 2) : "—"]))}</div></div>
        <div class="card span2"><div id="h3" class="chart tall"></div><p class="small muted" id="h3m"></p></div>
      </div>`;
    make(el.querySelector("#h1"), barOpt({ title: "Heat loss by region (MW)", cats: Object.keys(L), stack: "a", series: [
      { name: "shell", data: Object.values(L).map((v) => +(v.q_refractory_W / 1e6).toFixed(3)) },
      { name: "cooled", data: Object.values(L).map((v) => +(v.q_cooled_W / 1e6).toFixed(3)) }] })).setOption({ legend: { top: 18 } });
    // temperature profiles through linings
    const series = Object.entries(L).filter(([, v]) => v.interface_T_K && v.interface_T_K.length).map(([n, v]) => {
      let x = 0; const pts = [[0, v.interface_T_K[0] - 273.15]];
      v.layers.forEach((l, i) => { if (i === 0) pts.push([0.0001, v.interface_T_K[1] - 273.15]); x += l.thickness_m * 1000; pts.push([x, v.interface_T_K[i + 2] - 273.15]); });
      return { name: n, data: pts, showSymbol: true };
    });
    make(el.querySelector("#h2"), lineOpt({ title: "Temperature through the lining (hot face → shell)", xName: "depth (mm)", series }));
    const c3 = make(el.querySelector("#h3"), {});
    const draw = () => {
      const H = store.history;
      if (!H.length) { el.querySelector("#h3m").textContent = "Start a simulation session to see transient refractory node temperatures."; return; }
      const ser = [];
      Object.keys(H[0].refractory_nodes_K).forEach((reg) => {
        const n = H[0].refractory_nodes_K[reg].length;
        for (let j = 0; j < n; j += Math.max(1, n - 1)) ser.push({ name: `${reg} node ${j + 1}`, data: H.map((r) => [r.t_h, r.refractory_nodes_K[reg][j] - 273.15]) });
      });
      c3.setOption(lineOpt({ title: "Transient refractory node temperatures (°C) — hot-face and outer nodes", series: ser, zoom: true }), true);
      el.querySelector("#h3m").textContent = "Lumped nodes (one per lining layer) integrated with the settler ODEs; contact areas fixed at design levels.";
    };
    draw();
    offs = [store.on("records", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};
