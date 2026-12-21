// The Boathouse on the Lullwater: white terra-cotta arches over the lake, a
// rustic footbridge, the Fallkill tumbling in, and the Camperdown Elm.

import * as THREE from 'three';
import { toX, toZ } from './state.js';
import {
  makeLand, rolling, smooth, noise, buildGround, buildGrass, buildFlowers, parkTree, forest, scatter, bushes, SUMMER, AMBER, DEEP,
  ironFence, trailSign, bench, lampPost, place, box, flat, materials, pixelTexture, ambience, density, SMALL, GRASS,
  waterSurface, reeds, lilies, boulder, limb, canopy, treeMaterials, leafMat, barkMat, wind
} from './kit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildDuck, buildTurtle } from './cast.js';

const LEVEL = -0.2, HOUSE = { x: toX(540), z: toZ(190) }, ELM = { x: toX(400), z: toZ(60) }, FALLS = { x: toX(16), z: toZ(248) };
const shore = (x) => 2.35 + 0.22 * Math.sin(x * 0.55) + 0.12 * Math.sin(x * 1.3 + 1); // z where the bank meets the lake

function h(x, z) {
  let y = rolling(x, z) * 0.8;
  y += 0.4 * Math.exp(-((x - ELM.x) ** 2 + (z - ELM.z) ** 2) / 12);
  y += 2.3 * Math.exp(-((x - FALLS.x + 2.6) ** 2 / 7 + (z - FALLS.z + 1.0) ** 2 / 9)); // the falls' crag
  const flat0 = smooth(5.2, 3.2, Math.max(Math.abs(x - HOUSE.x) - 1.2, Math.abs(z - HOUSE.z) * 1.2)); // terrace
  y *= 1 - flat0;
  const s = z - shore(x);
  y *= smooth(0.6, -1.6, s);
  y -= 1.15 * smooth(-0.25, 1.8, s);
  const pool = plunge(x, z); // the falls have cut a basin into the bank
  return y * smooth(0.75, 1.25, pool) - 0.85 * smooth(1.2, 0.6, pool);
}
const plunge = (x, z) => Math.hypot((x + 15.5) / 1.6, (z - 1.95) / 1.25);
const BRIDGE = { x: toX(325), half: 1.35, z0: toZ(280), z1: 17 };
const deckY = (z) => 0.1 + 0.42 * Math.sin(Math.max(0, Math.min(1, (z - BRIDGE.z0) / 9.2)) * Math.PI);
const DOCK = { x0: toX(420), x1: toX(606), z0: toZ(269), z1: toZ(306) };
const walk = (x, z) => {
  if (Math.abs(x - BRIDGE.x) < BRIDGE.half + 0.2 && z > BRIDGE.z0) return Math.max(h(x, z), deckY(z));
  if (x > DOCK.x0 && x < DOCK.x1 && z > DOCK.z0) return 0.12;
  return h(x, z);
};

const land = makeLand({
  h, walk,
  paths: [
    { w: 0.9, pts: [[0.25, 3], [0.6, 1.2], [1.2, -1.4], [2.4, -4.4], [3.6, -6.2], [4.8, -7.0]] },
    { w: 0.85, pts: [[0.4, 1.6], [3.4, 1.0], [6.4, 0.9], [11, 1.0], [17, 0.6], [30, -1]] },
    { w: 0.5, pts: [[0.6, 0.9], [-4, 0.2], [-8, 0.9], [-11.4, 0.6]] }
  ],
  keepOut: (x, z) => z > shore(x) - 0.55 || (Math.abs(x - HOUSE.x) < 4.0 && Math.abs(z - HOUSE.z) < 2.4) || Math.hypot(x - ELM.x, z - ELM.z) < 1.7
    || (x > DOCK.x0 - 0.2 && z > DOCK.z0 - 0.2 && x < DOCK.x1) || Math.hypot(x - FALLS.x, z - FALLS.z) < 1.8
});

function arch(w, spring) { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, spring); s.absarc(0, spring, w, Math.PI, 0, true); s.lineTo(w, 0); s.closePath(); return s; }

