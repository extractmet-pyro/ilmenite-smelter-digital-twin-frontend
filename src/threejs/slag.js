// Molten slag bath, foam layer and floating burden raft (levels from computed inventories).
import * as THREE from 'three';

export function buildSlag(group, clip) {
  const slagMat = new THREE.MeshStandardMaterial({ color: 0xf39c3d, emissive: 0xff6a00, emissiveIntensity: 0.55, roughness: 0.35, clippingPlanes: clip, clipIntersection: true });
  const slag = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), slagMat);
  slag.userData = { pick: true, name: 'Molten titania slag bath' };
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), new THREE.MeshStandardMaterial({ color: 0xffb066, transparent: true, opacity: 0.25, clippingPlanes: clip, clipIntersection: true }));
  foam.userData = { pick: true, name: 'Slag foam layer (computed foam height)' };
  const raft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.25, 1, 48), new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 1, clippingPlanes: clip, clipIntersection: true }));
  raft.userData = { pick: true, name: 'Feed / reductant raft (unmelted burden)' };
  group.add(slag, foam, raft);
  return {
    update(r, y0, y1, foamH, burdenTop, cover) {
      const hh = Math.max(y1 - y0, 0.01);
      slag.scale.set(r, hh, r); slag.position.y = y0 + hh / 2;
      foam.visible = foamH > 0.01; foam.scale.set(r, Math.max(foamH, 0.01), r); foam.position.y = y1 + foamH / 2;
      const rr = Math.max(0.3, Math.sqrt(Math.max(cover, 0.02)) * r * 0.85); const bh = Math.max(burdenTop - y1, 0.03);
      raft.scale.set(rr, bh, rr); raft.position.y = y1 + bh / 2; raft.visible = cover > 0.01;
    },
    tick(dt, t) { slag.material.emissiveIntensity = 0.5 + 0.08 * Math.sin(t * 2.1); },
  };
}
