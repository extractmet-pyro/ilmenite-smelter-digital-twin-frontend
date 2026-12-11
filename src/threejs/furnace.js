// Procedural DC ilmenite smelter: shell, refractory, freeze lining (zonal), roof, hearth & bottom anode, busbars,
// feed chutes, off-gas duct, electrode/torch, arc, slag, metal, cooling and tapholes. Bound to backend state.
import * as THREE from 'three';
import { buildZones, updateZones } from './freezeLining.js';
import { buildElectrode } from './electrodes.js';
import { buildArc } from './plasma.js';
import { buildSlag } from './slag.js';
import { buildMetal } from './metal.js';
import { buildCooling } from './cooling.js';
import { buildTapping } from './tapping.js';
import { feedAnimator, gasAnimator } from './animation.js';

export function buildFurnace(ctx, cfg) {
  const { scene, pickables, tickers } = ctx;
  const f = cfg.furnace; const R = f.inner_diameter_m / 2; const H = f.wall_height_m; const t_ref = f.refractory.thickness_m;
  const Rout = R + t_ref + f.shell.thickness_m; const edges = f.zone_band_edges_m; const ns = f.n_sectors;
  const clip = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
  const root = new THREE.Group(); scene.add(root);
  const groups = { shell: new THREE.Group(), refr: new THREE.Group(), lining: new THREE.Group(), bath: new THREE.Group(), elec: new THREE.Group(),
    roof: new THREE.Group(), aux: new THREE.Group(), cool: new THREE.Group() };
  Object.values(groups).forEach((g) => root.add(g));
  // shell
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x59636f, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide, clippingPlanes: clip, clipIntersection: true, transparent: true, opacity: 1 });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(Rout, Rout, H + 1.2, 72, 1, true), shellMat);
  shell.position.y = (H + 1.2) / 2 - 1.2; shell.userData = { pick: true, name: 'Steel shell', info: { thickness_m: f.shell.thickness_m, emissivity: f.shell.emissivity } };
  groups.shell.add(shell);
  const hearth = new THREE.Mesh(new THREE.CylinderGeometry(Rout, Rout * 0.92, 1.2, 72), new THREE.MeshStandardMaterial({ color: 0x7b5a45, roughness: 0.9, clippingPlanes: clip, clipIntersection: true }));
  hearth.position.y = -0.6; hearth.userData = { pick: true, name: 'Hearth refractory & conductive bottom', info: { thickness_m: f.hearth.refractory_thickness_m, k_W_mK: f.hearth.k_W_mK } };
  groups.refr.add(hearth);
  // anode pins + busbars
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2; const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xc58b44, metalness: 0.8, roughness: 0.3 }));
    pin.position.set(Math.cos(a) * R * 0.45, -0.7, Math.sin(a) * R * 0.45); pin.userData = { pick: true, name: 'Bottom anode pin (DC return)' }; groups.aux.add(pin);
  }
  const bus = new THREE.Mesh(new THREE.BoxGeometry(Rout * 2.6, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: 0xc58b44, metalness: 0.8, roughness: 0.3 }));
  bus.position.set(0, -1.32, 0); bus.userData = { pick: true, name: 'Anode busbar to rectifier' }; groups.aux.add(bus);
  const rect = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.2), new THREE.MeshStandardMaterial({ color: 0x31475f }));
  rect.position.set(-Rout - 3.2, -0.5, 0); rect.userData = { pick: true, name: 'Transformer-rectifier (DC supply)' }; groups.aux.add(rect);
  const busTop = new THREE.Mesh(new THREE.BoxGeometry(Rout + 3.2, 0.12, 0.3), bus.material);
  busTop.position.set(-Rout / 2 - 1.6, H + 1.3, 0); busTop.userData = { pick: true, name: 'Cathode busbar / flexible to electrode' }; groups.aux.add(busTop);
  // refractory + lining zones
  const geo = { R, edges, ns, bandModes: f.cooling.band_modes, Rout };
  const refr = buildZones(groups.refr, geo, clip, { kind: 'refractory' });
  const lin = buildZones(groups.lining, geo, clip, { kind: 'lining' });
  [...refr, ...lin].forEach((m) => pickables.push(m));
  // roof
  const roof = new THREE.Mesh(new THREE.SphereGeometry(Rout * 1.05, 64, 16, 0, Math.PI * 2, 0, Math.PI / 5), new THREE.MeshStandardMaterial({ color: 0x4f6a85, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide, clippingPlanes: clip, clipIntersection: true, transparent: true, opacity: 1 }));
  roof.position.y = H - Rout * 1.05 * Math.cos(Math.PI / 5); roof.userData = { pick: true, name: 'Water-cooled roof' };
  groups.roof.add(roof);
  // off-gas duct
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.0, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x6b7b8c, side: THREE.DoubleSide }));
  duct.position.set(R * 0.62, H + 1.4, -R * 0.2); duct.userData = { pick: true, name: 'Off-gas duct (to gas cleaning)' }; groups.roof.add(duct);
  const elbow = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.55, 12, 24, Math.PI / 2), duct.material);
  elbow.position.set(R * 0.62 + 1.0, H + 2.9, -R * 0.2); elbow.rotation.z = Math.PI / 2; elbow.userData = duct.userData; groups.roof.add(elbow);
  // feed chutes
  const chutes = [];
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.6; const x = Math.cos(a) * R * 0.55, z = Math.sin(a) * R * 0.55;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0x8c96a3, metalness: 0.5 }));
    c.position.set(x * 1.25, H + 1.0, z * 1.25); c.lookAt(0, H - 1, 0); c.rotateX(Math.PI / 2); c.userData = { pick: true, name: `Feed chute ${k + 1} (ore + reductant)` };
    groups.roof.add(c); chutes.push({ x: x * 1.1, y: H + 0.2, z: z * 1.1, tx: x * 0.25, tz: z * 0.25 });
  }
  chutes.push({ x: 0, y: H + 0.5, z: 0, tx: 0, tz: 0 }); // hollow electrode feed
  const electrode = buildElectrode(groups.elec, f.electrode.diameter_m, clip);
  const arc = buildArc(groups.elec);
  const slag = buildSlag(groups.bath, clip);
  const metal = buildMetal(groups.bath, clip);
  const cooling = buildCooling(groups.cool, geo, clip);
  const taps = buildTapping(groups.aux, { Rout, hSlag: f.slag_taphole_height_m, hMetal: f.metal_taphole_height_m });
  const feed = feedAnimator(groups.aux, chutes);
  const gas = gasAnimator(groups.aux, { y: 1, r: R * 0.6 }, { x: R * 0.62, y: H + 1.6, z: -R * 0.2 });
  [electrode.col, electrode.tip, electrode.clamp, slag, metal].forEach(() => {});
  root.traverse((o) => { if (o.isMesh && o.userData.pick && !pickables.includes(o)) pickables.push(o); });
  tickers.add((dt, t) => { arc.tick(dt, t); slag.tick(dt, t); taps.tick(dt, t); feed.tick(dt, t); gas.tick(dt, t); });

  const api = {
    R, H, Rout, groups, clip, shellMat, roofMat: roof.material, refr, lin, state: null, mode: 'thickness',
    setCutaway(on) { const c = on ? clip : []; root.traverse((o) => { if (o.material && 'clippingPlanes' in o.material) { o.material.clippingPlanes = c; o.material.needsUpdate = true; } }); },
    setOpacity(v) { [shellMat, roof.material].forEach((m) => { m.opacity = v; m.transparent = v < 1; m.depthWrite = v > 0.95; }); refr.forEach((m) => { m.material.opacity = Math.max(v, 0.25); }); },
    setExplode(v) { groups.shell.position.x = v * 3.2; groups.roof.position.y = v * 3.0; groups.cool.position.x = v * 4.2; groups.elec.position.y = v * 4.0; groups.refr.position.x = v * 1.6; groups.lining.position.x = v * 0.8; },
    setMode(m) { this.mode = m; if (this.state) this.update(this.state); },
    update(state) {
      this.state = state; const k = state.kpi; const lv = state.levels; const lining = state.lining;
      const dS = lining.delta_m.flat().reduce((a, b) => a + b, 0) / lining.delta_m.flat().length;
      const rB = Math.max(R - dS, 0.5);
      metal.update(R * 0.98, lv.h_metal_m);
      slag.update(rB, lv.h_metal_m, lv.h_slag_m, Math.min(k.foam_m || 0, 1.0), lv.h_burden_top_m, k.feed_cover);
      const torch = (state.electrical.mode || '').includes('torch'); const sub = (state.electrical.mode || '').includes('submerged');
      const arcL = (k.arc_length_mm || 0) / 1000;
      const tipY = sub ? lv.h_slag_m - (state.electrical.immersion_m || 0.15) : lv.h_slag_m + arcL;
      electrode.update(tipY, H + 0.5 + Math.min(k.electrode_length_m, 4), torch);
      arc.update(tipY, lv.h_slag_m, sub ? 0.05 : arcL, k.P_DC_MW);
      updateZones(lin, lining, R, this.mode, 'lining'); updateZones(refr, lining, R, this.mode, 'refractory');
      cooling.update(state.cooling); taps.update(k.slag_tapping, k.metal_tapping);
      feed.set((k.ore_t_h + k.reductant_t_h) / 27.5, lv.h_burden_top_m); gas.set(Math.max(k.offgas_Nm3_h / 5000, 0.2), lv.h_slag_m + 0.2);
    },
  };
  return api;
}
