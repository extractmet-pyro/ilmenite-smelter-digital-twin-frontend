// Hollow graphite electrode (DC cathode) or transferred plasma torch, positioned from computed arc length / wear.
import * as THREE from 'three';

export function buildElectrode(group, d, clip) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.6, metalness: 0.2, clippingPlanes: clip, clipIntersection: true });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, 1, 32, 1, false), mat);
  col.userData = { pick: true, name: 'Graphite electrode (cathode)' };
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.12, d * 0.12, 1.01, 16), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(d / 2, d * 0.35, 32), new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff5a00, emissiveIntensity: 0.8 }));
  tip.rotation.x = Math.PI; tip.userData = { pick: true, name: 'Electrode tip (arc attachment)' };
  const clamp = new THREE.Mesh(new THREE.TorusGeometry(d * 0.62, 0.06, 10, 32), new THREE.MeshStandardMaterial({ color: 0x9aa4b1, metalness: 0.7, roughness: 0.3 }));
  clamp.rotation.x = Math.PI / 2; clamp.userData = { pick: true, name: 'Electrode clamp (water cooled)' };
  group.add(col, bore, tip, clamp);
  return {
    col, tip, clamp,
    update(tipY, topY, torch = false) {
      const len = Math.max(topY - tipY, 0.2);
      col.scale.y = len; col.position.y = tipY + len / 2; bore.scale.y = len; bore.position.y = col.position.y;
      tip.position.y = tipY - d * 0.12; clamp.position.y = topY - 0.6;
      col.material.color.set(torch ? 0x5b7aa8 : 0x4b5563);
      col.userData.name = torch ? 'Transferred plasma torch' : 'Hollow graphite electrode (cathode, feed through bore)';
    },
  };
}
