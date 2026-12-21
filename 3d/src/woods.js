// The Woods: the Ravine. Close trees, ferns, a brook, light falling in shafts,
// and something small and red that won't keep still.

import * as THREE from 'three';
import { state, toX, toZ } from './state.js';
import {
  makeLand, rolling, smooth, noise, hash, rng, buildGround, buildGrass, forest, scatter, bushes, DEEP, AMBER,
  trailSign, place, flat, ambience, density, SMALL, treeMaterials, barkMat, limb, boulder, waterSurface, rocks, sway
} from './kit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const brook = (x) => -5.2 + 1.1 * Math.sin(x * 0.32 + 0.6) + 0.12 * x; // z of the stream
const LEVEL = -0.32;
function h(x, z) {
  const d = Math.abs(z - brook(x));
  const y = rolling(x, z) * 1.5 + 0.5 * (noise(x * 0.22 + 3, z * 0.22) - 0.4);
  return y * smooth(0.6, 2.2, d) - 0.75 * smooth(1.15, 0.35, d) + 1.6 * smooth(-10.5, -16, z);
}
const land = makeLand({
  h,
  paths: [
    { w: 0.8, pts: [[0, 26], [0, 13], [0.4, 9.5], [-0.8, 6], [0.8, 3.2], [3.4, 2.2], [6.6, 2.8]] },
    { w: 0.55, pts: [[-0.4, 4.4], [-3.2, 1.6], [-4.2, -1.2], [-3.4, -3.2]] }
  ],
  keepOut: (x, z) => Math.abs(z - brook(x)) < 1.15 || Math.hypot(x - 6.5, z - 3) < 0.9
});

// Trees she has to walk between: seeded, but never on a path or clearing
const CLEAR = [[320, 440, 62], [320, 320, 52], [450, 300, 52], [250, 200, 46], [360, 200, 30]];
const TREES = (() => {
  const r = rng(77), out = [];
  for (let i = 0; i < 400 && out.length < 24; i++) {
    const x = 26 + r() * 588, y = 30 + r() * 350;
    if (CLEAR.some(([cx, cy, cr]) => Math.hypot(cx - x, cy - y) < cr) || land.path(toX(x), toZ(y)) < 1.0 || Math.abs(toZ(y) - brook(toX(x))) < 1.5) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 52)) continue;
    out.push({ x, y, r: 10 });
  }
  return out;
})();

function ferns(count) {
  const parts = [];
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), pos = [];
    const at = (t) => [c * t * 0.42, 0.34 * Math.sin(t * 2.3), s * t * 0.42];
    for (let i = 0; i < 6; i++) { const p = at(i / 6), q = at((i + 1) / 6), w = 0.085 * Math.sin((0.25 + i / 7.5) * Math.PI); for (const k of [-1, 1]) pos.push(...p, q[0], q[1], q[2], p[0] - s * w * k + (q[0] - p[0]) * 0.7, p[1] - 0.02 + (q[1] - p[1]) * 0.7, p[2] + c * w * k + (q[2] - p[2]) * 0.7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); parts.push(g);
  }
  const mat = sway(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 0.05, 'position.y'), m = new THREE.InstancedMesh(mergeGeometries(parts), mat, count);
  const r = rng(8), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  let i = 0;
  for (let g = 0; i < count && g < count * 8; g++) {
    const x = -20 + r() * 40, z = -15 + r() * 29; if (!land.clear(x, z, 0.35) || noise(x * 0.4 + 7, z * 0.4) < 0.42) continue;
    const s = 0.8 + r() * 0.9; M.compose(new THREE.Vector3(x, h(x, z), z), q.setFromAxisAngle(up, r() * 6), new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M); m.setColorAt(i++, c.setHex([0x7d9c40, 0x5f8638, 0x98ac4a][Math.floor(r() * 3)]));
  }
  m.count = i; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

