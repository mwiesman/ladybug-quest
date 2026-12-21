// The playground: bright, chalky, a bit chaotic.

import * as THREE from 'three';
import { toX, toZ } from './state.js';
import {
  makeLand, rolling, smooth, buildGround, buildGrass, buildFlowers, parkTree, forest, scatter, bushes, AMBER, SUMMER,
  ironFence, trailSign, bench, lampPost, place, box, flat, materials, pixelTexture, ambience, density, SMALL, GRASS, limb, hash
} from './kit.js';

const inYard = (x, z, pad = 0) => Math.hypot(x / (14.6 + pad), (z - 0.4) / (9.4 + pad)) ** 2 < 1; // soft pad
const SAND = { x: toX(462), z: toZ(248) };
const h = (x, z) => rolling(x, z) * smooth(12.5, 17, Math.hypot(x, z * 1.35));
const land = makeLand({
  h,
  paths: [{ w: 0.95, pts: [[0, -26], [0, -13], [0.3, -10], [0, -8]] }],
  keepOut: (x, z) => inYard(x, z, 0.25)
});

const RUBBER = [[190, 138, 110], [181, 129, 101], [198, 147, 119]], BLUE = [[112, 156, 164], [104, 147, 156], [121, 165, 172]], GOLD = [[222, 186, 112], [214, 177, 102], [229, 195, 124]];
const pick = (p, f) => p[f < 0.7 ? 0 : f < 0.88 ? 1 : 2];
function paint(x, z, f) {
  if (!inYard(x, z)) return inYard(x, z, 0.28) ? [168, 160, 144] : null;
  // hopscotch and a chalk sun near the entrance
  const hx = x + 3.4, hz = z + 6.6;
  if (hx > 0 && hx < 1.3 && hz > 0 && hz < 4.2) {
    const row = Math.floor(hz / 0.7), dbl = row % 3 === 2, cx = dbl ? hx % 0.65 : hx - 0.32, w = 0.65;
    if (cx >= 0 && cx <= w && (cx < 0.07 || cx > w - 0.07 || hz % 0.7 < 0.075)) return [244, 236, 220];
  }
  const sx = x - 3.6, sz = z + 4.6, sd = Math.hypot(sx, sz), sa = Math.atan2(sz, sx);
  if (Math.abs(sd - 0.55) < 0.06 || (sd > 0.72 && sd < 1.15 && Math.abs(Math.sin(sa * 5)) < 0.16)) return [248, 226, 140];
  for (const [cx, cz, r, c] of [[-8.6, -3.6, 3.2, BLUE], [9.2, -5.8, 3.0, BLUE], [-5.2, 5.4, 2.4, GOLD], [12, 3.2, 1.7, GOLD], [3.2, 6.6, 1.8, BLUE], [-1, 1.2, 1.2, BLUE]]) if (Math.hypot(x - cx, z - cz) < r) return pick(c, f);
  return pick(RUBBER, f);
}

const steel = (c) => new THREE.MeshLambertMaterial({ color: c });
function pole(a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
  p.position.copy(A).add(B).multiplyScalar(0.5);
  p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  p.castShadow = true;
  return p;
}