// Facade with real openings: arches cut out of an extruded wall
function buildHouse() {
  const g = new THREE.Group();
  const terra = new THREE.MeshLambertMaterial({ map: pixelTexture(32, 32, (ctx) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const seam = y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 8) % 16 === 0, v = seam ? 226 : 244 + ((x * 3 + y * 5) % 4) * 2;
      ctx.fillStyle = `rgb(${v},${v - 6},${v - 20})`; ctx.fillRect(x, y, 1, 1);
    }
  }, { repeat: true }) });
  terra.map.repeat.set(0.7, 0.7);
  const trim = flat(0xfffaf0), dim = flat(0xe2d8c2), dark = new THREE.MeshBasicMaterial({ color: 0x3b2f2a });
  const tile = new THREE.MeshLambertMaterial({ map: pixelTexture(32, 32, (ctx) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const v = 0.72 + 0.28 * Math.sin((x % 4) / 4 * Math.PI) - (y % 5 === 0 ? 0.2 : 0) + ((x * 7 + y * 3) % 5) * 0.015; ctx.fillStyle = `rgb(${204 * v | 0},${104 * v | 0},${70 * v | 0})`; ctx.fillRect(x, y, 1, 1); }
  }, { repeat: true }) });
  const W = 3.5, D = 1.65, H1 = 1.95, H2 = 1.35;
  g.add(box(W * 2 + 0.7, 0.16, D * 2 + 0.9, 0, 0.0, 0.1, dim), box(W * 2 + 0.4, 0.14, D * 2 + 0.55, 0, 0.12, 0.05, trim));
  const base = 0.19;
  const wall = new THREE.Shape(); wall.moveTo(-W, 0); wall.lineTo(W, 0); wall.lineTo(W, H1); wall.lineTo(-W, H1); wall.closePath();
  const bays = [-2.72, -1.36, 0, 1.36, 2.72];
  for (const b of bays) { const s = arch(0.46, 0.92), p = new THREE.Path(); p.setFromPoints(s.getPoints(10).map((v) => new THREE.Vector2(v.x + b, v.y + 0.02))); wall.holes.push(p); }
  const front = new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.26, bevelEnabled: false }), terra);
  front.position.set(0, base, D - 0.26); front.castShadow = front.receiveShadow = true;
  g.add(front, box(0.2, H1, D * 2 - 0.2, -W + 0.1, base + H1 / 2, 0, terra), box(0.2, H1, D * 2 - 0.2, W - 0.1, base + H1 / 2, 0, terra), box(W * 2, H1, 0.16, 0, base + H1 / 2, -D + 0.08, terra));
  // lamplit hall behind the arches
  const hall = pixelTexture(64, 24, (ctx) => {
    const gr = ctx.createLinearGradient(0, 0, 0, 24); gr.addColorStop(0, '#c98a4a'); gr.addColorStop(1, '#5a3a2a'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 24);
    ctx.fillStyle = '#7a5236'; for (let x = 6; x < 64; x += 13) ctx.fillRect(x, 0, 2, 24);
    ctx.fillStyle = '#ffe9a8'; for (let x = 12; x < 64; x += 13) { ctx.fillRect(x, 5, 3, 3); }
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.4, H1), new THREE.MeshBasicMaterial({ map: hall })); back.position.set(0, base + H1 / 2, 0.35); g.add(back);
  // paired engaged columns, keystones, cornice
  for (let i = 0; i < 6; i++) {
    const x = -3.4 + i * 1.36;
    for (const o of i === 0 ? [0.1] : i === 5 ? [-0.1] : [-0.11, 0.11]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.42, 10), trim); c.position.set(x + o, base + 0.76, D + 0.08); c.castShadow = true;
      g.add(c, box(0.21, 0.09, 0.2, x + o, base + 1.5, D + 0.07, trim), box(0.21, 0.08, 0.2, x + o, base + 0.04, D + 0.07, trim));
    }
  }
  for (const b of bays) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.24, 4).rotateY(Math.PI / 4), trim); k.position.set(b, base + 1.45, D + 0.03); g.add(k); }
  const T1 = base + H1;
  g.add(box(W * 2 + 0.2, 0.12, D * 2 + 0.25, 0, T1 - 0.18, 0, trim), box(W * 2 + 0.55, 0.12, D * 2 + 0.6, 0, T1 + 0.03, 0, trim));
  for (let i = 0; i < 30; i++) g.add(box(0.09, 0.08, 0.1, -W - 0.05 + (i / 29) * (W * 2 + 0.1), T1 - 0.07, D + 0.2, dim));
  // balustraded terrace
  const bal = [], rail = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.17), a = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) bal.push(new THREE.CylinderGeometry(0.03, 0.042, 0.26, 6).translate(x0 + (x1 - x0) * i / n, T1 + 0.24, z0 + (z1 - z0) * i / n));
    for (const [y, w] of [[0.41, 0.13], [0.11, 0.12]]) bal.push(new THREE.BoxGeometry(w, 0.06, L + 0.1).rotateY(a).translate((x0 + x1) / 2, T1 + y, (z0 + z1) / 2));
  };
  rail(-W - 0.1, D + 0.12, W + 0.1, D + 0.12); rail(-W - 0.1, D + 0.12, -W - 0.1, -D); rail(W + 0.1, D + 0.12, W + 0.1, -D);
  const bm = new THREE.Mesh(mergeGeometries(bal.map((b) => b.toNonIndexed())), trim); bm.castShadow = true; g.add(bm);
  for (const x of [-W - 0.1, -1.36, 1.36, W + 0.1]) {
    g.add(box(0.2, 0.46, 0.2, x, T1 + 0.27, D + 0.12, trim));
    const urn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), trim); urn.position.set(x, T1 + 0.58, D + 0.12); urn.castShadow = true; g.add(urn);
  }
  // set-back upper hall with tall windows under the red tile roof
  g.add(box(W * 2 - 1.1, H2, D * 2 - 1.3, 0, T1 + H2 / 2 + 0.06, -0.3, terra));
  const glass = new THREE.MeshLambertMaterial({ color: 0x6d8b92, emissive: 0x4a3a20 });
  for (const b of [-2.2, -1.1, 0, 1.1, 2.2]) {
    const wd = new THREE.Mesh(new THREE.ShapeGeometry(arch(0.25, 0.62), 8), glass); wd.position.set(b, T1 + 0.3, D - 0.94); g.add(wd);
    g.add(box(0.03, 0.85, 0.02, b, T1 + 0.72, D - 0.93, trim), box(0.5, 0.03, 0.02, b, T1 + 0.62, D - 0.93, trim), box(0.62, 0.06, 0.1, b, T1 + 0.28, D - 0.92, trim));
  }
  const T2 = T1 + H2 + 0.06, rw = W - 0.25, rd = D - 0.32, rr = 0.95;
  g.add(box(rw * 2 + 0.1, 0.1, rd * 2 + 0.1, 0, T2 + 0.03, -0.3, trim));
  const v = [[-rw, 0, rd], [rw, 0, rd], [rw, 0, -rd], [-rw, 0, -rd], [-rw + 1.4, rr, 0], [rw - 1.4, rr, 0]];
  const faces = [[0, 1, 5], [0, 5, 4], [1, 2, 5], [2, 3, 4], [2, 4, 5], [3, 0, 4]], pos = [], uv = [];
  faces.forEach((f, fi) => f.forEach((i) => { pos.push(...v[i]); uv.push((fi === 2 || fi === 5 ? v[i][2] : v[i][0]) * 1.3, v[i][1] * 1.7); }));
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.computeVertexNormals();
  const roof = new THREE.Mesh(rg, tile); roof.position.set(0, T2 + 0.08, -0.3); roof.castShadow = roof.receiveShadow = true; g.add(roof);
  void dark;
  return g;
}

