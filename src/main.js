import "./styles.css";
import { api, apiBase, auth, login, can, ApiError, detectAuthMode } from "./lib/api.js";
import { store } from "./lib/store.js";
import { disposeAll } from "./lib/charts.js";
import { esc, fmt } from "./lib/format.js";
import { VIEWS, NAV } from "./views/index.js";

const $ = (s) => document.querySelector(s);
let current = null;
let es = null;
let pollTimer = null;
let stateTimer = null;

export function toast(msg, err = false) {
  const d = document.createElement("div");
  d.className = err ? "err" : "";
  d.textContent = msg;
  $("#toast").appendChild(d);
  setTimeout(() => d.remove(), err ? 7000 : 3500);
}
function errMsg(e) { return e instanceof ApiError ? `${e.code}: ${e.message}${e.requestId ? " (req " + e.requestId + ")" : ""}` : String(e); }

export const ctx = {
  api, store, toast, can, auth, errMsg,
  async ensureSession(opts = {}) {
    if (store.session && !opts.force) return store.session;
    if (!can("operator")) { openLogin("A live simulation needs the operator role (or higher)."); throw new Error("login required"); }
    const body = { scenario: opts.scenario || "baseline", mpc_enabled: opts.mpc ?? true, mpc_auto_apply: false,
      preset: opts.preset || "FSF-M", inputs: opts.inputs || {}, mismatch: true, seed: opts.seed ?? 42 };
    const st = await api("/api/v1/simulations", { method: "POST", body });
    store.session = st.id; store.sessionState = st; store.history = []; store.lastSeq = 0;
    try { sessionStorage.setItem("fsf_session", st.id); } catch (_) {}
    startLive();
    store.emit("session", st);
    $("#status-session").textContent = `session ${st.id} · scenario ${st.scenario}`;
    return st.id;
  },
  async step(n = 1) {
    await ctx.ensureSession();
    const r = await api(`/api/v1/simulations/${store.session}/step`, { method: "POST", body: { n } });
    store.pushRecords(r.records); store.sessionState = r.state; store.emit("state", r.state);
    return r;
  },
  async refreshState() {
    if (!store.session) return;
    try {
      const st = await api(`/api/v1/simulations/${store.session}`);
      store.sessionState = st; store.emit("state", st); updateClock();
    } catch (e) {
      if (e.status === 404) { store.session = null; try { sessionStorage.removeItem("fsf_session"); } catch (_) {} }
    }
  },
  async solveSteady(body = {}) {
    const r = await api("/api/v1/steady-state/solve", { method: "POST", body });
    if (!Object.keys(body).length) store.steady = r;
    store.emit("steady", r);
    return r;
  },
  navigate(id) { location.hash = "#/" + id; },
};

// ------------------------------------------------------------- live data
async function startLive() {
  stopLive();
  if (!store.session) return;
  try {
    const h = await api(`/api/v1/simulations/${store.session}/history?since_seq=0&limit=4000`);
    store.pushRecords(h.records);
  } catch (_) {}
  try {
    const t = await api("/api/v1/auth/stream-token", { method: "POST" });
    const url = `${apiBase()}/api/v1/stream/${store.session}?stream_token=${encodeURIComponent(t.stream_token)}&last_event_id=${store.lastSeq}`;
    es = new EventSource(url);
    es.addEventListener("record", (ev) => { try { store.pushRecords([JSON.parse(ev.data)]); updateClock(); } catch (_) {} });
    es.onerror = () => { es && es.close(); es = null; startPolling(); };
  } catch (_) { startPolling(); }
  stateTimer = setInterval(() => ctx.refreshState(), 4000);
}
function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(async () => {
    if (!store.session) return;
    try {
      const h = await api(`/api/v1/simulations/${store.session}/history?since_seq=${store.lastSeq}`);
      store.pushRecords(h.records); updateClock();
    } catch (_) {}
  }, 2000);
}
function stopLive() {
  if (es) { es.close(); es = null; }
  clearInterval(pollTimer); pollTimer = null; clearInterval(stateTimer); stateTimer = null;
}
store.on("records", () => updateClock());

function updateClock() {
  const r = store.latest();
  $("#b-clock").textContent = r ? `t = ${fmt(r.t_h, 2)} h · seq ${r.seq}` : "t = —";
  const st = store.sessionState;
  if (st) $("#status-msg").textContent = `${st.status}${st.running ? " ▶" : ""} · alarms ${st.alarms?.active?.length ?? 0} · MPC ${st.mpc_enabled ? "advisory ON" : "off"}`;
  const n = st?.alarms?.active?.length || 0;
  const a = document.querySelector('#nav a[data-id="alarms"] .cnt');
  if (a) { a.textContent = n; a.style.display = n ? "" : "none"; }
}