function mushroom(s, cap) {
  const g = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 0.16 * s, 7), flat(0xf4e8d0)); stem.position.y = 0.08 * s;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 12, 6, 0, 6.3, 0, 1.6).scale(1, 0.75, 1), new THREE.MeshLambertMaterial({ color: cap, side: THREE.DoubleSide })); top.position.y = 0.14 * s;
  g.add(stem, top);
  if (cap === 0xd23b30) for (let i = 0; i < 6; i++) { const a = i * 2.4, d = 0.35 + (i % 3) * 0.28, w = new THREE.Mesh(new THREE.SphereGeometry(0.016 * s, 5, 4), flat(0xfff6e4)); w.position.set(Math.cos(a) * 0.115 * s * Math.sin(d), 0.14 * s + 0.09 * s * Math.cos(d), Math.sin(a) * 0.115 * s * Math.sin(d)); g.add(w); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildWoods() {
  const group = new THREE.Group(), refs = {};
  group.add(...buildGround(land, {
    grass: [[112, 124, 58], [128, 134, 62], [96, 108, 52], [150, 128, 66]], dirt: [[150, 116, 78], [134, 100, 66], [166, 132, 90]], farColor: 0x76804a,
    paint: (x, z, f, m) => { const d = Math.abs(z - brook(x)) + (m - 0.5) * 0.4; if (d < 1.0) return f < 0.5 ? [120, 112, 84] : [138, 128, 98]; return f > 0.93 && noise(x, z) > 0.45 ? [[188, 122, 52], [168, 96, 44], [204, 160, 70]][Math.floor(m * 2.99)] : null; } // leaf litter
  }));
  group.add(buildGrass(land, density(8000), { tints: [0x7d9444, 0x8ea24a, 0x6a823c, 0xaab05a], tall: 0.85 }), ferns(SMALL ? 130 : 300));
  group.add(waterSurface(land, -24, 24, -10, -1, LEVEL, { mask: (x, z) => Math.abs(z - brook(x)) < 1.5 }));

  group.add(forest(land, TREES.map((t, i) => [toX(t.x), toZ(t.y), 0.92 + 0.3 * hash(i, 5)]), { palettes: [DEEP, DEEP, AMBER], mix: [0, 1, 1, 0, 2], seed: 14 }));
  group.add(forest(land, scatter(land, [[-24, 24, -19, -13.5, 26], [-40, 40, -30, -20, 40], [-60, 60, -48, -32, 44], [-30, -17.5, -13, 14, 18], [17.5, 30, -13, 14, 18], [-52, -32, -20, 24, 16], [32, 52, -20, 24, 16]], 401, 1.6), { palettes: [DEEP, DEEP, AMBER], mix: [0, 1, 0, 1, 1, 2], size: 1.25 }));
  group.add(bushes(land, [[40, 420, 1.1], [600, 420, 1.1], [120, 330, 0.9], [560, 60, 1.1], [90, 60, 1]]));

  // moss-backed fallen trunk bridging the brook
  treeMaterials();
  const bx = -3.4, bz = brook(bx), fallen = new THREE.Mesh(limb([[bx - 0.5, 0.35, bz + 2.0], [bx, 0.3, bz + 0.5], [bx + 0.3, 0.32, bz - 1.0], [bx + 0.7, 0.75, bz - 3.0]], 0.34, 0.2, 10, 0.25), barkMat); fallen.castShadow = fallen.receiveShadow = true; group.add(fallen);
  for (let i = 0; i < 7; i++) { const t = i / 6, m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 5, 0, 6.3, 0, 1.6).scale(1, 0.45, 1.3), flat(i % 2 ? 0x8aa044 : 0x728c3a)); m.position.set(bx - 0.35 + t * 0.75, 0.6 + 0.1 * t * t, bz + 1.6 - t * 3.6); group.add(m); }
  group.add(rocks(land, [[214, 118, 0.42], [330, 158, 0.38], [420, 120, 0.5], [505, 158, 0.4], [130, 130, 0.5], [585, 150, 0.45], [390, 412, 0.45], [285, 250, 0.32]]));
  const r = rng(29);
  for (const [lx, ly, n, c] of [[290, 352, 4, 0xd23b30], [375, 236, 3, 0xd9a04a], [505, 262, 4, 0xd23b30], [215, 262, 3, 0xe8d8b4], [420, 402, 3, 0xd9a04a], [165, 205, 3, 0xd23b30]]) for (let i = 0; i < n; i++) group.add(place(land, mushroom(0.8 + r() * 0.9, c), toX(lx) + (r() - 0.5) * 0.8, toZ(ly) + (r() - 0.5) * 0.7, r() * 6));

  // leaf pile, with a glint of gold in it
  const pile = new THREE.Group(), leafG = new THREE.CircleGeometry(0.1, 5).scale(0.75, 1.15, 1).rotateX(-Math.PI / 2), cols = [0xd08a34, 0xb8602c, 0xe2b04a, 0x9a7a34].map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  for (let i = 0; i < 70; i++) { const a = i * 2.4, d = Math.sqrt(i / 70) * 0.62, l = new THREE.Mesh(leafG, cols[i % 4]); l.position.set(Math.cos(a) * d, 0.03 + (1 - d / 0.62) * 0.24, Math.sin(a) * d); l.rotation.set((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2); l.castShadow = true; pile.add(l); }
  const coins = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: 0xf6c640, emissive: 0x7a5208 });
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.018, 12), gold); c.position.set((r() - 0.5) * 0.35, 0.24 + i * 0.015, 0.12 + (r() - 0.5) * 0.25); c.rotation.set(r() - 0.3, 0, r() - 0.5); coins.add(c); }
  pile.add(coins); group.add(place(land, pile, toX(450), toZ(300)));
  group.add(trailSign(land, '↓ THE GATE', toX(262), toZ(402), 0.2));

  // light shafts
  const shaft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0.12 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float a; varying vec2 vUv; void main(){ float e = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x); gl_FragColor = vec4(1.0, 0.86, 0.55, a * e * smoothstep(0.0, 0.25, vUv.y) * (1.0 - vUv.y * 0.55)); }' });
  refs.shafts = [[-6, -1.5, 1.6], [-1.5, -3.5, 1.1], [3.4, -0.5, 1.9], [7.6, 1.4, 1.4], [10.5, -3.6, 1.7], [-10.5, 1.8, 1.4], [0.6, 5.4, 1.2]].map(([x, z, w], i) => { const m = shaft.clone(), s = new THREE.Mesh(new THREE.PlaneGeometry(w, 9).translate(0, 4.2, 0), m); s.position.set(x, h(x, z) - 0.1, z); s.rotation.set(0, 0, 0.62); s.userData.p = i * 1.7; s.renderOrder = 5; group.add(s); return s; });

  const life = ambience(group, land, { seed: 71, butterflies: 0, pollen: 46, color: 0xf4ff9a, size: 0.085 });
  const falling = Array.from({ length: 10 }, (_, i) => { const l = new THREE.Mesh(leafG, cols[i % 4]); l.userData = { x: -10 + r() * 20, z: -6 + r() * 14, p: r() }; group.add(l); return l; });
  refs.update = (t) => {
    life(t);
    pile.visible = !state.worldItems.doubloons.collected;
    coins.rotation.y = 0.03 * Math.sin(t * 2); gold.emissive.setHex(Math.sin(t * 2.4) > 0.93 ? 0xe8b030 : 0x7a5208);
    for (const s of refs.shafts) s.material.uniforms.a.value = 0.17 + 0.06 * Math.sin(t * 0.5 + s.userData.p);
    for (const l of falling) { const u = l.userData, k = (t * 0.06 + u.p) % 1, x = u.x + k * 1.6 + Math.sin(t * 1.3 + u.p * 9) * 0.35; l.position.set(x, h(x, u.z) + 0.03 + (1 - Math.min(1, k * 1.2)) * 4.5, u.z); if (k < 0.83) l.rotation.set(t * 1.6 + u.p * 9, t, t * 0.7); }
  };
  void boulder;
  return {
    group, refs, land,
    obstacles: [...TREES, { x: 390, y: 412, r: 10 }, { x: 285, y: 250, r: 7 }],
    blocked: (x, y) => { const wx = toX(x), wz = toZ(y); return wz < brook(wx) + 1.0; } // the brook marks the far edge
  };
}
