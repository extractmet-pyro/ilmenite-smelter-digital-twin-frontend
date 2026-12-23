import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { esc, fmt } from "../lib/format.js";
import { store } from "../lib/store.js";
import { waitSteady, kpi, table } from "./ui.js";

let cleanup = null;
const FIELDS = [["shaft_diameter_m", "Shaft diameter (m)"], ["shaft_height_m", "Shaft height (m)"], ["settler_length_m", "Settler length (m)"],
  ["settler_width_m", "Settler width (m)"], ["settler_height_m", "Settler inner height (m)"], ["uptake_diameter_m", "Uptake diameter (m)"],
  ["uptake_height_m", "Uptake height (m)"], ["matte_depth_m", "Design matte depth (m)"], ["slag_depth_m", "Design slag depth (m)"],
  ["matte_taphole_m", "Matte tap-hole height (m)"], ["slag_taphole_m", "Slag tap-hole height (m)"]];

function tempColor(tC) { // 900..1700 °C ramp
  const f = Math.max(0, Math.min(1, (tC - 900) / 800));
  const stops = [[0.17, 0.30, 0.49], [0.25, 0.65, 0.84], [0.95, 0.76, 0.31], [0.95, 0.39, 0.10], [0.75, 0.22, 0.17]];
  const i = Math.min(3, Math.floor(f * 4)); const u = f * 4 - i;
  const c = stops[i].map((a, j) => a + (stops[i + 1][j] - a) * u);
  return new THREE.Color(c[0], c[1], c[2]);
}

