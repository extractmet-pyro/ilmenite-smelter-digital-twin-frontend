import { make, lineOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, table, waitSteady } from "./ui.js";

let offs = [];
export default {
  title: "Settler & tapping", icon: "▭",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    const s = ss.thermochemistry.settling;
    const k = ss.kpis;
    el.innerHTML = `<h1>Settler — phase separation, entrainment and tapping</h1>
      <p class="sub">Matte droplets settle through the slag layer (Stokes with Schiller–Naumann correction); droplets smaller than the
      critical diameter for the effective slag residence time report to slag as mechanically entrained matte. Magnetite and Cu₂O
      relax toward their equilibrium closures at the slag–matte interface. Tap-hole outflow follows Bernoulli and cannot drain below the hole.</p>
      <div class="grid g6">${[kpi("Critical droplet", fmt(s.d_crit_um, 0), "µm"), kpi("Unsettled fraction", fmt(100 * s.frac_unsettled, 2), "%"),
        kpi("Slag residence", fmt(k.slag_residence_h, 2), "h"), kpi("Matte residence", fmt(k.matte_residence_h, 1), "h"),
        kpi("Slag viscosity", fmt(k.slag_viscosity_Pa_s, 3), "Pa s"), kpi("Δρ matte–slag", fmt(k.matte_density_kg_m3 - k.slag_density_kg_m3, 0), "kg/m³")].join("")}</div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><div id="t1" class="chart tall"></div><p class="small muted">Required velocity ${fmt(s.v_required_m_s * 1000, 4)} mm/s for h_slag/τ_eff;
          Re(d50) = ${fmt(s.Re_d50, 4)} → Stokes ${s.stokes_valid_at_d50 ? "valid" : "corrected"}.</p></div>
        <div class="card"><div id="t2" class="chart tall"></div></div>
        <div class="card"><div id="t3" class="chart tall"></div></div>
        <div class="card"><h2>Tap events</h2><div id="t4" class="tscroll"></div><h3>Tap policy (level band)</h3><div id="t5"></div></div>
      </div>`;
    const sizes = s.curve.d_um;
    make(el.querySelector("#t1"), lineOpt({ title: "Droplet settling velocity vs diameter", xName: "d (µm)", xType: "log",
      yAxes: [{ name: "m/s", type: "log" }], series: [{ name: "v settle", data: sizes.map((d, i) => [d, s.curve.v_m_s[i]]) },
        { name: "required", data: [[sizes[0], s.v_required_m_s], [sizes[sizes.length - 1], s.v_required_m_s]], lineStyle: { type: "dashed" } }] }));
    const c2 = make(el.querySelector("#t2"), {});
    const c3 = make(el.querySelector("#t3"), {});
    const draw = () => {
      const H = store.history;
      if (!H.length) {
        el.querySelector("#t4").innerHTML = '<p class="muted">Start a simulation session to see levels and tap events.</p>';
        return;
      }
      c2.setOption(lineOpt({ title: "Levels and tap-hole elevations (m)", series: [{ name: "matte", data: H.map((r) => [r.t_h, r.h_matte_m]), areaStyle: { opacity: 0.2 } },
        { name: "bath top", data: H.map((r) => [r.t_h, r.bath_level_m]), areaStyle: { opacity: 0.08 } },
        { name: "slag tap-hole", data: H.map((r) => [r.t_h, ss.geometry.slag_taphole_m]), lineStyle: { type: "dashed" } },
        { name: "matte tap-hole", data: H.map((r) => [r.t_h, ss.geometry.matte_taphole_m]), lineStyle: { type: "dotted" } }] }), true);
      c3.setOption(lineOpt({ title: "Entrainment & interface reactions", yAxes: [{ name: "%" }, { name: "kmol/s" }], series: [
        { name: "entrainment %", data: H.map((r) => [r.t_h, 100 * r.entrainment_frac]) }, { name: "slag Cu entrained %", data: H.map((r) => [r.t_h, r.slag_Cu_entrained_wt]) },
        { name: "magnetite reduction rate", yAxisIndex: 1, data: H.map((r) => [r.t_h, r.r_magnetite_kmolps]) }] }), true);
      const ev = H.flatMap((r) => r.events || []).filter((e) => /tap|ALARM/.test(e.event)).slice(-40).reverse();
      el.querySelector("#t4").innerHTML = ev.length ? table(["t (h)", "Event", "Detail"], ev.map((e) => [fmt(e.t_s / 3600, 2), esc(e.event),
        esc(e.tapped_t != null ? `${fmt(e.tapped_t, 1)} t tapped${e.weighed_t ? `, ladle ${fmt(e.weighed_t, 1)} t` : ""}` : e.h_matte_m != null ? `h_matte ${fmt(e.h_matte_m, 3)} m` : e.bath_top_m != null ? `bath ${fmt(e.bath_top_m, 3)} m` : "")])) : '<p class="muted">No tap events yet.</p>';
      const tp = store.sessionState?.tap_policy;
      el.querySelector("#t5").innerHTML = tp ? table(["Limit", "m"], Object.entries(tp).map(([a, b]) => [esc(a), fmt(b, 3)])) : "";
    };
    draw();
    offs = [store.on("records", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};
