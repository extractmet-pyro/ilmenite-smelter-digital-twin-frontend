import { esc, fmt, lab } from "../lib/format.js";
import { store } from "../lib/store.js";

export function kpi(label, value, unit = "", cls = "", tgt = "") {
  return `<div class="card tight kpi ${cls}"><span class="lbl">${esc(label)}</span><span class="val">${value}<span class="unit">${esc(unit)}</span></span>${tgt ? `<span class="tgt">${tgt}</span>` : ""}</div>`;
}
export function table(headers, rows, cls = "") {
  return `<table class="${cls}"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
export function waitSteady(ctx) {
  if (store.steady) return Promise.resolve(store.steady);
  return new Promise((res) => { const off = store.on("steady", (r) => { off(); res(store.steady || r); }); });
}
export function sessionGate(el, ctx, text = "This view shows the live dynamic simulation.") {
  const has = !!store.session;
  if (has) return false;
  el.innerHTML = `<div class="card" style="max-width:720px"><h2>Live simulation not started</h2>
    <p class="muted">${esc(text)} A session runs the high-fidelity simulated plant (with deliberate parameter mismatch),
    synthetic instruments with delayed lab assays, the state estimator, advisory MPC and alarms.</p>
    <div class="row"><label class="muted small">Scenario <select id="sg-scn"></select></label>
    <button class="btn primary" id="sg-go">Start simulation session</button></div>
    <p class="muted small">${ctx.auth.open ? "Password-free access." : `Requires the operator role. ${ctx.auth.token ? "" : "You will be asked to log in."}`}</p></div>`;
  ctx.api("/api/v1/scenarios/library").then((lib) => {
    const s = el.querySelector("#sg-scn");
    if (s) s.innerHTML = Object.entries(lib).map(([k, v]) => `<option value="${k}">${esc(v.title)}</option>`).join("");
  }).catch(() => {});
  el.querySelector("#sg-go").onclick = async () => {
    try { await ctx.ensureSession({ scenario: el.querySelector("#sg-scn").value || "baseline" }); await ctx.step(2); location.reload(); }
    catch (e) { if (e.message !== "login required") ctx.toast(ctx.errMsg(e), true); }
  };
  return true;
}
export function streamTable(streams, which = "species_wt_pct", minPct = 0.05) {
  const names = Object.keys(streams);
  const keys = new Set();
  names.forEach((n) => Object.entries(streams[n][which] || {}).forEach(([k, v]) => { if (v >= minPct) keys.add(k); }));
  const ks = [...keys].sort();
  const head = ["Component", ...names.map((n) => esc(n))];
  const rows = [["<b>Mass (t/h)</b>", ...names.map((n) => `<b>${fmt(streams[n].mass_tph, 2)}</b>`)],
    ["T (°C)", ...names.map((n) => fmt(streams[n].T_C, 0))],
    ...ks.map((k) => [lab(k), ...names.map((n) => fmt((streams[n][which] || {})[k], 2))])];
  return table(head, rows);
}
export function bar(v, max, color = "var(--accent)") {
  const w = Math.max(0, Math.min(100, (100 * v) / (max || 1)));
  return `<div class="bar-bg"><div class="bar-fg" style="width:${w}%;background:${color}"></div></div>`;
}