function climber() {
  const { planks } = materials(), g = new THREE.Group(), red = steel(0xd9463a), yel = steel(0xf2b93a), blu = steel(0x3b7fb8), grn = steel(0x5a9a52);
  for (const [w, x] of [[1.4, 0], [1.2, -2.3]]) {
    const top = x ? 1.0 : 1.45;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(pole([x + sx * w / 2, 0, sz * w / 2], [x + sx * w / 2, top + (x ? 0.75 : 1.6), sz * w / 2], 0.055, x ? grn : blu));
    g.add(box(w + 0.1, 0.09, w + 0.1, x, top, 0, planks));
    for (const s of x ? [-1] : [-1]) for (let i = 0; i <= 5; i++) g.add(pole([x - w / 2 + (i / 5) * w, top, s * w / 2], [x - w / 2 + (i / 5) * w, top + 0.6, s * w / 2], 0.02, yel));
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.85, 4).rotateY(Math.PI / 4), flat(0xd9463a)); roof.position.y = 3.42; roof.castShadow = true; g.add(roof);
  g.add(pole([0, 3.8, 0], [0, 4.3, 0], 0.02, yel));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24, 6, 1).translate(0.21, 0, 0), new THREE.MeshLambertMaterial({ color: 0xf2b93a, side: THREE.DoubleSide })); flag.position.set(0, 4.15, 0); g.add(flag);
  g.userData.flag = flag;
  // rope bridge
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; g.add(box(0.17, 0.05, 0.85, -1.7 + t * 1.0, 1.0 + 0.45 * t - 0.12 * Math.sin(t * Math.PI), 0, planks)); }
  // slide: a scooped trough swooping toward the camera
  const pts = [[0, 1.5, 0.72], [0, 1.42, 1.05], [0, 0.95, 1.9], [0, 0.42, 2.7], [0, 0.2, 3.25], [0, 0.2, 3.6]].map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts), pos = [], idx = [], P = 24, prof = [[-0.36, 0.24], [-0.33, 0.06], [-0.2, 0], [0.2, 0], [0.33, 0.06], [0.36, 0.24]];
  for (let i = 0; i <= P; i++) { const c = curve.getPointAt(i / P); for (const [x, y] of prof) pos.push(c.x + x, c.y + y, c.z); }
  for (let i = 0; i < P; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j; idx.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const slide = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: 0xf2b93a, side: THREE.DoubleSide })); slide.castShadow = slide.receiveShadow = true;
  g.add(slide, pole([0.3, 0, 2.6], [0.3, 0.45, 2.6], 0.035, red), pole([-0.3, 0, 2.6], [-0.3, 0.45, 2.6], 0.035, red));
  // ladder on the west deck, climbing net arch on the east
  for (let i = 0; i < 4; i++) g.add(pole([-2.95 - (3 - i) * 0.1, 0.18 + i * 0.25, -0.3], [-2.95 - (3 - i) * 0.1, 0.18 + i * 0.25, 0.3], 0.028, red));
  for (const s of [-0.32, 0.32]) g.add(pole([-3.35, 0, s], [-2.9, 1.1, s], 0.035, red));
  for (let i = 0; i < 6; i++) { const a = (i / 5) * Math.PI / 2; const x = 0.7 + Math.cos(a) * 1.1, y = Math.sin(a) * 1.5; g.add(pole([x, y, -0.45], [x, y, 0.45], 0.028, i % 2 ? red : yel)); }
  for (const s of [-0.45, 0.45]) { const c = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; c.push([0.7 + Math.cos(a) * 1.1, Math.sin(a) * 1.5, s]); } for (let i = 0; i < 8; i++) g.add(pole(c[i], c[i + 1], 0.035, blu)); }
  return g;
}

function swings(refs) {
  const g = new THREE.Group(), m = steel(0x3b7fb8), chain = steel(0x9a9ca0);
  g.add(pole([-1.9, 2.3, 0], [1.9, 2.3, 0], 0.06, m));
  for (const s of [-1, 1]) g.add(pole([s * 1.9, 2.3, 0], [s * 2.05, 0, 0.85], 0.055, m), pole([s * 1.9, 2.3, 0], [s * 2.05, 0, -0.85], 0.055, m));
  refs.swings = [-0.85, 0.85].map((x, i) => {
    const p = new THREE.Group(); p.position.set(x, 2.27, 0);
    p.add(pole([-0.24, 0, 0], [-0.24, -1.75, 0], 0.012, chain), pole([0.24, 0, 0], [0.24, -1.75, 0], 0.012, chain), box(0.56, 0.05, 0.22, 0, -1.77, 0, flat(i ? 0x2f3336 : 0xd9463a)));
    g.add(p); return p;
  });
  return g;
}

function sandbox() {
  const { planks } = materials(), g = new THREE.Group(), n = 10, R = 1.75;
  const sandTex = pixelTexture(32, 32, (ctx) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) { ctx.fillStyle = ['#ecd6a0', '#e2c98f', '#f3e0b2'][Math.floor(hash(x, y) * 3)]; ctx.fillRect(x, y, 1, 1); } }, { repeat: true });
  sandTex.repeat.set(2, 2);
  const sg = new THREE.CircleGeometry(R, 24, 0).rotateX(-Math.PI / 2), sand = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: sandTex })); sand.position.y = 0.1; sand.receiveShadow = true; g.add(sand);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = box(2 * R * Math.tan(Math.PI / n) + 0.1, 0.24, 0.2, Math.sin(a) * R, 0.12, Math.cos(a) * R, planks); b.rotation.y = a; g.add(b); }
  const add = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // sandcastle, bucket, spade, ball
  for (const [x, z, k] of [[-0.35, -0.3, 1], [0.05, -0.45, 1.25], [-0.02, -0.1, 0.85]]) { add(new THREE.CylinderGeometry(0.14, 0.19, 0.3 * k, 9), 0xdcbf82, x, 0.1 + 0.15 * k, z); add(new THREE.ConeGeometry(0.15, 0.17, 9), 0xe8cf97, x, 0.18 + 0.3 * k, z); }
  add(new THREE.CylinderGeometry(0.13, 0.095, 0.2, 10, 1, true), 0xe0473c, 0.65, 0.2, 0.3); add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10), 0xe8cf97, 0.65, 0.26, 0.3);
  const spade = add(new THREE.BoxGeometry(0.1, 0.02, 0.16), 0x3b7fb8, 0.25, 0.15, 0.7); spade.rotation.set(0.5, 0.6, 0); add(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 5).rotateX(1.2), 0x3b7fb8, 0.13, 0.22, 0.55);
  const beach = pixelTexture(24, 4, (ctx) => ['#f6efe0', '#e0473c', '#f6efe0', '#3b7fb8', '#f6efe0', '#f2b93a'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * 4, 0, 4, 4); }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), new THREE.MeshLambertMaterial({ map: beach })); ball.position.set(-0.85, 0.3, 0.6); ball.rotation.z = 0.7; ball.castShadow = true; g.add(ball);
  return g;
}