function buildBridge() {
  const { planks, dark } = materials(), g = new THREE.Group(), n = 34;
  for (let i = 0; i < n; i++) { const z = BRIDGE.z0 + (i / n) * (BRIDGE.z1 - BRIDGE.z0), b = box(BRIDGE.half * 2 + 0.2, 0.08, 0.38, BRIDGE.x, deckY(z) - 0.04, z, planks); b.rotation.y = (i % 3 - 1) * 0.006; g.add(b); }
  // rustic log rails with crossed branches
  const logs = [], add = (a, b, r) => logs.push(limb([a, [(a[0] + b[0]) / 2 + 0.02, (a[1] + b[1]) / 2 + 0.015, (a[2] + b[2]) / 2], b], r, r * 0.85, 6));
  treeMaterials();
  for (const s of [-1, 1]) {
    const x = BRIDGE.x + s * (BRIDGE.half + 0.05), m = 10, at = (i) => BRIDGE.z0 + 0.1 + (i / m) * (BRIDGE.z1 - BRIDGE.z0 - 0.4);
    for (let i = 0; i <= m; i++) {
      const z = at(i), y = deckY(z);
      add([x, y - 1.1, z], [x, y + 0.92, z], 0.065);
      if (i === m) break;
      const z2 = at(i + 1), y2 = deckY(z2);
      add([x, y + 0.82, z], [x, y2 + 0.82, z2], 0.05); add([x, y + 0.2, z], [x, y2 + 0.2, z2], 0.04);
      add([x, y + 0.22, z], [x, y2 + 0.8, z2], 0.03); add([x, y + 0.8, z], [x, y2 + 0.22, z2], 0.03);
    }
  }
  const lm = new THREE.Mesh(mergeGeometries(logs), barkMat); lm.castShadow = lm.receiveShadow = true; g.add(lm);
  void dark;
  return g;
}

