// Separate slag and metal tapholes with launders; tap streams shown while the simulation reports an open tap.
import * as THREE from 'three';

export function buildTapping(group, geo) {
  const { Rout, hSlag, hMetal } = geo;
  const mk = (y, ang, color, name) => {
    const g = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    hole.rotation.z = Math.PI / 2; hole.position.set(Rout + 0.2, y, 0); hole.userData = { pick: true, name };
    const launder = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.35), new THREE.MeshStandardMaterial({ color: 0x5a4a3a }));
    launder.position.set(Rout + 1.2, y - 0.25, 0); launder.rotation.z = -0.18; launder.userData = { pick: true, name: `${name} launder` };
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 10), new THREE.MeshBasicMaterial({ color }));
    stream.position.set(Rout + 2.1, y - 0.9, 0); stream.visible = false;
    g.add(hole, launder, stream); g.rotation.y = -ang; group.add(g);
    return { g, stream };
  };
  const slag = mk(hSlag, 0, 0xff8c1a, 'Slag taphole');
  const metal = mk(hMetal, Math.PI, 0xffe0b0, 'Metal taphole');
  return { update(slagOn, metalOn) { slag.stream.visible = !!slagOn; metal.stream.visible = !!metalOn; },
    tick(dt, t) { [slag, metal].forEach((s) => { if (s.stream.visible) s.stream.scale.x = s.stream.scale.z = 0.85 + 0.15 * Math.sin(t * 20); }); } };
}
