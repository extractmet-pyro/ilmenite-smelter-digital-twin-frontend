// Scene, camera, controls, lights, picking, frame-rate-limited loop and full disposal.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

export function createScene(container, { fps = 40 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x070b10, 40, 90);
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 400);
  camera.position.set(13, 9, 15);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.6, 0); controls.enableDamping = true; controls.maxDistance = 70; controls.minDistance = 3;
  scene.add(new THREE.HemisphereLight(0xbfd7ff, 0x2a1a10, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(10, 18, 8); scene.add(sun);
  const grid = new THREE.GridHelper(40, 40, 0x2a3a4e, 0x16212e); grid.position.y = -1.3; scene.add(grid);
  const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2();
  const pickables = []; let onPick = null; const tickers = new Set();
  function onClick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(pickables, false).find((i) => i.object.visible && i.object.userData.pick);
    if (hit && onPick) onPick(hit.object, hit.point);
  }
  renderer.domElement.addEventListener('click', onClick);
  const ro = new ResizeObserver(() => { const w = container.clientWidth, hh = container.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh); camera.aspect = w / hh; camera.updateProjectionMatrix(); });
  ro.observe(container);
  let raf = 0; let last = 0; const clock = new THREE.Clock(); const minDt = 1000 / fps;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < minDt) return; last = t;
    const dt = clock.getDelta(); const el = clock.elapsedTime;
    tickers.forEach((f) => f(dt, el)); controls.update(); renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);
  function dispose() {
    cancelAnimationFrame(raf); ro.disconnect(); renderer.domElement.removeEventListener('click', onClick); controls.dispose();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
  }
  return { THREE, renderer, scene, camera, controls, pickables, tickers, setOnPick: (f) => { onPick = f; }, dispose };
}
