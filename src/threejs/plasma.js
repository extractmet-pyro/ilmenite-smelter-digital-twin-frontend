// Arc / plasma column - ILLUSTRATIVE animation; length and power are the computed values.
import * as THREE from 'three';

export function buildArc(group) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1, 20, 1, true), mat);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x4fb6ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 1, 20, 1, true), glowMat);
  const light = new THREE.PointLight(0x9fdcff, 6, 9, 1.6);
  core.userData = { pick: true, name: 'DC arc column (illustrative animation)' };
  group.add(core, glow, light);
  let L = 0.5, on = true;
  return {
    update(tipY, slagY, len_m, powerMW) {
      L = Math.max(len_m, 0.02); on = powerMW > 0.1;
      const mid = slagY + L / 2;
      [core, glow].forEach((m) => { m.scale.y = L; m.position.y = mid; m.visible = on; });
      light.position.y = slagY + 0.15; light.intensity = on ? 2 + powerMW / 6 : 0;
    },
    tick(dt, t) { if (!on) return; const f = 0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 11.3); core.material.opacity = 0.65 + 0.3 * f; glow.scale.x = glow.scale.z = 0.9 + 0.2 * f; },
  };
}
