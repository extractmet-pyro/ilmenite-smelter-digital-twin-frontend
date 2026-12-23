import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { waitSteady, table } from "./ui.js";

let offs = [];
export default {
  title: "Furnace schematic", icon: "▤",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    el.innerHTML = `<h1>Furnace schematic — regions, dimensions and linings</h1>
      <p class="sub">Longitudinal section through the reaction shaft, settler and uptake drawn to scale from the selected geometry
      (refractory thickness exaggerated ×2.5 for legibility). Live temperatures, layer levels, tap status and region heat losses are
      overlaid. Change dimensions/capacity in <a href="#/furnace3d">3D furnace</a>.</p>
      <div class="grid g3"><div class="card span2"><svg id="sch" class="svgbox" viewBox="0 0 1100 720"></svg></div>
      <div class="card"><h2>Regions</h2><div id="sch-tab" class="tscroll" style="max-height:600px"></div></div></div>`;
    const draw = () => {
      const res = store.lastGeomResult || ss;
      el.querySelector("#sch").innerHTML = build(res, store.latest());
      el.querySelector("#sch-tab").innerHTML = regions(res, store.latest());
    };
    draw();
    offs = [store.on("records", draw), store.on("geometry", draw)];
  },
  unmount() { offs.forEach((o) => o()); offs = []; },
};

function regions(ss, r) {
  const L = ss.heat_losses;
  const g = ss.geometry;
  const rows = Object.entries(L).map(([k, v]) => [esc(k.replace(/_/g, " ")), fmt(v.area_m2, 0), fmt(v.T_inner_K - 273.15, 0),
    fmt(v.q_total_W / 1e6, 2), fmt((v.shell_T_K || 0) - 273.15, 0), v.accretion_m != null ? fmt(1000 * v.accretion_m, 0) : "—"]);
  return table(["Region", "A m²", "T in °C", "Q MW", "shell °C", "accr. mm"], rows) +
    `<h3>Linings (hot → cold)</h3>` + Object.entries(g.regions).map(([k, reg]) =>
      `<p class="small"><b>${esc(k)}</b> · cooled ${fmt(100 * reg.cooled_fraction, 0)} %<br>${reg.layers.map((l) => `${esc(l.material)} ${fmt(1000 * l.thickness_m, 0)} mm (k=${fmt(l.k_W_mK, 2)})`).join(" → ")}</p>`).join("") +
    (r ? `<h3>Live levels</h3>${table(["", "value"], [["matte (m)", fmt(r.h_matte_m, 3)], ["slag (m)", fmt(r.h_slag_m, 3)], ["bath (m)", fmt(r.bath_level_m, 3)],
      ["matte tap", r.matte_tap_open ? "OPEN" : "closed"], ["slag tap", r.slag_tap_open ? "OPEN" : "closed"]])}` : "");
}

