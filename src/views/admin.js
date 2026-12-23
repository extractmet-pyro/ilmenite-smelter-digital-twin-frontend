import { esc, fmt } from "../lib/format.js";
import { apiBase } from "../lib/api.js";
import { table } from "./ui.js";

export default {
  title: "System & help", icon: "⚙",
  async mount(el, ctx) {
    const [h, tags] = await Promise.all([ctx.api("/api/v1/health"), ctx.api("/api/v1/data/tags")]);
    const meta = ctx.store.meta || (ctx.store.meta = await ctx.api("/api/v1/meta"));
    let audit = null;
    if (ctx.can("engineer")) { try { audit = await ctx.api("/api/v1/audit?limit=100"); } catch (_) {} }
    let runs = []; try { runs = await ctx.api("/api/v1/runs?limit=20"); } catch (_) {}
    el.innerHTML = `<h1>System, data dictionary and help</h1>
      <div class="grid g3">
        <div class="card"><h2>Service</h2>${table(["Item", "Value"], [["API base", esc(apiBase())], ["Status", esc(h.status)], ["Model version", esc(h.model_version)], ["Uptime", fmt(h.uptime_s / 3600, 2) + " h"],
          ["Sessions", h.sessions], ["User / role", `${esc(ctx.auth.user)} / ${esc(ctx.auth.role)}`], ["Data", "SYNTHETIC DEMO"], ["Plant write path", "none (advisory only)"]])}
          <p class="small"><a href="${esc(apiBase())}/docs" target="_blank" rel="noopener">OpenAPI documentation ↗</a> · <a href="${esc(apiBase())}/api/v1/data/tags.csv" target="_blank" rel="noopener">tag dictionary CSV ↗</a></p></div>
        <div class="card"><h2>Units</h2>${table(["Quantity", "Internal"], Object.entries(meta.units).filter(([, v]) => typeof v === "string").map(([a, b]) => [esc(a), esc(b)]))}
          <p class="small muted">Normal: ${fmt(meta.units.normal_reference.T_K, 2)} K, ${fmt(meta.units.normal_reference.P_Pa, 0)} Pa, ${meta.units.normal_reference.Vm_Nm3_per_kmol} Nm³/kmol (ideal dry gas).
          Display: t/h, °C, kPa(g), Nm³/h, MW, wt% / vol%.</p></div>
        <div class="card"><h2>Roles</h2>${table(["Role", "Can"], [["viewer", "view all screens, run steady studies"], ["operator", "start/step simulations, change simulated inputs, ack/shelve alarms, accept/reject recommendations"],
          ["engineer", "materials, MPC configuration, calibration, ML training and approval, fault injection, imports, audit"], ["admin", "all"]])}</div>
        <div class="card span3"><h2>Key equations</h2>
          <span class="eq">Species balance per zone:  n_out = n_in + N·ξ ,  element check  A·(n_out − n_in) = 0  (A·N = 0 verified for every reaction)</span>
          <span class="eq">Energy (furnace boundary, formation-enthalpy basis):  Σ ṅ_i h_i(T_in) − Σ ṅ_j h_j(T_out) − Q_loss = 0 ,  h_i(T) = ΔH°f,i + ∫Cp dT + Σ ΔH_transitions</span>
          <span class="eq">Particle oxidation:  r = A_p C_O2 / (1/k_m + 1/k_s) ,  k_m = Sh·D_O2/d (Sh = 2) ,  k_s = k₀ exp(−Eₐ/RT_p)</span>
          <span class="eq">Labile-S release (Chaubal &amp; Sohn 1986):  dX/dt = (A/d²) exp(−208 kJ·mol⁻¹/RT_p)(1 − X) ;  k₀ fitted to ignition ≈ 960 K (Semenov criterion)</span>
          <span class="eq">Oxidic Cu loss:  a_Cu2O = a_Cu2S a_FeO / (K₉ a_FeS) ,  x_CuO0.5 = √a_Cu2O / γ_CuO0.5 ;  magnetite:  a_Fe3O4,eq = (a_FeO¹⁰ p_SO2 / (K₁₀ a_FeS))^(1/3)</span>
          <span class="eq">Settler CSTR:  n_Fe3O4,out = (n_in + k_mag τ n_eq)/(1 + k_mag τ) ;  droplet recovered if v(d)·τ_eff ≥ h_slag (Stokes + Schiller–Naumann)</span>
          <span class="eq">Lining:  q = (T_in − T_s)/(1/h_in + Σ t_i/k_i) = h_out (T_s − T_amb) + εσ(T_s⁴ − T_amb⁴) ;  freeze lining: q = h_in (T_slag − T_liq)</span>
          <span class="eq">EKF delayed update:  S = H P_k Hᵀ + R ,  Δx_now = Φ P_k Hᵀ S⁻¹ ν ,  P_now ← P_now − (Φ P_k Hᵀ) S⁻¹ (Φ P_k Hᵀ)ᵀ</span>
          <span class="eq">MPC:  min Σ‖(y_k − r)/s‖²_Q + ‖Δu/s‖²_R + ρ₂‖ε‖² + ρ₁ 1ᵀε  s.t. u, Δu bounds, enrichment window, hard CV limits, soft limits with slack ε ≥ 0</span></div>
        <div class="card span2"><h2>Tag dictionary</h2><div class="tscroll">${table(["Tag", "Description", "Unit", "Kind", "Noise σ", "Dead time s", "Period s"], tags.map((t) => [esc(t.tag), esc(t.description), esc(t.unit), esc(t.kind), fmt(t.noise_sd, 2), t.dead_time_s, t.period_s]))}</div></div>
        <div class="card"><h2>Limitations (read before use)</h2><ul class="small">
          <li>Synthetic demo data; no plant validation. Industry-X identity is anonymised.</li>
          <li>Thermochemical registry: standard-compilation magnitudes, not re-verified against a licensed database.</li>
          <li>Equilibrium closures (Cu dissolution, magnetite, liquidus) are reduced-order demo correlations — calibrate before use.</li>
          <li>Shaft kinetics are a fitted closure, not CFD; dust oxidation and elutriation are demo-calibrated.</li>
          <li>Minor elements are conserved pools with demo partition; no hold-up in the dynamic model.</li>
          <li>Flash converting, direct-to-blister and slag cleaning are outside scope; over-oxidation is flagged.</li>
          <li>Advisory only: no DCS/PLC write path; MPC limits are not safety functions.</li></ul></div>
        <div class="card span2"><h2>Recent steady runs</h2><div class="tscroll">${table(["Run", "Kind", "Created", "Status", "Grade", "T matte"], runs.map((r) => [esc(r.id), esc(r.kind), esc(r.created_at || ""), esc(r.status || ""), fmt(r.kpis?.matte_grade_Cu_wt, 2), fmt(r.kpis?.T_matte_C, 0)]))}</div></div>
        <div class="card"><h2>Audit trail</h2><div class="tscroll">${audit ? table(["At", "User", "Action", "Target"], audit.map((a) => [esc((a.at || "").slice(0, 19)), esc(a.user), esc(a.action), esc(a.target)])) : '<p class="muted">Engineer role required.</p>'}</div></div>
      </div>`;
  },
};