function springRider(color) {
  const g = new THREE.Group(), coil = [];
  for (let i = 0; i <= 40; i++) { const a = i * 0.75; coil.push(new THREE.Vector3(Math.cos(a) * 0.09, i * 0.0095, Math.sin(a) * 0.09)); }
  const s = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 90, 0.018, 5), steel(0x5a5e62)); s.castShadow = true;
  const top = new THREE.Group(); top.position.y = 0.38;
  const m = new THREE.MeshLambertMaterial({ color }), add = (geo, x, y, z, mm = m) => { const p = new THREE.Mesh(geo, mm); p.position.set(x, y, z); p.castShadow = true; top.add(p); };
  // a ladybug, naturally
  add(new THREE.SphereGeometry(0.32, 14, 8, 0, 6.3, 0, 1.6).scale(0.85, 0.75, 1.15), 0, 0.02, 0);
  const blk = new THREE.MeshLambertMaterial({ color: 0x221c1c });
  add(new THREE.SphereGeometry(0.15, 10, 8), 0, 0.14, 0.38, blk);
  for (const [x, y, z] of [[0.17, 0.17, 0.1], [-0.17, 0.17, 0.1], [0.15, 0.18, -0.16], [-0.15, 0.18, -0.16]]) add(new THREE.SphereGeometry(0.055, 7, 5), x, y, z, blk);
  for (const x of [-0.05, 0.05]) add(new THREE.SphereGeometry(0.03, 7, 5), x * 1.3, 0.2, 0.5, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  top.add(pole([-0.22, 0.32, 0.26], [0.22, 0.32, 0.26], 0.018, steel(0xf2b93a)));
  g.add(s, top);
  g.userData.top = top;
  return g;
}

