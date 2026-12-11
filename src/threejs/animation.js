// Particle animations: feed falling through chutes / hollow electrode and off-gas rising to the duct (rates from state).
import * as THREE from 'three';

export function particles(group, n, color, size) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false }));
  group.add(p); return { p, pos, n };
}

export function feedAnimator(group, chutes) {
  const P = particles(group, 260, 0x3d3530, 0.07); const seeds = Array.from({ length: P.n }, () => Math.random());
  let rate = 1, target = 0.5;
  return { set(r, y) { rate = r; target = y; },
    tick(dt, t) {
      for (let k = 0; k < P.n; k++) {
        const c = chutes[k % chutes.length]; const s = (seeds[k] + t * 0.35 * Math.max(rate, 0.05)) % 1;
        P.pos[3 * k] = c.x * (1 - s) + c.tx * s + (Math.random() - 0.5) * 0.05; P.pos[3 * k + 1] = c.y * (1 - s) + target * s; P.pos[3 * k + 2] = c.z * (1 - s) + c.tz * s + (Math.random() - 0.5) * 0.05;
      }
      P.p.visible = rate > 0.02; P.p.geometry.attributes.position.needsUpdate = true;
    } };
}

export function gasAnimator(group, from, duct) {
  const P = particles(group, 300, 0x9fd9ff, 0.09); const seeds = Array.from({ length: P.n }, () => [Math.random(), Math.random() * 6.28, Math.random()]);
  let speed = 1;
  return { set(v, y0) { speed = v; from.y = y0; },
    tick(dt, t) {
      for (let k = 0; k < P.n; k++) {
        const [s0, a, r] = seeds[k]; const s = (s0 + t * 0.12 * speed) % 1;
        const rr = (1 - s) * r * from.r; const x = rr * Math.cos(a), z = rr * Math.sin(a);
        P.pos[3 * k] = x * (1 - s) + duct.x * s; P.pos[3 * k + 1] = from.y + (duct.y - from.y) * s; P.pos[3 * k + 2] = z * (1 - s) + duct.z * s;
      }
      P.p.geometry.attributes.position.needsUpdate = true;
    } };
}