function buildDock() {
  const { planks, dark } = materials(), g = new THREE.Group(), n = 26, len = DOCK.x1 - DOCK.x0;
  for (let i = 0; i < n; i++) g.add(box(len / n - 0.02, 0.07, DOCK.z1 - DOCK.z0, DOCK.x0 + (i + 0.5) * len / n, 0.085, (DOCK.z0 + DOCK.z1) / 2, planks));
  for (let i = 0; i < 6; i++) { const x = DOCK.x0 + 0.2 + i * (len - 0.4) / 5; g.add(box(0.16, 1.4, 0.16, x, -0.15, DOCK.z1 - 0.05, dark)); const cap = box(0.2, 0.05, 0.2, x, 0.57, DOCK.z1 - 0.05, flat(0xe9ddc0)); g.add(cap); }
  // a rental rowboat and a life ring
  return g;
}

function rowboat(c) {
  const g = new THREE.Group(), pos = [], idx = [], N = 14, prof = [[-1, 0.3], [-0.85, 0.02], [0, -0.1], [0.85, 0.02], [1, 0.3]];
  for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, w = 0.42 * Math.pow(1 - Math.abs(t) ** 2.6, 0.6); for (const [x, y] of prof) pos.push(x * w, y + 0.13 * t * t, t * 1.15); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const hull = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); hull.castShadow = true;
  const { pale } = materials();
  g.add(hull, box(0.72, 0.04, 0.2, 0, 0.17, 0.3, pale), box(0.72, 0.04, 0.2, 0, 0.17, -0.4, pale));
  for (const s of [-1, 1]) { const o = box(0.03, 0.03, 1.5, s * 0.2, 0.25, 0, pale); o.rotation.y = s * 0.12; g.add(o); }
  return g;
}

