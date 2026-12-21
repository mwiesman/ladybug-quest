// The Gate Area: an old iron enclosure around the acorn oak, and the thicket
// where fallen logs block the way into the woods.

import * as THREE from 'three';
import { state, toX, toZ } from './state.js';
import {
  makeLand, rolling, smooth, hash, buildGround, buildGrass, buildFlowers, oakTree, parkTree, forest, scatter, bushes, SUMMER, AMBER, DEEP,
  ironFence, trailSign, bench, lampPost, rocks, place, box, flat, materials, ambience, density, SMALL, GRASS, DIRT, treeMaterials, barkMat, limb, boulder
} from './kit.js';

const OAK = { x: toX(500), z: toZ(80) }, LOGS = { x: toX(300), z: toZ(35) };
const FX = toX(380), FZ = toZ(215), G0 = toX(390), G1 = toX(440);
const h = (x, z) => rolling(x, z) * (0.35 + 0.65 * smooth(2, 5, Math.abs(z - FZ) + Math.max(0, 6 - x) * 0.3)) + 0.25 * Math.exp(-((x - OAK.x) ** 2 + (z - OAK.z) ** 2) / 9)
  + 0.5 * smooth(-10.6, -12.4, z) * smooth(1.6, 3.4, Math.abs(x - LOGS.x));

const land = makeLand({
  h,
  paths: [
    { w: 0.9, pts: [[-44, -2], [-28, 0.6], [-16, 0], [-10, 0.8], [-5, -0.2], [-1.6, -2.6], [-0.8, -6.4], [-1, -10], [-0.6, -14], [0.6, -24]] },
    { w: 0.6, pts: [[-4.4, -0.3], [-0.5, 0.5], [3, 0.5], [4.7, -0.6], [5.2, -2.4], [7.2, -4.6]] }
  ],
  keepOut: (x, z) => Math.hypot(x - OAK.x, z - OAK.z) < 1.7 || (Math.abs(x - LOGS.x) < 2.2 && Math.abs(z - LOGS.z) < 0.7)
});

function acornPile(refs) {
  const g = new THREE.Group(), nut = flat(0xc08a3e), cap = flat(0x6b4424);
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, d = Math.sqrt(i / 34) * 0.42, y = 0.05 + (1 - d / 0.42) * 0.2;
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 5).scale(1, 1.3, 1), nut), c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 3, 0, 6.3, 0, 1.4), cap); c.position.y = 0.012; n.add(c);
    n.position.set(Math.cos(a) * d, y, Math.sin(a) * d); n.rotation.set(i, i * 2, i * 3); n.castShadow = true; g.add(n);
  }
  refs.acorns = g;
  return g;
}

