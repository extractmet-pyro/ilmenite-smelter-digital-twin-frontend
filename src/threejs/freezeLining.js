// Zonal freeze lining and refractory as annular-sector prisms (sectors x bands), coloured by computed fields.
import * as THREE from 'three';

export function annularSector(r0, r1, th0, th1, height, seg = 6) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, th0, th1, false);
  s.lineTo(r0 * Math.cos(th1), r0 * Math.sin(th1));
  s.absarc(0, 0, r0, th1, th0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2); // extrude along +y
  return g;
}

export function colorScale(v, vmin, vmax, invert = false) {
  let t = Math.min(1, Math.max(0, (v - vmin) / Math.max(vmax - vmin, 1e-9)));
  if (invert) t = 1 - t;
  const c = new THREE.Color(); c.setHSL(0.66 * (1 - t), 0.85, 0.5); return c; // blue -> red
}

export function buildZones(group, geo, clip, { kind = 'lining' } = {}) {
  const meshes = [];
  const { R, edges, ns } = geo;
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < edges.length - 1; j++) {
      const th0 = (i / ns) * Math.PI * 2, th1 = ((i + 1) / ns) * Math.PI * 2 - 0.004;
      const mat = new THREE.MeshStandardMaterial({ color: kind === 'lining' ? 0x8e7cc3 : 0xb07a5a, roughness: 0.85, metalness: 0.05,
        clippingPlanes: clip, clipIntersection: true, side: THREE.DoubleSide, transparent: kind !== 'lining', opacity: 1 });
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      m.position.y = edges[j];
      m.userData = { pick: true, kind, sector: i, band: j, th0, th1, h: edges[j + 1] - edges[j] };
      group.add(m); meshes.push(m);
    }
  }
  return meshes;
}

export function updateZones(meshes, lining, R, mode, kind) {
  const d = lining.delta_m, Lr = lining.refractory_thickness_m, T = lining.T_refractory_C, q = lining.q_hotface_W_m2;
  meshes.forEach((m) => {
    const { sector: i, band: j, th0, th1, h } = m.userData;
    const delta = d[i][j], lr = Lr[i][j];
    const r0 = kind === 'lining' ? Math.max(R - delta, R - 0.6) : R; const r1 = kind === 'lining' ? R : R + lr;
    if (kind === 'lining' && delta < 0.004) { m.visible = false; } else {
      m.visible = true; m.geometry.dispose(); m.geometry = annularSector(r0, r1, th0, th1, h);
    }
    let c;
    if (mode === 'temperature') c = colorScale(T[i][j], 100, 1200);
    else if (mode === 'flux') c = colorScale(q[i][j], 0, 60000);
    else c = colorScale(delta, 0.0, 0.3, true);
    if (kind === 'lining') m.material.color.copy(c); else if (mode === 'temperature') m.material.color.copy(colorScale(T[i][j], 100, 1200)); else m.material.color.set(0xb07a5a);
    m.userData.values = { delta_mm: delta * 1000, refractory_mm: lr * 1000, T_ref_C: T[i][j], q_hotface_kW_m2: q[i][j] / 1000 };
  });
}