export function buildPlayground() {
  const group = new THREE.Group(), refs = {};
  group.add(...buildGround(land, { grass: GRASS, paint }));
  group.add(buildGrass(land, density(15000), { bounds: [-25, 25, -19, 19] }), buildFlowers(land, SMALL ? 40 : 80, { seed: 57, bounds: [-22, 20, -17, 16] }));

  const frame = climber(); group.add(place(land, frame, toX(150), toZ(140)));
  group.add(place(land, swings(refs), toX(504), toZ(122)), place(land, sandbox(), SAND.x, SAND.z));
  refs.riders = [[552, 288, 0xd8352c, -0.5], [578, 330, 0xe88a2a, -0.9]].map(([x, y, c, ry]) => { const r = springRider(c); group.add(place(land, r, toX(x), toZ(y), ry)); return r; });
  // tricycle left in the middle of everything
  const trike = new THREE.Group(), tr = steel(0xd9463a), tire = steel(0x26262a);
  for (const [x, z, r] of [[0, 0.3, 0.16], [-0.17, -0.22, 0.11], [0.17, -0.22, 0.11]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 6, 16).rotateY(Math.PI / 2), tire); w.position.set(x, r + 0.03, z); w.castShadow = true; trike.add(w); }
  trike.add(pole([0, 0.18, 0.3], [0, 0.52, 0.2], 0.022, tr), pole([0, 0.36, 0.24], [0, 0.2, -0.22], 0.026, tr), pole([-0.17, 0.14, -0.22], [0.17, 0.14, -0.22], 0.02, tr), pole([-0.16, 0.52, 0.18], [0.16, 0.52, 0.18], 0.018, tr), box(0.16, 0.04, 0.18, 0, 0.35, -0.1, flat(0xf2b93a)));
  group.add(place(land, trike, toX(352), toZ(150), 0.9));

  // iron fence round the yard, gate at the north where she comes in
  const N = 30, ring = (i) => { const a = (i / N) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * 15.3, 0.4 + Math.sin(a) * 10.1]; };
  for (let i = 1; i < N - 1; i++) { const a = ring(i), b = ring(i + 1); if (a[1] < 8.2 && b[1] < 8.2) group.add(ironFence(land, a, b)); }
  for (const s of [-1, 1]) { const p = box(0.42, 1.55, 0.42, s * 2.6, h(s * 2.6, -9.6) + 0.72, -9.6, materials().brick); group.add(p, box(0.54, 0.12, 0.54, s * 2.6, h(s * 2.6, -9.6) + 1.55, -9.6, flat(0xd8c69c))); }
  group.add(bench(land, toX(300), toZ(372), 0.0), bench(land, toX(420), toZ(88), -0.05), bench(land, toX(262), toZ(92), 0.1));
  group.add(lampPost(land, toX(238), toZ(68)), lampPost(land, toX(560), toZ(130)), trailSign(land, '↑ PARK', toX(382), toZ(62), -0.15));
  group.add(parkTree(land, 40, 60, 1.25, 6), parkTree(land, 604, 62, 1.3, 11, AMBER), parkTree(land, 178, 26, 1.05, 17), parkTree(land, 470, 22, 1.1, 23));
  group.add(forest(land, scatter(land, [[-46, -4, -27, -15, 20], [4, 46, -27, -15, 20], [-60, 60, -56, -44, 40], [-36, -21, -12, 14, 12], [21, 36, -12, 14, 12], [-62, -44, -40, 30, 14]], 87, 2.4), { palettes: [SUMMER, [0x34562f, 0x648a42, 0xb4c264], AMBER] }));
  group.add(bushes(land, [[90, 26, 1.1], [240, 22, 1], [402, 24, 1], [560, 30, 1.2]]));
  // bunting between the lamps
  const flags = [0xd9463a, 0xf2b93a, 0x3b7fb8, 0x5a9a52, 0xf6efe0];
  const A = [toX(238), 2.6, toZ(68)], B = [toX(560), 2.6, toZ(130)];
  refs.bunting = [];
  for (let i = 1; i < 30; i++) {
    const t = i / 30, f = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 3, 1, true).scale(1, 1, 0.12).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: flags[i % 5], side: THREE.DoubleSide }));
    f.position.set(A[0] + (B[0] - A[0]) * t, A[1] - 0.65 * Math.sin(t * Math.PI) - 0.12, A[2] + (B[2] - A[2]) * t); group.add(f); refs.bunting.push(f);
  }

  const life = ambience(group, land, { seed: 44, butterflies: 2 });
  refs.update = (t) => {
    life(t);
    refs.swings.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.7 + i * 1.1) * (i ? 0.08 : 0.28); });
    refs.riders.forEach((r, i) => { r.userData.top.rotation.x = Math.sin(t * 2.6 + i) * 0.05; });
    refs.bunting.forEach((f, i) => { f.rotation.x = Math.sin(t * 3 + i * 0.7) * 0.25; });
    frame.userData.flag.rotation.y = Math.sin(t * 2.2) * 0.35 - 0.3;
  };
  return {
    group, refs, land,
    obstacles: [
      { x0: 90, x1: 188, y0: 122, y1: 158 }, { x0: 140, x1: 160, y0: 158, y1: 214 },
      { x: 462, y: 248, r: 37 }, { x0: 462, x1: 546, y0: 106, y1: 138 }, { x: 552, y: 288, r: 11 }, { x: 578, y: 330, r: 11 },
      { x0: 282, x1: 318, y0: 362, y1: 382 }, { x0: 402, x1: 438, y0: 78, y1: 98 }, { x0: 244, x1: 280, y0: 82, y1: 102 },
      { x: 238, y: 68, r: 6 }, { x: 560, y: 130, r: 6 }, { x: 352, y: 150, r: 9 }, { x: 268, y: 48, r: 7 }, { x: 372, y: 48, r: 7 },
      { x: 40, y: 60, r: 14 }, { x: 604, y: 62, r: 14 }, { x: 178, y: 26, r: 11 }, { x: 470, y: 22, r: 12 }, { x: 250, y: 320, r: 9 }
    ],
    // outside the fence is out of bounds
    blocked: (x, y) => { const wx = toX(x), wz = toZ(y); return Math.hypot(wx / 15.0, (wz - 0.4) / 9.8) > 1 && !(Math.abs(wx) < 2.2 && wz < 0) && wz < 8.4; }
  };
}
