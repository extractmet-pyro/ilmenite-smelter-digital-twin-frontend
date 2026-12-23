import { make, lineOpt, barOpt } from "../lib/charts.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, table, waitSteady } from "./ui.js";

export default {
  title: "Reaction shaft", icon: "⇣",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    const render = (r) => {
      const sh = r.shaft;
      const p = sh.profile;
      const bins = sh.bins_um;
      el.innerHTML = `<h1>Reaction shaft — particle kinetics, heat and mass transfer</h1>
        <p class="sub">Population-balance particle model on a sub-second time base: convective + radiative heating, labile-sulfur
        release and gas-phase S₂ combustion, heterogeneous oxidation with external O₂ diffusion (Sh = 2) in series with an
        Arrhenius surface rate, burner-jet dispersion and over-oxidation of fines (FeO → Fe₃O₄, Cu₂S → Cu₂O). Kinetic constants are
        fitted demo values (closure, not CFD).</p>
        <div class="grid g6">${[kpi("Shaft O₂ utilisation", fmt(100 * sh.eta_O2_shaft, 2), "%"), kpi("Mean stage-1 conversion", fmt(100 * sh.mean_X_stage1, 1), "%"),
          kpi("Over-oxidised share of O₂", fmt(100 * sh.overox_share_of_hetero_O2, 1), "%"), kpi("Under-oxidised mass", fmt(100 * sh.underoxidised_mass_frac, 1), "%"),
          kpi("Gas exit T", fmt(sh.T_gas_exit_K - 273.15, 0), "°C"), kpi("Dust elutriated", fmt(100 * sh.dust_frac, 2), "% of feed")].join("")}</div>
        <div class="grid g2" style="margin-top:12px">
          <div class="card"><div id="s1" class="chart tall"></div></div><div class="card"><div id="s2" class="chart tall"></div></div>
          <div class="card"><div id="s3" class="chart tall"></div></div><div class="card"><div id="s4" class="chart tall"></div></div>
          <div class="card"><div id="s5" class="chart"></div></div>
          <div class="card"><h2>Size bins</h2><div class="tscroll">${table(["d (µm)", "mass %", "residence (s)", "peak T (°C)", "X stage 1", "dust prob."],
            bins.map((d, i) => [fmt(d, 1), fmt(100 * sh.mass_frac[i], 2), fmt(sh.residence_s[i], 2), fmt(sh.peak_T_p_K[i] - 273.15, 0), fmt(sh.X_stage1_exit[i], 3), fmt(sh.dust_elutriation_prob[i], 3)]))}</div>
            <p class="small muted">Rosin–Rammler n = ${fmt(sh.rosin_rammler.n, 2)}, d63 = ${fmt(sh.rosin_rammler.d63_um, 1)} µm (input D50 ${fmt(sh.rosin_rammler.d50_input_um, 0)} µm, fitted ${fmt(sh.rosin_rammler.d50_fit_um, 1)} µm).
            k₀ = ${fmt(sh.params.k0_m_s, 0)} m/s, Eₐ = ${fmt(sh.params.Ea_J_mol / 1000, 0)} kJ/mol (fitted demo). ${esc(sh.status)}.</p></div>
        </div>`;
      const sel = [0, 2, 4, 6, 8, bins.length - 1].filter((i) => i < bins.length);
      make(el.querySelector("#s1"), lineOpt({ title: "Particle temperature along the shaft (°C)", xName: "z (m)", series: sel.map((i) => ({ name: `${fmt(bins[i], 0)} µm`, data: p.z_m.map((z, k) => [z, p.T_p_K[k][i] - 273.15]) }))
        .concat([{ name: "gas", data: p.z_m.map((z, k) => [z, p.T_gas_K[k] - 273.15]), lineStyle: { width: 3, type: "dashed" } }]) }));
      make(el.querySelector("#s2"), lineOpt({ title: "Stage-1 conversion (FeS → FeO) by size", xName: "z (m)", series: sel.map((i) => ({ name: `${fmt(bins[i], 0)} µm`, data: p.z_m.map((z, k) => [z, p.X_stage1[k][i]]) })) }));
      make(el.querySelector("#s3"), lineOpt({ title: "Gas O₂ mole fraction and velocity", xName: "z (m)", yAxes: [{ name: "x O₂" }, { name: "m/s" }], series: [
        { name: "O₂ (total)", data: p.z_m.map((z, k) => [z, p.pO2_atm[k]]) }, { name: "gas velocity", yAxisIndex: 1, data: p.z_m.map((z, k) => [z, p.u_gas_m_s[k]]) }] }));
      make(el.querySelector("#s4"), barOpt({ title: "Exit state by particle size", cats: bins.map((d) => fmt(d, 0) + " µm"), series: [
        { name: "mass fraction %", data: sh.mass_frac.map((w) => +(100 * w).toFixed(2)) }, { name: "X stage 1 ×100", data: sh.X_stage1_exit.map((x) => +(100 * x).toFixed(1)) },
        { name: "dust probability ×100", data: sh.dust_elutriation_prob.map((x) => +(100 * x).toFixed(1)) }] })).setOption({ legend: { top: 18 } });
      make(el.querySelector("#s5"), barOpt({ title: "Oxygen use in the shaft (kmol/s)", cats: ["supplied", "S₂ combustion", "FeS → FeO", "over-oxidation", "unreacted"],
        series: [{ name: "O₂", data: [sh.O2_in_kmolps, sh.O2_S2_kmolps, sh.O2_hetero_kmolps, sh.O2_stage2_kmolps, sh.O2_exit_kmolps].map((v) => +v.toFixed(4)) }] }));
    };
    render(store.lastSteadyUser || store.lastGeomResult || ss);
  },
};