// ------------------------------------------------------------------ auth
function openLogin(reason = "") {
  if (auth.open) { toast(`Password-free access: everyone has the ${auth.role} role (backend AUTH_MODE=open).`); return; }
  const m = $("#modal");
  m.innerHTML = `<div class="box"><h2>Log in</h2><p class="muted small">${esc(reason)}</p>
    <div class="form" style="grid-template-columns:1fr">
      <label>User <input id="lg-u" value="engineer" autocomplete="username"></label>
      <label>Password <input id="lg-p" type="password" autocomplete="current-password"></label></div>
    <p class="muted small">Roles: viewer &lt; operator &lt; engineer &lt; admin. Local demo defaults are documented in the
    deployment guide (e.g. <code>engineer / engineer-demo</code>); production deployments must set their own users.</p>
    <div class="row"><button class="btn primary" id="lg-go">Log in</button><button class="btn" id="lg-x">Cancel</button>
    ${auth.token ? '<button class="btn danger" id="lg-out">Log out</button>' : ""}</div></div>`;
  m.classList.remove("hidden");
  $("#lg-x").onclick = () => m.classList.add("hidden");
  if ($("#lg-out")) $("#lg-out").onclick = () => { auth.clear(); stopLive(); store.session = null; m.classList.add("hidden"); updateAuth(); render(); };
  const go = async () => {
    try {
      await login($("#lg-u").value.trim(), $("#lg-p").value);
      m.classList.add("hidden"); updateAuth(); toast(`Logged in as ${auth.user} (${auth.role})`); render();
    } catch (e) { toast(errMsg(e), true); }
  };
  $("#lg-go").onclick = go;
  $("#lg-p").onkeydown = (e) => { if (e.key === "Enter") go(); };
  setTimeout(() => $("#lg-p").focus(), 30);
}
ctx.openLogin = openLogin;
function updateAuth() {
  $("#btn-login").textContent = auth.open ? `Open access · ${auth.role}` : auth.token ? `${auth.user} · ${auth.role}` : "Log in";
}

// ---------------------------------------------------------------- router
function buildNav() {
  $("#nav").innerHTML = NAV.map((g) => `<div class="grp">${esc(g.group)}</div>` + g.items.map((id) =>
    `<a href="#/${id}" data-id="${id}"><span>${VIEWS[id].icon}</span>${esc(VIEWS[id].title)}${id === "alarms" ? '<span class="cnt" style="display:none">0</span>' : ""}</a>`).join("")).join("");
}
async function render() {
  const id = (location.hash.replace(/^#\/?/, "") || "overview").split("?")[0];
  const v = VIEWS[id] || VIEWS.overview;
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.id === id));
  if (current && current.unmount) { try { current.unmount(); } catch (_) {} }
  disposeAll();
  const el = $("#view");
  el.innerHTML = '<div class="loading">Loading…</div>';
  current = v;
  try { await v.mount(el, ctx); } catch (e) { el.innerHTML = `<div class="card"><h2>View error</h2><p class="alarm-t">${esc(errMsg(e))}</p></div>`; console.error(e); }
  updateClock();
}

// ------------------------------------------------------------ simulation bar
document.querySelector("#statusbar").addEventListener("click", async (ev) => {
  const act = ev.target.dataset?.act;
  if (!act) return;
  try {
    if (act === "step") await ctx.step(1);
    else if (act === "step10") await ctx.step(10);
    else if (act === "run") { await ctx.ensureSession(); await api(`/api/v1/simulations/${store.session}/run`, { method: "POST", body: { speed: +$("#sim-speed").value } }); }
    else if (act === "pause" && store.session) await api(`/api/v1/simulations/${store.session}/pause`, { method: "POST" });
    else if (act === "reset" && store.session) {
      const st = await api(`/api/v1/simulations/${store.session}/reset`, { method: "POST" });
      store.history = []; store.lastSeq = 0; store.sessionState = st; startLive(); store.emit("session", st);
    }
    await ctx.refreshState();
  } catch (e) { if (e.message !== "login required") toast(errMsg(e), true); }
});
$("#btn-login").onclick = () => openLogin();

async function boot() {
  buildNav(); updateAuth();
  try {
    store.health = await api("/api/v1/health", { timeoutMs: 60000 });
    $("#b-conn").textContent = `API ✓ ${store.health.model_version}`; $("#b-conn").className = "badge ok";
    if (await detectAuthMode()) updateAuth();
  } catch (e) {
    $("#b-conn").textContent = "API unreachable"; $("#b-conn").className = "badge bad";
    toast(`Backend not reachable at ${apiBase()} — check config.js / VITE_API_BASE_URL (Render free services may take ~1 min to wake).`, true);
  }
  try { const sid = sessionStorage.getItem("fsf_session"); if (sid) { store.session = sid; startLive(); ctx.refreshState(); } } catch (_) {}
  window.addEventListener("hashchange", render);
  render();
  ctx.solveSteady().catch((e) => toast("Base steady state: " + errMsg(e), true));
}
boot();
