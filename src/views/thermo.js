import { make, barOpt } from "../lib/charts.js";
import { esc, fmt, lab } from "../lib/format.js";
import { store } from "../lib/store.js";
import { kpi, table, waitSteady } from "./ui.js";

export default {
  title: "Thermochemistry", icon: "⚗",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    store.meta = store.meta || await ctx.api("/api/v1/meta");
    const r = store.lastSteadyUser || ss, t = r.thermochemistry, k = r.kpis, M = store.meta;
    const ext = t.reaction_extents_kmolps;
    const rows = [];
    Object.entries(ext).forEach(([zone, e]) => Object.entries(e).forEach(([rid, x]) => { if (Math.abs(x) > 1e-9) rows.push([zone, rid, x]); }));
    el.innerHTML = `<h1>Thermochemistry, phase chemistry and properties</h1>
      <p class="sub">Formation-enthalpy energy basis; reaction extents set by explicit closures; reduced-order equilibrium closures for
      oxidic/sulfidic Cu dissolution and magnetite (not a CALPHAD database). Every property shows its validity range and provenance.</p>
      <div class="grid g6">${[kpi("log₁₀ pO₂", fmt(k.log10_pO2_atm, 2), "atm"), kpi("log₁₀ pS₂", fmt(k.log10_pS2_atm, 2), "atm"), kpi("a FeO (slag)", fmt(k.a_FeO, 3)),
        kpi("a FeS (matte)", fmt(k.a_FeS, 3)), kpi("Slag liquidus", fmt(k.slag_liquidus_C, 0), "°C", "", `superheat ${fmt(k.slag_superheat_K, 0)} K`),
        kpi("Matte liquidus", fmt(k.matte_liquidus_C, 0), "°C", "", `superheat ${fmt(k.matte_superheat_K, 0)} K`)].join("")}</div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><h2>Reaction extents & heats</h2><div class="tscroll">${table(["Zone", "Reaction", "Extent kmol/s", "ΔH₂₉₈ heat MW", "Equation", "Closure"],
          rows.map(([z, rid, x]) => [z, rid, fmt(x, 5), fmt(t.reaction_heat_MW_at_298[rid], 2), esc(eqStr(M.reactions[rid].eq)), esc(M.reactions[rid].closure)]))}</div>
          <p class="small muted">Heat column: −ΔH°₂₉₈ × extent summed over zones (positive = exothermic). The balance itself uses absolute enthalpies at stream temperatures.</p></div>
        <div class="card"><div id="th1" class="chart tall"></div></div>
        <div class="card"><div id="th2" class="chart tall"></div></div>
        <div class="card"><h2>Closures</h2>${table(["Quantity", "Value"], [
          ["K₉ (Cu₂O + FeS = Cu₂S + FeO)", fmt(t.cu2o_closure.K9, 1)], ["a Cu₂O (eq.)", fmt(t.cu2o_closure.a_Cu2O, 6)], ["x CuO₀.₅ in slag", fmt(t.cu2o_closure.x_CuO05, 5)],
          ["K₁₀ (3Fe₃O₄ + FeS = 10FeO + SO₂)", fmt(t.magnetite_closure.K10, 1)], ["a Fe₃O₄ (eq.)", fmt(t.magnetite_closure.a_Fe3O4_eq, 5)],
          ["k_mag·τ (settler CSTR)", fmt(t.magnetite_closure.k_tau, 3)], ["γ FeO (regular solution)", fmt(t.gamma_FeO, 3)], ["p SO₂ settler (atm)", fmt(t.p_SO2_settler_atm, 3)],
          ["x Cu₂S / x FeS (matte)", `${fmt(t.matte_activities.x_Cu2S, 3)} / ${fmt(t.matte_activities.x_FeS, 3)}`],
          ["Fayalite equivalent (t/h, reporting only)", fmt(t.fayalite_equivalent_kgps * 3.6, 2)], ["Fe³⁺/Fe²⁺ (Fe₃O₄-equivalent basis)", fmt(k.slag_Fe3_Fe2_ratio, 3)]])}
          <h3>Validity flags</h3>${Object.entries(t.validity_flags).map(([a, b]) => `<span class="pill ${b ? "okp" : "badp"}">${esc(a)}</span>`).join(" ")}</div>
        <div class="card"><h2>Physical properties</h2>${table(["Property", "Value", "Unit", "Valid", "Basis"], t.properties.map((p) => [esc(p.property), fmt(p.value, 3), esc(p.unit), p.valid ? "✓" : "✗", `<span class="small">${esc(p.basis)}</span>`]))}</div>
        <div class="card"><h2>Species registry & provenance</h2><div class="tscroll">${table(["Species", "ΔHf kJ/mol", "S° J/mol/K", "Fusion", "Provenance", "Note"],
          M.thermo.species.map((s) => [lab(s.species), fmt(s.hf_kJ_mol, 2), fmt(s.s298_J_molK, 1), s.fusion ? `${fmt(s.fusion[0], 0)} K, ${fmt(s.fusion[1] / 1000, 1)} kJ` : "—", esc(s.provenance), `<span class="small">${esc(s.note)}</span>`]))}</div>
          <p class="small muted">Values of standard-compilation magnitude entered for this demo; not re-verified against a licensed database. A licensed FactSage/HSC/Thermo-Calc connector can replace the registry.</p></div>
        <div class="card span2"><h2>Reaction library (${M.reaction_validation.n_reactions} reactions · all balanced: ${M.reaction_validation.all_balanced ? "yes" : "NO"} · rank ${M.reaction_validation.rank})</h2>
          <div class="tscroll">${table(["Id", "Equation", "Zone", "Pathway", "Closure", "Note"], Object.entries(M.reactions).map(([id, x]) => [id, esc(eqStr(x.eq)), esc(x.zone), esc(x.pathway), esc(x.closure), esc(x.note || "")]))}</div>
          <p class="small muted">Dependent reactions are documented: ${Object.entries(M.pathways.detailed.documented_zone_exceptions).map(([a, b]) => `${a}: ${esc(b)}`).join(" · ")}</p></div>
      </div>`;
    const els = ["Cu", "Fe", "S", "O", "Si"];
    const so = r.streams_out;
    make(el.querySelector("#th1"), barOpt({ title: "Element distribution to products (%)", cats: els, stack: "d", series: Object.keys(so).map((n) => ({ name: n,
      data: els.map((e) => { const tot = Object.values(so).reduce((a, s) => a + (s.element_kgps[e] || 0), 0); return +((100 * (so[n].element_kgps[e] || 0)) / (tot || 1)).toFixed(2); }) })) })).setOption({ legend: { top: 18 } });
    const mt = so.matte.species_wt_pct, sl = so.slag.species_wt_pct;
    const keys = [...new Set([...Object.keys(mt), ...Object.keys(sl)])].filter((x) => (mt[x] || 0) > 0.05 || (sl[x] || 0) > 0.05);
    make(el.querySelector("#th2"), barOpt({ title: "Matte and slag composition (wt%)", cats: keys.map(lab), series: [{ name: "matte", data: keys.map((x) => +(mt[x] || 0).toFixed(2)), itemStyle: { color: "#d08a45" } },
      { name: "slag", data: keys.map((x) => +(sl[x] || 0).toFixed(2)), itemStyle: { color: "#a06a4a" } }] })).setOption({ legend: { top: 18 } });
  },
};

function eqStr(eq) {
  const l = [], r = [];
  Object.entries(eq).forEach(([s, n]) => { const t = `${Math.abs(n) === 1 ? "" : Math.abs(n) + " "}${lab(s)}`; (n < 0 ? l : r).push(t); });
  return `${l.join(" + ")} → ${r.join(" + ")}`;
}