function build(ss, r) {
  const g = ss.geometry, k = ss.kpis;
  const W = 1100, x0 = 120;
  const sc = 840 / (g.settler_length_m + 1.0);
  const yb = 570; // hearth inner bottom
  const RT = 2.5; // refractory exaggeration
  const hm = r ? r.h_matte_m : g.matte_depth_m;
  const hs = r ? r.h_slag_m : g.slag_depth_m;
  const L = g.settler_length_m * sc, H = g.settler_height_m * sc;
  const ytop = yb - H;
  const shx = x0 + 0.18 * L, shw = g.shaft_diameter_m * sc, shh = g.shaft_height_m * sc;
  const upw = g.uptake_diameter_m * sc, upx = x0 + L - upw - 0.03 * L, uph = g.uptake_height_m * sc;
  const t = (reg) => RT * sc * reg.layers.reduce((a, l) => a + l.thickness_m, 0);
  const R = g.regions;
  const T = (a, b) => fmt(r && r[a] != null ? r[a] : b, 0);
  let s = `<defs><pattern id="brick" width="10" height="6" patternUnits="userSpaceOnUse"><rect width="10" height="6" fill="#7a3f2c"/><path d="M0 3H10M5 0V3M0 3V6" stroke="#5a2d1f" stroke-width=".8"/></pattern>
    <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2c14e" stop-opacity=".5"/><stop offset="1" stop-color="#f26419" stop-opacity=".25"/></linearGradient></defs>`;
  // hearth & walls (refractory)
  s += `<rect x="${x0 - t(R.matte_walls)}" y="${ytop - t(R.settler_roof)}" width="${L + 2 * t(R.matte_walls)}" height="${H + t(R.settler_roof) + t(R.hearth)}" fill="url(#brick)" stroke="#9aa5b1"/>`;
  s += `<rect x="${x0}" y="${ytop}" width="${L}" height="${H}" fill="#0d1116"/>`;
  // gas space glow
  s += `<rect x="${x0}" y="${ytop}" width="${L}" height="${H - (hm + hs) * sc}" fill="url(#gs)" opacity=".35"/>`;
  // slag & matte layers
  s += `<rect x="${x0}" y="${yb - (hm + hs) * sc}" width="${L}" height="${hs * sc}" fill="#8a5a3c"/>`;
  s += `<rect x="${x0}" y="${yb - hm * sc}" width="${L}" height="${hm * sc}" fill="#d08a45"/>`;
  // slag-line copper cooling blocks
  for (let i = 0; i < 12; i++) s += `<rect x="${x0 - 9}" y="${yb - (hm + hs) * sc - 6 + 0}" width="7" height="${hs * sc + 10}" fill="#c47a3a" opacity=".9"/>`;
  // shaft & uptake openings
  s += `<rect x="${shx - t(R.shaft_wall)}" y="${ytop - shh}" width="${shw + 2 * t(R.shaft_wall)}" height="${shh + 2}" fill="url(#brick)" stroke="#9aa5b1"/>`;
  s += `<rect x="${shx}" y="${ytop - shh}" width="${shw}" height="${shh + t(R.settler_roof) + 4}" fill="url(#gs)"/>`;
  s += `<rect x="${upx - t(R.uptake_wall)}" y="${ytop - uph}" width="${upw + 2 * t(R.uptake_wall)}" height="${uph + 2}" fill="url(#brick)" stroke="#9aa5b1"/>`;
  s += `<rect x="${upx}" y="${ytop - uph}" width="${upw}" height="${uph + t(R.settler_roof) + 4}" fill="#16222d"/>`;
  // burner & particle cone
  s += `<rect x="${shx + shw / 2 - 16}" y="${ytop - shh - 26}" width="32" height="26" fill="#556270" stroke="#9aa5b1"/>`;
  s += `<path d="M${shx + shw / 2 - 10} ${ytop - shh} L${shx + 8} ${ytop - 6} L${shx + shw - 8} ${ytop - 6} L${shx + shw / 2 + 10} ${ytop - shh} Z" fill="#f2c14e" opacity=".25"/>`;
  const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 70; i++) { const fx = rnd(i); const fy = rnd(i + 101); s += `<circle cx="${shx + shw / 2 + (fx - 0.5) * shw * 0.9 * fy}" cy="${ytop - shh + fy * shh}" r="${1 + rnd(i + 207) * 1.6}" fill="${fy > 0.4 ? "#ffb347" : "#c9c9c9"}" opacity=".8"/>`; }
  // tap holes
  const mty = yb - g.matte_taphole_m * sc, sty = yb - g.slag_taphole_m * sc;
  s += `<circle cx="${x0 + L + t(R.matte_walls) / 2}" cy="${mty}" r="5" fill="${r?.matte_tap_open ? "#ffd27a" : "#333"}" stroke="#fff"/>`;
  s += `<circle cx="${x0 - t(R.matte_walls) / 2}" cy="${sty}" r="5" fill="${r?.slag_tap_open ? "#ffb08a" : "#333"}" stroke="#fff"/>`;
  if (r?.matte_tap_open) s += `<path d="M${x0 + L + t(R.matte_walls)} ${mty} q30 10 40 70" stroke="#ffb347" stroke-width="5" fill="none"/>`;
  if (r?.slag_tap_open) s += `<path d="M${x0 - t(R.matte_walls)} ${sty} q-30 10 -40 70" stroke="#c0704a" stroke-width="5" fill="none"/>`;
  // labels
  const lbl = (x, y, txt, c = "#e6edf3", a = "middle", fs = 12) => `<text x="${x}" y="${y}" fill="${c}" font-size="${fs}" text-anchor="${a}">${txt}</text>`;
  s += lbl(shx + shw / 2, ytop - shh - 34, "concentrate burner + process gas");
  s += lbl(shx + shw / 2, ytop - shh / 2, "REACTION SHAFT", "#f2c14e");
  s += lbl(shx + shw / 2, ytop - shh / 2 + 16, `${T("T_shaft_exit_C", k.T_gas_furnace_C)} °C exit`, "#cfd8e1", "middle", 11);
  s += lbl(upx + upw / 2, ytop - uph / 2, "UPTAKE", "#7fb3d5");
  s += lbl(upx + upw / 2, ytop - uph / 2 + 16, `${T("T_uptake_exit_C", k.T_uptake_exit_C)} °C → WHB`, "#cfd8e1", "middle", 11);
  s += lbl(x0 + L * 0.55, ytop + 22, `SETTLER GAS SPACE  ${T("T_gas_settler_C", k.T_gas_furnace_C)} °C`, "#e6edf3");
  s += lbl(x0 + L * 0.55, yb - (hm + hs / 2) * sc + 4, `SLAG ${fmt(hs, 2)} m · ${T("T_slag_C", k.T_slag_C)} °C`, "#fff", "middle", 11);
  s += lbl(x0 + L * 0.55, yb - (hm / 2) * sc + 4, `MATTE ${fmt(hm, 2)} m · ${T("T_matte_C", k.T_matte_C)} °C`, "#1a0e05", "middle", 11);
  s += lbl(x0 + L / 2, yb + t(R.hearth) + 16, "HEARTH (magnesia-chrome / fireclay / castable / shell)", "#9aa5b1", "middle", 11);
  s += lbl(x0 + L + t(R.matte_walls) + 8, mty + 4, "matte tap-hole", "#d08a45", "start", 11);
  s += lbl(x0 - t(R.matte_walls) - 8, sty + 4, "slag tap-hole", "#c0704a", "end", 11);
  // dimensions
  const dim = (xa, ya, xb, yb2, txt) => `<line x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb2}" stroke="#4aa3ff" stroke-width="1" marker-start="url(#dA)" marker-end="url(#dA)"/>${lbl((xa + xb) / 2 + (xa === xb ? 12 : 0), (ya + yb2) / 2 - 4, txt, "#4aa3ff", xa === xb ? "start" : "middle", 11)}`;
  s += `<defs><marker id="dA" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><circle cx="3" cy="3" r="2" fill="#4aa3ff"/></marker></defs>`;
  s += dim(x0, yb + 40, x0 + L, yb + 40, `settler length ${fmt(g.settler_length_m, 1)} m (width ${fmt(g.settler_width_m, 1)} m)`);
  s += dim(shx, ytop - shh - 50, shx + shw, ytop - shh - 50, `Ø ${fmt(g.shaft_diameter_m, 1)} m`);
  s += dim(shx - 30, ytop - shh, shx - 30, ytop, `${fmt(g.shaft_height_m, 1)} m`);
  s += dim(x0 + L + 50, ytop, x0 + L + 50, yb, `${fmt(g.settler_height_m, 1)} m`);
  s += dim(upx, ytop - uph - 12, upx + upw, ytop - uph - 12, `Ø ${fmt(g.uptake_diameter_m, 1)} m · H ${fmt(g.uptake_height_m, 1)} m`);
  s += lbl(20, 712, `${esc(g.preset)} · design ${fmt(g.design_dry_feed_tph, 0)} t/h dry concentrate · refractory drawn ×${RT}`, "#8d9aa7", "start", 11);
  return s;
}