function buildFalls(refs) {
  const g = new THREE.Group();
  for (const [x, y, z, s, k] of [[-1.5, 0.5, -1.2, 1.0, 1], [0.1, 0.35, -1.3, 0.95, 2], [1.15, 0.3, -0.75, 0.8, 3], [-1.55, 0.3, -0.6, 0.75, 11], [-1.7, 1.35, -1.6, 0.85, 4], [0.3, 1.35, -1.9, 0.85, 5], [-0.6, 1.75, -2.5, 0.95, 6], [1.5, -0.1, 0.5, 0.5, 7], [-1.6, -0.1, 0.5, 0.6, 8], [0.95, -0.2, 1.5, 0.36, 9], [-1.0, -0.2, 1.7, 0.3, 10]]) {
    const b = boulder(s, k * 13, k % 2 ? 0x928c7e : 0xa39c8a); b.position.set(x, y, z); b.rotation.y = k; g.add(b);
  }
  const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uTime: wind }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); }
      void main(){ vec2 p = floor(vec2(vUv.x * 16.0, vUv.y * 34.0 + uTime * 26.0)); float col = floor(vUv.x * 16.0);
        float s = h(vec2(col, floor((vUv.y * 34.0 + uTime * (20.0 + 14.0 * h(vec2(col, 3.0)))) / 5.0)));
        vec3 c = mix(vec3(0.42, 0.62, 0.66), vec3(0.96, 0.98, 0.94), step(0.42, s) * 0.75 + 0.25 * h(p));
        float e = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x); if (e < 0.5 && s < 0.6) discard; gl_FragColor = vec4(c, 0.93); }` });
  // two tiers of falling water, each curving over its ledge
  const sheet = (w, path) => { const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), geo = new THREE.PlaneGeometry(1, 1, 4, 16), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const q = c.getPointAt(0.5 - p.getY(i)); p.setXYZ(i, q.x + p.getX(i) * w * (1 + (0.5 - p.getY(i)) * 0.25), q.y, q.z + 0.06 * Math.cos(p.getX(i) * 6)); } geo.computeVertexNormals(); return new THREE.Mesh(geo, mat); };
  g.add(sheet(0.85, [[-0.55, 2.45, -2.4], [-0.6, 2.42, -1.6], [-0.62, 1.9, -1.15], [-0.62, 1.05, -1.02]]), sheet(1.1, [[-0.6, 1.1, -1.4], [-0.55, 1.05, -0.7], [-0.45, 0.6, -0.2], [-0.4, -0.4, 0.0]]));
  refs.foam = Array.from({ length: 9 }, (_, i) => { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); f.userData.p = i; g.add(f); return f; });
  const n = 40, sp = new Float32Array(n * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  refs.spray = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.055, transparent: true, opacity: 0.8 })); refs.spray.frustumCulled = false; g.add(refs.spray);
  return g;
}

// Camperdown Elm: a low, knotted trunk under a weeping umbrella of leaves
function buildElm() {
  treeMaterials();
  const wood = [limb([[0, -0.2, 0], [0.18, 0.5, 0.05], [-0.12, 1.0, 0.08], [0.14, 1.5, -0.04], [0, 1.9, 0]], 0.42, 0.24, 12, 0.3)], clumps = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a), r = 1.7 + 0.35 * Math.sin(i * 2.3);
    wood.push(limb([[0, 1.55, 0], [c * 0.5, 2.05 + 0.1 * (i % 2), s * 0.5], [c * r * 0.62 + s * 0.15, 2.15, s * r * 0.62], [c * r, 1.75, s * r], [c * (r + 0.25), 1.15, s * (r + 0.25)]], 0.15, 0.03, 6));
    clumps.push([c * r * 0.6, 2.35, s * r * 0.6, 0.72], [c * r, 1.95, s * r, 0.62], [c * (r + 0.28), 1.4 - 0.1 * (i % 3), s * (r + 0.28), 0.42]);
    if (i % 3) clumps.push([c * (r + 0.32), 0.95, s * (r + 0.32), 0.28]);
  }
  clumps.push([0, 2.6, 0, 0.8]);
  const g = new THREE.Group(), t = new THREE.Mesh(mergeGeometries(wood), barkMat), l = new THREE.Mesh(canopy(clumps, 105, [0x3f6a30, 0x7da044, 0xd2d873], 71, 0.72), leafMat);
  t.castShadow = l.castShadow = t.receiveShadow = l.receiveShadow = true; g.add(t, l);
  return g;
}

export function buildBoathouse() {
  const group = new THREE.Group(), refs = {};
  group.add(...buildGround(land, {
    grass: GRASS, dirt: [[204, 182, 142], [190, 166, 124], [216, 196, 156]],
    paint: (x, z, f, m) => { const s = plunge(x, z) < 1.0 + m * 0.1 ? 1 : z - shore(x) + (m - 0.5) * 0.5; return s > 0.5 ? [92, 100, 72] : s > -0.4 ? (f < 0.6 ? [204, 184, 134] : [186, 164, 114]) : null; }
  }));
  group.add(buildGrass(land, density(13000), { bounds: [-23, 23, -17, 3] }), buildFlowers(land, SMALL ? 40 : 75, { seed: 91, bounds: [-18, 16, -12, 1] }));
  group.add(waterSurface(land, -46, 46, 0.6, 34, LEVEL));
  group.add(place(land, buildHouse(), HOUSE.x, HOUSE.z), buildBridge(), buildDock());
  const boats = [[13.2, 4.0, 0.1, 0x3f6650], [10.6, 4.1, -0.15, 0xb8453a]].map(([x, z, ry, c]) => { const b = rowboat(c); b.position.set(x, LEVEL + 0.1, z); b.rotation.y = Math.PI / 2 + ry; group.add(b); return b; });
  const falls = buildFalls(refs); falls.position.set(FALLS.x, 0, FALLS.z + 1.3); group.add(falls);
  group.add(place(land, buildElm(), ELM.x, ELM.z, 0.3));
  // low iron ring protecting the elm, open at the plaque
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.95, b = ((i + 1) / 14) * Math.PI * 2 + 0.95; if (i > 0) group.add(ironFence(land, [ELM.x + Math.cos(a) * 1.35, ELM.z + Math.sin(a) * 1.35], [ELM.x + Math.cos(b) * 1.35, ELM.z + Math.sin(b) * 1.35], 0.42)); }
  const plaque = new THREE.Group(), brass = pixelTexture(28, 18, (ctx) => { ctx.fillStyle = '#c79a4a'; ctx.fillRect(0, 0, 28, 18); ctx.fillStyle = '#6b4c1e'; ctx.fillRect(4, 3, 20, 2); for (let y = 8; y < 16; y += 3) ctx.fillRect(4, y, 14 + (y % 4) * 2, 1); });
  const br = flat(0x9a7434), face = box(0.52, 0.34, 0.04, 0, 0.72, 0.03, [br, br, br, br, new THREE.MeshLambertMaterial({ map: brass, emissive: 0x2a1c08 }), br]); face.rotation.x = -0.6;
  plaque.add(boulder(0.3, 4), box(0.07, 0.7, 0.07, 0, 0.36, 0, materials().iron), face); group.add(place(land, plaque, toX(418), toZ(90)));

  refs.ducks = [0, 1, 2].map((k) => { const d = buildDuck(k); group.add(d); return d; });
  const log = new THREE.Group(); treeMaterials(); const lg = new THREE.Mesh(limb([[-1.1, 0, 0], [-0.3, 0.04, 0.03], [0.5, 0, -0.02], [1.15, 0.05, 0]], 0.17, 0.12, 9), barkMat); lg.castShadow = true;
  const turtle = buildTurtle(); turtle.position.set(0.1, 0.14, 0); turtle.rotation.y = 1.1; const small = buildTurtle(); small.position.set(-0.55, 0.14, 0.02); small.scale.setScalar(0.6); small.rotation.y = 1.7;
  log.add(lg, turtle, small); log.position.set(toX(400), LEVEL, toZ(345)); group.add(log); refs.log = log; refs.turtles = [turtle, small];
  group.add(reeds(land, [[-8, 2.6], [-3.6, 2.7], [-11.4, 2.9], [3.2, 2.8], [15.4, 2.7]], LEVEL), lilies([[-5.2, 4.2], [-5.7, 4.6, 0.8], [-4.6, 4.8, 1.2], [-2.6, 6.4], [3.1, 6.6], [3.6, 7.0, 0.8], [6.8, 7.4, 1.1]], LEVEL));

  group.add(parkTree(land, 100, 80, 1.3, 5), parkTree(land, 292, 92, 1.1, 12, AMBER), parkTree(land, 190, 40, 1.05, 19));
  group.add(forest(land, scatter(land, [[-46, 46, -26, -15.5, 34], [-60, 60, -56, -44, 40], [-36, -20, -14, 2, 9], [21, 38, -14, 0, 9], [-62, -44, -40, 4, 12]], 173, 2.4), { palettes: [SUMMER, DEEP, AMBER] }));
  group.add(bushes(land, [[182, 150, 1.1], [470, 100, 1.1], [612, 100, 1.2], [450, 165, 0.9], [630, 165, 1.0], [40, 180, 1.2]]));
  group.add(bench(land, toX(232), toZ(212), 0), bench(land, toX(130), toZ(226), 0.1), lampPost(land, toX(275), toZ(232)), lampPost(land, toX(442), toZ(222)));
  group.add(trailSign(land, 'BOATHOUSE →', toX(270), toZ(165), 0.1), trailSign(land, 'NETHERMEAD →', toX(622), toZ(205), -0.15));

  const life = ambience(group, land, { seed: 12, butterflies: 3 });
  refs.update = (t) => {
    life(t);
    const D = [[-7, 5.4, 3.6, 1.4], [-3.8, 7.6, 2.6, 1.6], [-8, 8.6, 4, 1.8]];
    refs.ducks.forEach((d, i) => {
      const [cx, cz, rx, rz] = D[i], a = t * (0.1 + i * 0.02) + i * 2, x = cx + Math.cos(a) * rx * 0.7, z = cz + Math.sin(a) * rz * 0.6;
      d.rotation.y = Math.atan2(x - d.position.x, z - d.position.z) || 0;
      d.position.set(x, LEVEL - 0.04 + Math.sin(t * 2 + i) * 0.014, z);
    });
    log.position.y = LEVEL + Math.sin(t * 1.3) * 0.025; log.rotation.z = Math.sin(t * 1.1) * 0.025;
    refs.turtles.forEach((q, i) => { q.userData.head.position.z = 0.17 - 0.05 * Math.max(0, Math.sin(t * 0.5 + i * 2)); q.userData.head.rotation.y = Math.sin(t * 0.7 + i) * 0.4; });
    boats.forEach((b, i) => { b.position.y = LEVEL + 0.1 + Math.sin(t * 1.2 + i * 2) * 0.02; b.rotation.z = Math.sin(t * 0.9 + i) * 0.03; });
    refs.foam.forEach((f) => { const k = (t * 0.6 + f.userData.p / 9) % 1, a = f.userData.p * 2.4; f.position.set(-0.4 + Math.cos(a) * (0.3 + k * 1.0), -0.22, 0.1 + Math.abs(Math.sin(a)) * (0.1 + k * 1.1)); f.scale.set(1 + k * 1.4, 0.45 * (1 - k) + 0.05, 1 + k * 1.4); f.material.opacity = 0.85 * (1 - k); });
    const p = refs.spray.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = (t * 0.9 + i * 0.137) % 1, a = i * 2.4; p.setXYZ(i, -0.4 + Math.cos(a) * k * 0.9, -0.1 + Math.sin(k * Math.PI) * (0.3 + (i % 5) * 0.12), 0.1 + Math.abs(Math.sin(a)) * k * 0.8); }
    p.needsUpdate = true;
  };
  void noise;
  return {
    group, refs, land,
    obstacles: [
      { x0: 464, x1: 616, y0: 148, y1: 231 }, { x: 20, y: 238, r: 42 }, { x: 400, y: 60, r: 27 },
      { x: 100, y: 80, r: 14 }, { x: 292, y: 92, r: 12 }, { x: 190, y: 40, r: 11 }, { x: 418, y: 88, r: 6 },
      { x0: 214, x1: 250, y0: 202, y1: 220 }, { x0: 112, x1: 148, y0: 216, y1: 234 }, { x: 275, y: 232, r: 5 }, { x: 442, y: 222, r: 5 }, { x: 450, y: 255, r: 8 }
    ]
  };
}