export function buildGate() {
  const group = new THREE.Group(), refs = {}, { iron, brick, ashlar } = materials(), cap = flat(0xd8c69c);
  group.add(...buildGround(land, { grass: GRASS, paint: (x, z, f, m) => (Math.hypot(x - OAK.x, z - OAK.z) < 1.5 + m * 0.9 ? DIRT[f < 0.6 ? 0 : 1] : null) }));
  group.add(buildGrass(land, density(16000)), buildFlowers(land, SMALL ? 40 : 80, { seed: 19 }));

  // brick piers and iron pickets
  const pier = (x, z, k = 1) => { const y = h(x, z), p = box(0.44, 1.5 * k, 0.44, x, y + 0.72 * k, z, brick); group.add(p, box(0.56, 0.12, 0.56, x, y + 1.5 * k, z, cap)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), cap); b.position.set(x, y + 1.7 * k, z); b.castShadow = true; group.add(b); };
  pier(FX, FZ); pier(G1 + 0.22, FZ, 1.1); pier(FX, -6.6); pier(11, FZ); pier(15.6, FZ);
  group.add(ironFence(land, [FX, -13], [FX, -6.8], 1.2), ironFence(land, [FX, -6.4], [FX, FZ - 0.2], 1.2), ironFence(land, [G1 + 0.45, FZ], [10.8, FZ], 1.2), ironFence(land, [11.2, FZ], [15.4, FZ], 1.2), ironFence(land, [15.8, FZ], [22, FZ], 1.2));
  // the gate itself: one leaf, scrolled, with a brass lock
  const gate = new THREE.Group(), W = G1 - G0 - 0.05, y0 = h(G0, FZ);
  for (let i = 0; i <= 10; i++) { const t = i / 10, top = 1.25 + 0.35 * Math.sin(t * Math.PI); gate.add(box(i % 10 ? 0.03 : 0.07, top, i % 10 ? 0.03 : 0.07, t * W, top / 2 + 0.06, 0, iron)); const p = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), iron); p.position.set(t * W, top + 0.1, 0); gate.add(p); }
  for (const y of [0.18, 0.75, 1.15]) gate.add(box(W, 0.05, 0.05, W / 2, y, 0, iron));
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 16), iron); r.position.set(W / 2 + s * 0.3, 0.96, 0); gate.add(r); }
  const brass = flat(0xe0b24a), lock = new THREE.Group(); lock.add(box(0.2, 0.2, 0.1, 0, 0, 0, brass), box(0.035, 0.08, 0.11, 0, -0.02, 0, flat(0x3a2a14))); const sh = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 6, 12, Math.PI), flat(0x9a9ca0)); sh.position.y = 0.1; lock.add(sh); lock.position.set(W - 0.08, 0.78, 0.07); gate.add(lock);
  gate.position.set(G0, y0, FZ); group.add(gate);

  group.add(oakTree(land, OAK.x, OAK.z, 0.86, [0x5a6428, 0xa39a3c, 0xeac862]), place(land, acornPile(refs), toX(515), toZ(112)));

  // fallen logs across the north gap
  treeMaterials();
  const logs = new THREE.Group(), end = new THREE.MeshLambertMaterial({ color: 0xe0b880 });
  for (const [x, y, z, r, len, ry, rz] of [[0, 0.3, 0.25, 0.32, 4.4, 0.05, 0], [0.2, 0.28, -0.4, 0.3, 4.2, -0.08, 0.01], [-0.1, 0.8, -0.05, 0.29, 3.9, 0.12, -0.05], [0.5, 1.15, -0.25, 0.2, 3.0, -0.35, 0.18]]) {
    const L = new THREE.Group(), m = new THREE.Mesh(limb([[-len / 2, 0, 0], [0, 0.03, 0.03], [len / 2, 0, 0]], r, r * 0.88, 10), barkMat); m.castShadow = m.receiveShadow = true; L.add(m);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r * (s < 0 ? 1 : 0.88), 10).rotateY(s * Math.PI / 2), end), e2 = new THREE.Mesh(new THREE.RingGeometry(r * 0.35, r * 0.5, 10).rotateY(s * Math.PI / 2), flat(0xb8874e)); e.position.x = s * len / 2; e2.position.x = s * (len / 2 + 0.005); L.add(e, e2); }
    L.position.set(x, y, z); L.rotation.set(0, ry, rz); logs.add(L);
  }
  for (const [x, s] of [[-1.2, 0.13], [0.7, 0.1], [1.4, 0.12]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 5, 0, 6.3, 0, 1.6).scale(1.4, 0.5, 1), flat(0x7f9a44)); m.position.set(x, 0.6, 0.3); logs.add(m); }
  group.add(place(land, logs, LOGS.x, LOGS.z)); refs.logs = logs;
  // stump and sawn rounds left once they are cleared
  const cleared = new THREE.Group();
  for (const [x, z, r] of [[-1.9, 0.5, 0.28], [-2.3, 0.1, 0.24], [1.9, 0.4, 0.3], [2.3, 0.0, 0.22], [2.0, 0.35, 0.2]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.42, 11), [barkMat, end, end]); c.position.set(x, x === 2.0 ? 0.62 : 0.2, z); c.castShadow = true; cleared.add(c); }
  group.add(place(land, cleared, LOGS.x, LOGS.z)); refs.cleared = cleared;

  // dense thicket either side of the gap
  const thicket = [];
  for (let i = 0; i < 16; i++) { const lx = 12 + i * 39; if (Math.abs(lx - 300) > 62) thicket.push([lx, 14 + 16 * hash(i, 4), 1.1 + 0.5 * hash(i, 2)]); }
  group.add(bushes(land, [...thicket, [205, 172, 1], [555, 300, 1.1], [310, 425, 1], [30, 330, 1.2]]));
  const wall = []; for (let i = 0; i < 26; i++) { const x = -24 + i * 1.9 + hash(i, 1); if (Math.abs(x - LOGS.x) > 2.7) wall.push([x, -13.2 - 2.4 * hash(i, 9), 0.95]); }
  group.add(forest(land, [...wall, ...scatter(land, [[-44, 44, -27, -17, 44], [-60, 60, -56, -44, 34], [-36, -20, -14, 14, 11], [19.5, 36, -12, 14, 14]], 61, 2.2)], { palettes: [DEEP, DEEP, AMBER], mix: [0, 1, 0, 1, 2] }));
  group.add(parkTree(land, 80, 95, 1.2, 8, SUMMER), parkTree(land, 150, 405, 1.05, 15, AMBER), parkTree(land, 575, 372, 1.2, 22));
  group.add(bench(land, toX(238), toZ(196), 0.1), lampPost(land, toX(342), toZ(205)), trailSign(land, 'THE WOODS ↑', toX(225), toZ(70), 0.12), trailSign(land, '← BOATHOUSE', toX(60), toZ(200), 0.12));
  group.add(rocks(land, [[92, 440, 0.5], [120, 150, 0.35], [470, 300, 0.45], [600, 262, 0.35]]));
  // birdbath: where the robin likes to hang about
  const bath = new THREE.Group(); const st = (geo, y, m = flat(0xc8bfaa)) => { const p = new THREE.Mesh(geo, m); p.position.y = y; p.castShadow = p.receiveShadow = true; bath.add(p); };
  st(new THREE.CylinderGeometry(0.22, 0.27, 0.1, 12), 0.05); st(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 10), 0.38); st(new THREE.CylinderGeometry(0.38, 0.14, 0.16, 16), 0.74); st(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 16), 0.82, new THREE.MeshLambertMaterial({ color: 0x8fc0c8 }));
  group.add(place(land, bath, toX(158), toZ(150)));
  void ashlar; void boulder;

  const life = ambience(group, land, { seed: 33 });
  let open = state.gateUnlocked ? 1 : 0;
  refs.update = (t, dt) => {
    life(t);
    if (state.gateUnlocked && open < 1) open = Math.min(1, open + dt * 0.9);
    gate.rotation.y = 1.75 * open * open * (3 - 2 * open); // swings inward, clear of the path
    lock.visible = !state.gateUnlocked;
    logs.visible = !state.logsCleared; cleared.visible = state.logsCleared;
  };
  return {
    group, refs, land,
    obstacles: [
      { x: 500, y: 80, r: 22 }, { x: 80, y: 95, r: 13 }, { x: 150, y: 405, r: 11 }, { x: 575, y: 372, r: 13 },
      { x0: 220, x1: 256, y0: 187, y1: 205 }, { x: 342, y: 205, r: 5 }, { x: 158, y: 150, r: 10 }, { x: 92, y: 440, r: 12 }, { x: 470, y: 300, r: 10 }, { x: 120, y: 150, r: 8 }
    ],
    // thicket along the north edge, open only where the logs lay
    blocked: (x, y) => y < 34 && (x < 262 || x > 342)
  };
}