export default {
  title: "3D furnace", icon: "◭",
  async mount(el, ctx) {
    const ss = await waitSteady(ctx);
    store.presets = store.presets || await ctx.api("/api/v1/geometry/presets");
    const g0 = (store.lastGeomResult || ss).geometry;
    el.innerHTML = `<h1>3D furnace — cutaway, live state and capacity configurator</h1>
      <p class="sub">Interactive cutaway of the reaction shaft (particle cloud coloured by temperature), settler with matte and slag
      layers at their live heights, gas space, uptake and tap streams. Drag to orbit, wheel to zoom; use the section slider to cut
      the shell. Select a capacity preset or edit dimensions and re-solve the first-principles steady state.</p>
      <div class="grid g3">
        <div class="card span2"><div class="three-wrap" id="w3"><div class="three-ctl">
          <button class="btn small" id="b-pause">Pause animation</button><button class="btn small" id="b-reset">Reset view</button>
          <label class="small muted" style="background:#0d1218;padding:3px 6px;border-radius:4px">section <input type="range" id="b-cut" min="-1" max="1" step="0.02" value="0.0" style="width:120px"></label>
          <label class="small muted" style="background:#0d1218;padding:3px 6px;border-radius:4px"><input type="checkbox" id="b-shell" checked> refractory shell</label></div></div>
          <div class="row small muted" style="margin-top:6px">900 °C <div class="legend-bar" style="width:220px"></div> 1700 °C · particle/gas temperature scale</div></div>
        <div class="card"><h2>Geometry & capacity</h2>
          <div class="row"><select id="g-preset">${Object.entries(store.presets).map(([k, v]) => `<option value="${k}" ${v.preset === g0.preset ? "selected" : ""}>${esc(v.preset)}</option>`).join("")}</select>
          <button class="btn small" id="g-load">Load preset</button></div>
          <div class="form" style="grid-template-columns:1fr 1fr;margin-top:8px" id="g-form">${FIELDS.map(([k, l]) => `<label>${l}<input data-k="${k}" type="number" step="0.05" value="${g0[k]}"></label>`).join("")}
          <label>Dry concentrate (t/h)<input id="g-feed" type="number" step="1" value="${ss.input.dry_concentrate_tph}"></label>
          <label>Scale gas/flux with feed<select id="g-scale"><option value="1">yes</option><option value="0">no</option></select></label></div>
          <div class="row" style="margin-top:8px"><button class="btn primary" id="g-solve">Validate & solve steady state</button></div>
          <div id="g-msg" class="small" style="margin-top:6px"></div><div id="g-kpi" class="grid g2" style="margin-top:8px"></div></div>
      </div>`;
    const wrap = el.querySelector("#w3");
    let geom = JSON.parse(JSON.stringify(g0));
    let gl = true;
    try { const c = document.createElement("canvas"); gl = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (_) { gl = false; }
    if (!gl) {
      wrap.innerHTML = '<div class="note">WebGL is not available in this browser — showing the 2D schematic instead.</div><p><a href="#/schematic">Open the 2D schematic →</a></p>';
      return;
    }
    const W = wrap.clientWidth, H = wrap.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.localClippingEnabled = true;
    wrap.appendChild(renderer.domElement);
    const lr = new CSS2DRenderer(); lr.setSize(W, H); lr.domElement.style.position = "absolute"; lr.domElement.style.top = "0"; lr.domElement.style.pointerEvents = "none";
    wrap.appendChild(lr.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 500);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a1008, 0.75));
    const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(20, 40, 30); scene.add(dl);
    const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    let grp = null, parts = null, partData = [], matteMesh, slagMesh, labels = [], streams = {}, glow;
    let paused = false;

    function build() {
      if (grp) { scene.remove(grp); grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); labels.forEach((l) => l.element.remove()); }
      labels = []; grp = new THREE.Group(); scene.add(grp);
      const g = geom, Ls = g.settler_length_m, Ws = g.settler_width_m, Hs = g.settler_height_m;
      const tW = 0.6; // shell thickness (visual)
      const shellMat = new THREE.MeshStandardMaterial({ color: 0x8a3f2a, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, clippingPlanes: [clip] });
      const shell = new THREE.Mesh(new THREE.BoxGeometry(Ls + 2 * tW, Hs + 2 * tW, Ws + 2 * tW), shellMat);
      shell.position.set(Ls / 2, Hs / 2, 0); shell.name = "shell"; grp.add(shell);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry), new THREE.LineBasicMaterial({ color: 0x9aa5b1 }));
      edges.position.copy(shell.position); grp.add(edges);
      matteMesh = new THREE.Mesh(new THREE.BoxGeometry(Ls, 1, Ws), new THREE.MeshStandardMaterial({ color: 0xd08a45, emissive: 0x6a3510, roughness: 0.4, metalness: 0.3 }));
      slagMesh = new THREE.Mesh(new THREE.BoxGeometry(Ls, 1, Ws), new THREE.MeshStandardMaterial({ color: 0x8a5a3c, emissive: 0x3a1a0a, roughness: 0.7, transparent: true, opacity: 0.92 }));
      grp.add(matteMesh); grp.add(slagMesh);
      const sx = 0.18 * Ls + g.shaft_diameter_m / 2;
      const shaftMat = new THREE.MeshStandardMaterial({ color: 0x8a3f2a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, clippingPlanes: [clip] });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(g.shaft_diameter_m / 2 + 0.4, g.shaft_diameter_m / 2 + 0.4, g.shaft_height_m, 40, 1, true), shaftMat);
      shaft.position.set(sx, Hs + g.shaft_height_m / 2, 0); shaft.name = "shell"; grp.add(shaft);
      glow = new THREE.Mesh(new THREE.CylinderGeometry(g.shaft_diameter_m * 0.42, g.shaft_diameter_m * 0.12, g.shaft_height_m * 0.95, 32, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xf2a65a, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
      glow.position.set(sx, Hs + g.shaft_height_m / 2, 0); grp.add(glow);
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 1.4, 20), new THREE.MeshStandardMaterial({ color: 0x6b7785, metalness: 0.6 }));
      burner.position.set(sx, Hs + g.shaft_height_m + 0.7, 0); grp.add(burner);
      const ux = Ls - g.uptake_diameter_m / 2 - 0.03 * Ls;
      const up = new THREE.Mesh(new THREE.CylinderGeometry(g.uptake_diameter_m / 2 + 0.4, g.uptake_diameter_m / 2 + 0.4, g.uptake_height_m, 36, 1, true), shaftMat.clone());
      up.position.set(ux, Hs + g.uptake_height_m / 2, 0); up.name = "shell"; grp.add(up);
      const whb = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 5), new THREE.MeshStandardMaterial({ color: 0x3b4b5a, transparent: true, opacity: 0.7 }));
      whb.position.set(ux + 6.5, Hs + g.uptake_height_m - 1.5, 0); grp.add(whb);
      const duct = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x55606b }));
      duct.position.set(ux + 2.8, Hs + g.uptake_height_m - 1.2, 0); grp.add(duct);
      // particles (instanced)
      const N = 900;
      parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
      partData = [];
      const m = new THREE.Matrix4();
      for (let i = 0; i < N; i++) {
        partData.push({ y: Math.random(), a: Math.random() * Math.PI * 2, r: Math.random(), v: 0.15 + Math.random() * 0.25 });
        m.makeTranslation(0, 0, 0); parts.setMatrixAt(i, m); parts.setColorAt(i, new THREE.Color(1, 1, 1));
      }
      parts.userData = { sx, base: Hs, h: g.shaft_height_m, rad: g.shaft_diameter_m / 2 };
      grp.add(parts);
      // tap streams
      const mkStream = (color) => new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3, 10), new THREE.MeshBasicMaterial({ color }));
      streams.matte = mkStream(0xffb347); streams.matte.position.set(Ls + tW + 0.3, g.matte_taphole_m - 1.4, 0); grp.add(streams.matte);
      streams.slag = mkStream(0xc0704a); streams.slag.position.set(-tW - 0.3, g.slag_taphole_m - 1.4, 0); grp.add(streams.slag);
      const label = (txt, x, y, z) => { const d = document.createElement("div"); d.className = "lbl3d"; d.innerHTML = txt; const o = new CSS2DObject(d); o.position.set(x, y, z); grp.add(o); labels.push(o); return d; };
      grp.userData.lbl = {
        shaft: label("Reaction shaft", sx, Hs + g.shaft_height_m * 0.6, g.shaft_diameter_m / 2 + 1),
        settler: label("Settler gas", Ls * 0.55, Hs - 0.4, Ws / 2 + 0.8),
        slag: label("Slag", Ls * 0.75, 1, Ws / 2 + 0.8), matte: label("Matte", Ls * 0.35, 0.3, Ws / 2 + 0.8),
        uptake: label("Uptake", ux, Hs + g.uptake_height_m * 0.6, g.uptake_diameter_m / 2 + 1),
        whb: label("→ Waste-heat boiler", ux + 6.5, Hs + g.uptake_height_m + 1.5, 0),
        burner: label("Concentrate burner", sx, Hs + g.shaft_height_m + 2, 0),
      };
      resetView();
      update();
    }
    function resetView() {
      const g = geom;
      camera.position.set(g.settler_length_m * 0.15, g.settler_height_m + g.uptake_height_m * 1.25, g.settler_length_m * 1.55);
      controls.target.set(g.settler_length_m / 2 + 2, g.settler_height_m + g.uptake_height_m * 0.25, 0); controls.update();
    }
    function update() {
      const r = store.latest(); const k = (store.lastGeomResult || ss).kpis; const g = geom;
      const hm = r ? r.h_matte_m : g.matte_depth_m, hs = r ? r.h_slag_m : g.slag_depth_m;
      matteMesh.scale.y = Math.max(hm, 0.01); matteMesh.position.set(g.settler_length_m / 2, hm / 2, 0);
      slagMesh.scale.y = Math.max(hs, 0.01); slagMesh.position.set(g.settler_length_m / 2, hm + hs / 2, 0);
      streams.matte.visible = !!(r && r.matte_tap_open); streams.slag.visible = !!(r && r.slag_tap_open);
      const L = grp.userData.lbl;
      const v = (a, b) => (r && r[a] != null ? r[a] : b);
      L.shaft.innerHTML = `Reaction shaft · exit ${fmt(v("T_shaft_exit_C", k.T_gas_furnace_C), 0)} °C · η<sub>O₂</sub> ${fmt(100 * (r ? r.shaft_eta_O2 : (store.lastGeomResult || ss).shaft.eta_O2_shaft), 1)} %`;
      L.settler.innerHTML = `Gas space ${fmt(v("T_gas_settler_C", k.T_gas_furnace_C), 0)} °C · SO₂ ${fmt(v("SO2_dry_vol_pct", k.SO2_dry_vol_pct), 1)} %`;
      L.slag.innerHTML = `Slag ${fmt(hs, 2)} m · ${fmt(v("T_slag_C", k.T_slag_C), 0)} °C · Cu ${fmt(v("slag_Cu_wt", k.slag_Cu_total_wt), 2)} %`;
      L.matte.innerHTML = `Matte ${fmt(hm, 2)} m · ${fmt(v("T_matte_C", k.T_matte_C), 0)} °C · ${fmt(v("matte_Cu_wt", k.matte_grade_Cu_wt), 1)} % Cu`;
      L.uptake.innerHTML = `Uptake exit ${fmt(v("T_uptake_exit_C", k.T_uptake_exit_C), 0)} °C`;
      L.whb.innerHTML = `→ WHB · ${fmt(v("offgas_wet_Nm3h", k.offgas_wet_Nm3h), 0)} Nm³/h`;
      slagMesh.material.emissive = tempColor(v("T_slag_C", k.T_slag_C)).multiplyScalar(0.25);
      matteMesh.material.emissive = tempColor(v("T_matte_C", k.T_matte_C)).multiplyScalar(0.3);
      glow.material.color = tempColor(v("T_shaft_exit_C", k.T_gas_furnace_C) + 150);
    }
    const sh = (store.lastGeomResult || ss).shaft;
    const tpMax = Math.max(...sh.peak_T_p_K) - 273.15;
    let raf, last = performance.now();
    const mtx = new THREE.Matrix4();
    function animate(now) {
      raf = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (!paused && parts) {
        const u = parts.userData;
        for (let i = 0; i < partData.length; i++) {
          const p = partData[i];
          p.y += p.v * dt; if (p.y > 1) { p.y = 0; p.a = Math.random() * Math.PI * 2; p.r = Math.random(); }
          const spread = 0.15 + 0.75 * p.y;
          const rr = u.rad * spread * Math.sqrt(p.r);
          mtx.makeTranslation(u.sx + rr * Math.cos(p.a), u.base + u.h * (1 - p.y), rr * Math.sin(p.a));
          parts.setMatrixAt(i, mtx);
          const tC = 60 + (tpMax - 60) * Math.min(1, p.y * 2.2) - (p.y > 0.6 ? (p.y - 0.6) * 300 : 0);
          parts.setColorAt(i, tempColor(tC));
        }
        parts.instanceMatrix.needsUpdate = true; if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
      }
      controls.update();
      renderer.render(scene, camera); lr.render(scene, camera);
    }
    build(); raf = requestAnimationFrame(animate);
    el.querySelector("#b-pause").onclick = (e) => { paused = !paused; e.target.textContent = paused ? "Resume animation" : "Pause animation"; };
    el.querySelector("#b-reset").onclick = resetView;
    el.querySelector("#b-cut").oninput = (e) => { clip.constant = parseFloat(e.target.value) * (geom.settler_width_m / 2 + 1) + 0.0001; };
    clip.constant = geom.settler_width_m / 2 + 1;
    el.querySelector("#b-cut").value = 1;
    el.querySelector("#b-shell").onchange = (e) => grp.traverse((o) => { if (o.name === "shell") o.visible = e.target.checked; });
    el.querySelector("#g-load").onclick = () => {
      const p = store.presets[el.querySelector("#g-preset").value];
      FIELDS.forEach(([k]) => { el.querySelector(`[data-k="${k}"]`).value = p[k]; });
      el.querySelector("#g-feed").value = p.design_dry_feed_tph;
    };
    el.querySelector("#g-solve").onclick = async () => {
      const pk = el.querySelector("#g-preset").value;
      const g = JSON.parse(JSON.stringify(store.presets[pk]));
      delete g.derived;
      FIELDS.forEach(([k]) => { g[k] = parseFloat(el.querySelector(`[data-k="${k}"]`).value); });
      const msg = el.querySelector("#g-msg");
      try {
        const v = await ctx.api("/api/v1/geometry/validate", { method: "POST", body: g });
        if (v.errors.length) { msg.innerHTML = `<span class="alarm-t">${v.errors.map(esc).join("<br>")}</span>`; return; }
        const feed = parseFloat(el.querySelector("#g-feed").value);
        const f = el.querySelector("#g-scale").value === "1" ? feed / 100 : 1;
        msg.textContent = "Solving…";
        const r = await ctx.api("/api/v1/steady-state/solve", { method: "POST", body: { preset: pk, geometry: g, dry_concentrate_tph: feed,
          oxygen_stream_Nm3h: 14100 * f, air_stream_Nm3h: 18000 * f, flux_tph: 10.5 * f, recycle_dry_tph: 6 * f, distribution_air_Nm3h: 1500 * f, leakage_air_Nm3h: 4500 * f, settler_burner_fuel_kgph: 60 * f } });
        store.lastGeomResult = r; geom = r.geometry; build(); store.emit("geometry", r);
        const k = r.kpis;
        msg.innerHTML = `<span class="${r.balances.status === "accepted" ? "ok-t" : "alarm-t"}">balances ${r.balances.status}</span> · ${r.warnings.map(esc).join(" · ")}`;
        el.querySelector("#g-kpi").innerHTML = [kpi("Matte grade", fmt(k.matte_grade_Cu_wt, 2), "%"), kpi("T matte", fmt(k.T_matte_C, 0), "°C"),
          kpi("Slag Cu", fmt(k.slag_Cu_total_wt, 2), "%"), kpi("Heat loss", fmt(k.heat_loss_furnace_MW, 2), "MW"),
          kpi("Slag residence", fmt(k.slag_residence_h, 1), "h"), kpi("Off-gas", fmt(k.offgas_wet_Nm3h, 0), "Nm³/h")].join("");
      } catch (e) { msg.innerHTML = `<span class="alarm-t">${esc(ctx.errMsg(e))}</span>`; }
    };
    const off = store.on("records", update);
    const ro = new ResizeObserver(() => { const w = wrap.clientWidth, h = wrap.clientHeight; renderer.setSize(w, h); lr.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
    ro.observe(wrap);
    cleanup = () => { cancelAnimationFrame(raf); off(); ro.disconnect(); renderer.dispose(); };
  },
  unmount() { if (cleanup) cleanup(); cleanup = null; },
};
