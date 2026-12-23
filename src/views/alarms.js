import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { sessionGate, table } from "./ui.js";

let offs = [];
export default {
  title: "Alarms & diagnostics", icon: "⚠",
  async mount(el, ctx) {
    if (sessionGate(el, ctx, "Alarms are evaluated on the live simulation.")) return;
    el.innerHTML = `<h1>Alarms & diagnostics</h1>
      <p class="sub">Advisory twin alarms with priority, hysteresis, acknowledgement, shelving and flood suppression. They do not
      replace DCS alarms or protection systems. Sensor flags come from estimator innovation tests (NIS) and CUSUM drift detection.</p>
      <div class="grid g4" id="al-cnt"></div>
      <div class="grid g2" style="margin-top:12px"><div class="card"><h2>Active</h2><div id="al-act"></div></div>
      <div class="card"><h2>Shelved</h2><div id="al-sh"></div><h2 style="margin-top:12px">Inject instrument fault (engineer)</h2>
        <div class="form"><label>Tag<select id="f-tag"></select></label><label>Kind<select id="f-kind"><option>bias</option><option>drift</option><option>stuck</option><option>dropout</option><option>clear</option></select></label>
        <label>Value / rate<input id="f-val" type="number" value="5" step="any"></label></div>
        <button class="btn small" id="f-go" style="margin-top:6px">Inject</button></div>
      <div class="card span2"><h2>Journal</h2><div id="al-j" class="tscroll"></div></div></div>`;
    try { const tags = await ctx.api("/api/v1/data/tags"); el.querySelector("#f-tag").innerHTML = tags.map((t) => `<option>${esc(t.tag)}</option>`).join(""); } catch (_) {}
    el.querySelector("#f-go").onclick = async () => {
      const kind = el.querySelector("#f-kind").value; const v = parseFloat(el.querySelector("#f-val").value);
      try { await ctx.api(`/api/v1/simulations/${store.session}/fault`, { method: "POST", body: { tag: el.querySelector("#f-tag").value, kind, value: v, rate_per_h: v } }); ctx.toast("Fault injected"); }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const act = async (code, what) => {
      try { await ctx.api(`/api/v1/alarms/${store.session}/${what}`, { method: "POST", body: { code, shelve_minutes: 30 } }); await ctx.refreshState(); }
      catch (e) { ctx.toast(ctx.errMsg(e), true); }
    };
    const draw = () => {
      const a = store.sessionState?.alarms; if (!a) return;
      el.querySelector("#al-cnt").innerHTML = ["urgent", "high", "medium", "low"].map((p) => `<div class="card tight kpi"><span class="lbl">${p}</span><span class="val"><span class="pill ${p}">${a.counts[p] || 0}</span></span></div>`).join("");
      el.querySelector("#al-act").innerHTML = a.active.length ? table(["Prio", "Code", "Message", "t (h)", "Ack", ""], a.active.map((x) => [`<span class="pill ${x.priority}">${x.priority}</span>`, esc(x.code), esc(x.message),
        fmt(x.raised_t / 3600, 2), x.acked_by ? esc(x.acked_by) : "—", `<button class="btn small" data-ack="${esc(x.code)}">Ack</button> <button class="btn small" data-sh="${esc(x.code)}">Shelve 30 min</button>`])) +
        (a.suppressed_count ? `<p class="warn-t small">${a.suppressed_count} further alarms suppressed (flood limit)</p>` : "") : '<p class="muted">No active alarms.</p>';
      el.querySelector("#al-sh").innerHTML = a.shelved.length ? table(["Code", "Message"], a.shelved.map((x) => [esc(x.code), esc(x.message)])) : '<p class="muted">None.</p>';
      el.querySelector("#al-j").innerHTML = table(["Event", "Prio", "Code", "Message", "t (h)"], a.journal.slice().reverse().map((x) => [esc(x.event), esc(x.priority || ""), esc(x.code), esc(x.message || ""), fmt((x.raised_t ?? x.until_t ?? 0) / 3600, 2)]));
      el.querySelectorAll("[data-ack]").forEach((b) => (b.onclick = () => act(b.dataset.ack, "ack")));
      el.querySelectorAll("[data-sh]").forEach((b) => (b.onclick = () => act(b.dataset.sh, "shelve")));
    };
    draw();
    offs = [store.on("state", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};
