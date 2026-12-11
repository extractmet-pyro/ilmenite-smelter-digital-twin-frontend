// Water-cooled sidewall panels (per sector, water bands), roof panels and manifolds; highlighted by computed duty.
import * as THREE from 'three';
import { annularSector } from './freezeLining.js';

export function buildCooling(group, geo, clip) {
  const panels = [];
  const { R, edges, ns, bandModes, Rout } = geo;
  for (let i = 0; i < ns; i++) {
    const th0 = (i / ns) * Math.PI * 2 + 0.02, th1 = ((i + 1) / ns) * Math.PI * 2 - 0.02;
    const y0 = edges[bandModes.indexOf('water')] ?? edges[1]; const y1 = edges[edges.length - 1];
    const m = new THREE.Mesh(annularSector(Rout + 0.02, Rout + 0.09, th0, th1, y1 - y0), new THREE.MeshStandardMaterial({ color: 0x2f6f9f, metalness: 0.5, roughness: 0.4, clippingPlanes: clip, clipIntersection: true }));
    m.position.y = y0; m.userData = { pick: true, kind: 'panel', sector: i, name: `Sidewall cooling panel SIDEWALL_${String(i + 1).padStart(2, '0')}` };
    group.add(m); panels.push(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(Rout + 0.2, 0.07, 8, 64), new THREE.MeshStandardMaterial({ color: 0x3b82c4, metalness: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = edges[edges.length - 1] - 0.1; ring.userData = { pick: true, name: 'Cooling-water ring main' };
  group.add(ring);
  return {
    panels,
    update(cooling) {
      if (!cooling || !cooling.Q_true_W) return;
      panels.forEach((p, i) => { const q = cooling.Q_true_W[i] || 0; const t = Math.min(1, q / 250000); p.material.color.setHSL(0.58 - 0.58 * t, 0.7, 0.45); p.userData.values = { Q_kW: q / 1000, T_out_C: cooling.T_out_meas_C[i], flow_kg_s: cooling.flow_in_kg_s[i] }; });
    },
  };
}
