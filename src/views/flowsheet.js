import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { waitSteady } from "./ui.js";

let offs = [];
// Plant-wide flowsheet ("bigger picture") with live labels. Units outside the furnace boundary are
// shown for context; only the furnace, uptake, WHB heat recovery and dust loop are modelled.
export default {
  title: "Plant flowsheet", icon: "⎔",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    el.innerHTML = `<h1>Smelter flowsheet — the bigger picture</h1>
      <p class="sub">Concentrate handling → drying → flash smelting furnace (reaction shaft, settler, uptake) → waste-heat boiler →
      electrostatic precipitator → acid plant; matte to converting, slag to slag cleaning, dust recycled. Units drawn dashed are
      context only (not modelled). Labels update from the live simulation when a session runs, otherwise from the design-basis steady state.</p>
      <div class="card"><svg id="fs" class="svgbox" viewBox="0 0 1500 780"></svg>
      <div class="row small muted" style="margin-top:6px"><span>■ <span style="color:#d08a45">matte</span></span><span>■ <span style="color:#a06a4a">slag</span></span>
      <span>■ <span style="color:#7fb3d5">gas</span></span><span>■ <span style="color:#c9c9c9">solids</span></span><span>■ <span style="color:#a371f7">dust loop</span></span>
      <span>■ <span style="color:#4aa3ff">cooling water</span></span></div></div>`;
    const svg = el.querySelector("#fs");
    const draw = () => { svg.innerHTML = build(ss, store.latest()); };
    draw();
    offs = [store.on("records", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};

function box(x, y, w, h, title, lines = [], opt = {}) {
  const dash = opt.ctx ? 'stroke-dasharray="6 4"' : "";
  const fill = opt.fill || "#141b22";
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${opt.stroke || "#3a4a59"}" ${dash} stroke-width="1.4"/>
    <text x="${x + w / 2}" y="${y + 17}" fill="#e6edf3" font-size="12.5" font-weight="600" text-anchor="middle">${esc(title)}</text>
    ${lines.map((l, i) => `<text x="${x + w / 2}" y="${y + 34 + i * 15}" fill="${opt.lc || "#9fb0c0"}" font-size="11" text-anchor="middle">${l}</text>`).join("")}</g>`;
}
function arrow(pts, color, label = "", lx, ly, w = 2.2) {
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1]).join(" ");
  const id = "a" + color.replace("#", "");
  return `<defs><marker id="${id}" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto"><path d="M0,0 L9,4.5 L0,9 z" fill="${color}"/></marker></defs>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" marker-end="url(#${id})"/>
    ${label ? `<text x="${lx}" y="${ly}" fill="${color}" font-size="11" text-anchor="middle">${label}</text>` : ""}`;
}

function build(ss, r) {
  const k = ss.kpis, si = ss.streams_in, so = ss.streams_out;
  const L = (a, b, d = 1) => fmt(r && r[a] != null ? r[a] : b, d);
  const feed = r ? r.inputs.dry_feed_tph : k.dry_feed_tph;
  const o2 = r ? r.inputs.oxygen_Nm3h : ss.input.oxygen_stream_Nm3h;
  const air = r ? r.inputs.air_Nm3h : ss.input.air_stream_Nm3h;
  const flux = r ? r.inputs.flux_tph : ss.input.flux_tph;
  const rec = r ? r.inputs.recycle_tph : ss.input.recycle_dry_tph;
  const mtap = r ? `${fmt(r.matte_tap_tph, 1)} t/h ${r.matte_tap_open ? "(tapping)" : "(closed)"}` : `${fmt(k.matte_tph, 1)} t/h`;
  const stap = r ? `${fmt(r.slag_tap_tph, 1)} t/h ${r.slag_tap_open ? "(tapping)" : "(closed)"}` : `${fmt(k.slag_tph, 1)} t/h`;
  let s = "";
  // context: receiving, blending, dryer
  s += box(20, 40, 170, 80, "Concentrate storage", ["blending beds", "lots CONC-A/B/C"], { ctx: true });
  s += box(20, 170, 170, 70, "Steam dryer", [`→ ${fmt(ss.input.blend_lots ? 0.25 : 0.25, 2)} wt% H₂O (demo)`], { ctx: true });
  s += box(20, 290, 170, 90, "Feed bins & loss-in-weight", [`concentrate ${fmt(feed, 1)} t/h`, `flux ${fmt(flux, 1)} t/h`, `dust ${fmt(rec, 1)} t/h`]);
  s += box(20, 430, 170, 70, "Oxygen plant (VPSA/cryo)", [`${fmt(o2, 0)} Nm³/h @ ${fmt(100 * ss.input.oxygen_purity_mol_frac, 0)} %`], { ctx: true });
  s += box(20, 530, 170, 60, "Process-air blower", [`${fmt(air, 0)} Nm³/h`], { ctx: true });
  // furnace
  const fx = 300;
  s += `<g><rect x="${fx}" y="250" width="440" height="230" rx="4" fill="#1a1410" stroke="#b5654a" stroke-width="3"/>
    <rect x="${fx + 6}" y="420" width="428" height="54" fill="#d08a45" opacity=".85"/>
    <rect x="${fx + 6}" y="384" width="428" height="36" fill="#8a5a3c" opacity=".9"/>
    <rect x="${fx + 40}" y="80" width="110" height="170" fill="#1a1410" stroke="#b5654a" stroke-width="3"/>
    <rect x="${fx + 60}" y="62" width="70" height="18" fill="#556270"/>
    <rect x="${fx + 330}" y="60" width="96" height="190" fill="#1a1410" stroke="#b5654a" stroke-width="3"/>
    <text x="${fx + 95}" y="58" fill="#e6edf3" font-size="12" text-anchor="middle">concentrate burner</text>
    <text x="${fx + 95}" y="150" fill="#f2c14e" font-size="12" text-anchor="middle">REACTION</text><text x="${fx + 95}" y="166" fill="#f2c14e" font-size="12" text-anchor="middle">SHAFT</text>
    <text x="${fx + 95}" y="184" fill="#cfd8e1" font-size="11" text-anchor="middle">exit ${L("T_shaft_exit_C", k.T_gas_furnace_C, 0)} °C</text>
    <text x="${fx + 378}" y="150" fill="#cfd8e1" font-size="12" text-anchor="middle">UPTAKE</text>
    <text x="${fx + 378}" y="166" fill="#cfd8e1" font-size="11" text-anchor="middle">${L("T_uptake_exit_C", k.T_uptake_exit_C, 0)} °C</text>
    <text x="${fx + 220}" y="300" fill="#e6edf3" font-size="13" text-anchor="middle" font-weight="600">SETTLER</text>
    <text x="${fx + 220}" y="318" fill="#9fb0c0" font-size="11" text-anchor="middle">gas ${L("T_gas_settler_C", k.T_gas_furnace_C, 0)} °C · SO₂ ${L("SO2_dry_vol_pct", k.SO2_dry_vol_pct, 1)} vol% dry</text>
    <text x="${fx + 220}" y="406" fill="#fff" font-size="11" text-anchor="middle">SLAG ${L("T_slag_C", k.T_slag_C, 0)} °C · Cu ${L("slag_Cu_wt", k.slag_Cu_total_wt, 2)} % · Fe₃O₄ ${L("slag_Fe3O4_wt", k.slag_Fe3O4_wt, 1)} %</text>
    <text x="${fx + 220}" y="452" fill="#1a0e05" font-size="11.5" text-anchor="middle" font-weight="600">MATTE ${L("T_matte_C", k.T_matte_C, 0)} °C · ${L("matte_Cu_wt", k.matte_grade_Cu_wt, 2)} wt% Cu</text>
    <text x="${fx + 220}" y="500" fill="#8d9aa7" font-size="11" text-anchor="middle">Flash smelting furnace (modelled boundary)</text></g>`;
  // WHB, ESP, acid plant
  s += box(820, 40, 190, 110, "Waste-heat boiler", [`recoverable ${fmt(r?.whb_recoverable_MW ?? k.whb_recoverable_MW, 1)} MW`, `gas ${fmt(r?.offgas_wet_Nm3h ?? k.offgas_wet_Nm3h, 0)} Nm³/h`, `exit ${fmt(ss.params.whb_exit_C, 0)} °C (set)`], { stroke: "#7fb3d5" });
  s += box(1060, 40, 170, 90, "Electrostatic precipitator", ["dust capture", "(context)"], { ctx: true });
  s += box(1280, 40, 190, 110, "Gas cleaning & acid plant", [`S load ${fmt(k.acid_plant_S_load_tph, 1)} t/h`, `SO₂ ${fmt(k.SO2_tph, 1)} t/h`], { ctx: true });
  s += box(1060, 200, 170, 80, "Dust bin & recycle", [`dust ${fmt(r?.dust_tph ?? k.dust_tph, 2)} t/h`, r ? `bin ${fmt(r.dust_bin_t, 1)} t` : ""], { stroke: "#a371f7" });
  // matte & slag destinations
  s += box(820, 520, 200, 90, "Matte → PS converters", [mtap, "(context: converting)"], { stroke: "#d08a45" });
  s += box(820, 640, 200, 90, "Slag → slag cleaning", [stap, "electric furnace / flotation (context)"], { stroke: "#a06a4a" });
  s += box(1100, 520, 190, 110, "Cooling-water circuit", [`furnace cooling ${fmt(r?.Q_cooling_MW ?? (ss.heat_loss_summary.cooled_total_W / 1e6), 1)} MW`, `shell loss ${fmt(r?.Q_shell_MW ?? (ss.heat_loss_summary.refractory_total_W / 1e6), 1)} MW`], { stroke: "#4aa3ff" });
  // arrows
  s += arrow([[105, 120], [105, 170]], "#c9c9c9");
  s += arrow([[105, 240], [105, 290]], "#c9c9c9");
  s += arrow([[190, 330], [250, 330], [250, 70], [fx + 60, 70]], "#c9c9c9", `${fmt(feed + flux + rec, 1)} t/h solids`, 250, 200);
  s += arrow([[190, 465], [265, 465], [265, 75], [fx + 58, 75]], "#7fb3d5", "process gas", 290, 420);
  s += arrow([[190, 560], [275, 560], [275, 80]], "#7fb3d5");
  s += arrow([[fx + 426, 95], [820, 95]], "#7fb3d5", "off-gas + dust", 780, 85);
  s += arrow([[1010, 95], [1060, 95]], "#7fb3d5");
  s += arrow([[1230, 85], [1280, 85]], "#7fb3d5");
  s += arrow([[1145, 130], [1145, 200]], "#a371f7", "dust", 1170, 170);
  s += arrow([[915, 150], [915, 240], [1060, 240]], "#a371f7", "WHB dust", 960, 232);
  s += arrow([[1145, 280], [1145, 330], [210, 330]], "#a371f7", "recycle to feed bin", 700, 322, 1.8);
  s += arrow([[fx + 440, 462], [780, 462], [780, 565], [820, 565]], "#d08a45", "matte tap-hole", 790, 455);
  s += arrow([[fx + 440, 400], [760, 400], [760, 685], [820, 685]], "#a06a4a", "slag tap-hole", 790, 395);
  s += arrow([[1100, 580], [fx + 440, 580], [fx + 440, 480]], "#4aa3ff", "", 0, 0, 1.6);
  s += `<text x="20" y="760" fill="#8d9aa7" font-size="11">Boundaries: furnace (shaft+settler) energy balance · uptake separate · WHB reports recoverable heat only · dust loop conserved (purge leaves).  Synthetic demo values.</text>`;
  return s;
}
