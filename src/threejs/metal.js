// Liquid iron pool in the hearth.
import * as THREE from 'three';

export function buildMetal(group, clip) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), new THREE.MeshStandardMaterial({ color: 0xd9dee5, emissive: 0xff8a3a, emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.25, clippingPlanes: clip, clipIntersection: true }));
  m.userData = { pick: true, name: 'Liquid pig iron (metal bath)' };
  group.add(m);
  return { mesh: m, update(r, h) { const hh = Math.max(h, 0.01); m.scale.set(r, hh, r); m.position.y = hh / 2; } };
}
