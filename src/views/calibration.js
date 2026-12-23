import { esc, fmt } from "../lib/format.js";
import { table } from "./ui.js";

const STATUS = {
  literature: ["badge ok", "set / fitted to literature"],
  "in range": ["badge info", "inside published plant range"],
  site: ["badge warn", "site calibration required"],
};

function num(v) {
  if (v === null || v === undefined) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e5 || a < 1e-2)) return v.toExponential(2);
  return fmt(v, a >= 100 ? 1 : a >= 10 ? 2 : 3);
}

export default {
  title: "Literature calibration", icon: "§",
  async mount(el, ctx) {
    const r = await ctx.api("/api/v1/calibration/literature", { timeoutMs: 120000 });
    const cnt = r.counts;
    const srcs = new Map();
    r.rows.forEach((x) => x.sources.forEach((s) => srcs.set(s.id, s)));
    const ids = [...srcs.keys()];
    const ref = (s) => `[${ids.indexOf(s.id) + 1}]`;
    el.innerHTML = `<h1>Literature calibration register <span class="small muted">release ${esc(r.release)}</span></h1>
      <p class="muted">Every constant and base-case output below is checked against published plant (P), laboratory (L) or
      model (M) data. ${esc(r.basis)}. ${esc(r.caveat)}</p>
      <div class="grid g3">
        <div class="card tight kpi"><span class="lbl">Set or fitted to literature</span><span class="val">${cnt.literature}</span></div>
        <div class="card tight kpi"><span class="lbl">Inside published range</span><span class="val">${cnt["in range"]}</span></div>
        <div class="card tight kpi warn"><span class="lbl">Site calibration required</span><span class="val">${cnt.site}</span></div>
      </div>
      <div class="card" style="margin-top:12px"><h2>Parameters and outputs</h2>
        <div style="overflow-x:auto">${table(["Parameter (and what changed)", "Unit", "Release 1.0", "Now", "Published", "Prov.", "Status", "Ref."],
          r.rows.map((x) => [`${esc(x.parameter)}${x.note ? `<div class="small muted wrap">${esc(x.note)}</div>` : ""}`, esc(x.unit),
            num(x.value_v1_0), `<b>${num(x.value_now)}</b>`, `<span class="wrap">${esc(x.published)}</span>`,
            esc(x.provenance), `<span class="${STATUS[x.status][0]}" title="${esc(STATUS[x.status][1])}">${esc(x.status)}</span>`,
            x.sources.map(ref).join(" ")]), "dense lit")}</div>
      </div>
      <div class="card" style="margin-top:12px"><h2>Sources</h2><ol class="small">
        ${ids.map((id) => { const s = srcs.get(id); return `<li>${esc(s.citation)}${s.url ? ` — <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ""}</li>`; }).join("")}
      </ol><p class="small muted">Provenance: P industrial plant · L laboratory · M model / thermodynamic calculation.</p></div>`;
  },
};
