import { make, barOpt } from "../lib/charts.js";
import { esc, fmt, lab } from "../lib/format.js";
import { table } from "./ui.js";

export default {
  title: "Materials & blending", icon: "⛁",
  async mount(el, ctx) {
    const lots = await ctx.api("/api/v1/materials");
    el.innerHTML = `<h1>Material library, assay reconciliation and blend optimisation</h1>
      <p class="sub">Concentrate, flux and dust lots with dry-basis assays, wet-basis moisture, PSD and provenance. Elemental assays are
      expanded to minerals by a bounded normative allocation; every adjustment is reported — nothing is silently normalised.
      All lots shown are SYNTHETIC demo materials.</p>
      <div class="card"><h2>Lots</h2><div class="tscroll">${table(["Lot", "Kind", "Cu", "Fe", "S", "SiO₂", "H₂O (wet)", "D50 µm", "Closure %", "Adjustments / warnings"],
        lots.map((l) => [esc(l.id), l.kind, fmt(l.assay_wt_pct.Cu, 2), fmt(l.assay_wt_pct.Fe, 2), fmt(l.assay_wt_pct.S, 2), fmt(l.assay_wt_pct.SiO2, 2),
          fmt(l.moisture_wt_pct, 2), fmt(l.psd_um.D50, 0), fmt(l.expansion.closure_sum_wt_pct, 3),
          esc([...l.expansion.adjustments.map((a) => a.type + (a.wt_pct ? ` ${fmt(a.wt_pct, 3)} %` : "")), ...l.expansion.warnings].join("; ") || "—")]))}</div></div>
      <div class="grid g2" style="margin-top:12px">
        <div class="card"><h2>Mineral expansion (kg per kg dry)</h2><div id="m-c" class="chart tall"></div></div>
        <div class="card"><h2>Blend optimiser (LP)</h2><div class="form">
          <label>Feed (t/h)<input id="b-f" type="number" value="100"></label><label>Horizon (h)<input id="b-h" type="number" value="168"></label>
          <label>Objective<select id="b-o"><option value="max_cu">maximise contained Cu</option><option value="min_cost">minimise cost</option></select></label>
          <label>Cu min (wt%)<input id="b-cu" type="number" value="27" step="0.5"></label><label>SiO₂ max (wt%)<input id="b-si" type="number" value="8" step="0.1"></label>
          <label>As max (wt%)<input id="b-as" type="number" value="0.10" step="0.01"></label><label>S/Cu max<input id="b-sc" type="number" value="1.25" step="0.01"></label></div>
          <div class="row" style="margin-top:8px"><button class="btn primary" id="b-go">Optimise blend</button></div><div id="b-out"></div></div>
        <div class="card"><h2>New / revised lot (engineer)</h2><div class="form">
          <label>Lot id<input id="n-id" value="CONC-USER1"></label><label>Kind<select id="n-k"><option>concentrate</option><option>flux</option><option>dust</option></select></label>
          ${["Cu", "Fe", "S", "SiO2", "Al2O3", "CaO", "MgO", "Zn", "Pb", "As"].map((k) => `<label>${lab(k)} (wt%)<input data-a="${k}" type="number" step="any" value="${{ Cu: 28, Fe: 29, S: 32, SiO2: 7.5, Al2O3: 2, CaO: 0.8, MgO: 0.7 }[k] ?? ""}"></label>`).join("")}
          <label>Moisture (wt% wet)<input id="n-m" type="number" value="0.3" step="0.05"></label><label>D10/D50/D90 (µm)<input id="n-psd" value="6,32,105"></label></div>
          <div class="row" style="margin-top:8px"><button class="btn" id="n-val">Validate</button><button class="btn primary" id="n-save">Save version</button></div><div id="n-out" class="small"></div></div>
        <div class="card"><h2>Import process / lab data (CSV, XLSX)</h2>
          <p class="small muted">Templates: <a id="t1" href="#">process_data.csv</a> · <a id="t2" href="#">lab_assays.csv</a> · <a id="t3" href="#">material_lots.csv</a> ·
          <a id="t4" href="#">process_data.xlsx</a>. Units row required; unit mismatches are errors (no silent conversion).</p>
          <input type="file" id="imp-f" accept=".csv,.xlsx"><button class="btn small" id="imp-go">Validate & import</button><div id="imp-out" class="tscroll small"></div></div>
      </div>`;
    const conc = lots.filter((l) => l.kind !== "flux");
    const minerals = [...new Set(conc.flatMap((l) => Object.keys(l.expansion.species_kg_per_kg_dry)))];
    make(el.querySelector("#m-c"), barOpt({ cats: conc.map((l) => l.id), stack: "m", yName: "kg/kg",
      series: minerals.map((m) => ({ name: lab(m), data: conc.map((l) => +(l.expansion.species_kg_per_kg_dry[m] || 0).toFixed(4)) })) })).setOption({ legend: { top: 0 } });
    el.querySelector("#b-go").onclick = async () => {
      try {
        const r = await ctx.api("/api/v1/blend/optimize", { method: "POST", body: { feed_tph: +el.querySelector("#b-f").value, horizon_h: +el.querySelector("#b-h").value,
          objective: el.querySelector("#b-o").value, limits: { Cu: [+el.querySelector("#b-cu").value, null], SiO2: [null, +el.querySelector("#b-si").value],
            As: [null, +el.querySelector("#b-as").value], S_Cu_ratio: [null, +el.querySelector("#b-sc").value] } } });
        el.querySelector("#b-out").innerHTML = r.feasible ? table(["Lot", "Fraction", "t over horizon"], Object.entries(r.fractions).map(([k, v]) => [esc(k), fmt(v, 4), fmt(r.tonnage_over_horizon_t[k], 0)])) +
          `<p class="small">Blend: ${Object.entries(r.blend_assay).filter(([, v]) => v > 0.01).map(([k, v]) => `${lab(k)} ${fmt(v, 2)}`).join(" · ")}</p><p class="small muted">binding: ${esc(r.binding.join(", ") || "none")}</p>` :
          `<p class="alarm-t">Infeasible: ${esc(r.explanation.join("; "))}</p>`;
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const lotBody = () => {
      const a = {}; el.querySelectorAll("[data-a]").forEach((i) => { if (i.value !== "") a[i.dataset.a] = +i.value; });
      const p = el.querySelector("#n-psd").value.split(",").map(Number);
      return { id: el.querySelector("#n-id").value, kind: el.querySelector("#n-k").value, assay_wt_pct: a, moisture_wt_pct: +el.querySelector("#n-m").value, psd_um: { D10: p[0], D50: p[1], D90: p[2] } };
    };
    const show = (r) => { el.querySelector("#n-out").innerHTML = (r.messages || []).map((m) => `<div class="${m.level === "error" ? "alarm-t" : "warn-t"}">${esc(m.level)}: ${esc(m.field)} — ${esc(m.msg)}</div>`).join("") ||
      '<span class="ok-t">valid</span>'; if (r.expansion) el.querySelector("#n-out").innerHTML += `<br>closure ${fmt(r.expansion.closure_sum_wt_pct, 3)} % · ${esc(r.expansion.adjustments.map((x) => x.type).join("; "))}`; };
    el.querySelector("#n-val").onclick = async () => { try { show(await ctx.api("/api/v1/materials/validate", { method: "POST", body: lotBody() })); } catch (e) { ctx.toast(ctx.errMsg(e), true); } };
    el.querySelector("#n-save").onclick = async () => { try { const r = await ctx.api("/api/v1/materials", { method: "POST", body: lotBody() }); ctx.toast(`Saved ${r.id} v${r.version}`); show(r); } catch (e) { ctx.toast(ctx.errMsg(e), true); } };
    const dl = async (name) => {
      const res = await ctx.api(`/api/v1/data/templates/${name}`, { raw: true });
      const blob = await res.blob(); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    };
    [["t1", "process_data.csv"], ["t2", "lab_assays.csv"], ["t3", "material_lots.csv"], ["t4", "process_data.xlsx"]].forEach(([id, n]) => { el.querySelector("#" + id).onclick = (e) => { e.preventDefault(); dl(n).catch((x) => ctx.toast(ctx.errMsg(x), true)); }; });
    el.querySelector("#imp-go").onclick = async () => {
      const f = el.querySelector("#imp-f").files[0]; if (!f) return;
      const fd = new FormData(); fd.append("file", f);
      try {
        const r = await ctx.api("/api/v1/data/import", { method: "POST", form: fd });
        el.querySelector("#imp-out").innerHTML = `<p class="${r.ok ? "ok-t" : "alarm-t"}">${r.ok ? "valid" : "errors found"} · ${r.n_rows} rows</p>` +
          table(["Level", "Row", "Column", "Message"], r.messages.map((m) => [m.level, m.row, esc(m.column || ""), esc(m.msg)]));
      } catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
  },
};
