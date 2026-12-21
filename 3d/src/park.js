// Park Path: the Long Meadow crossing. Endale Arch leads north to the
// boathouse; the pond, coffee shack and bird feeder sit off winding walks.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { state, toX, toZ } from './state.js';
import {
  makeLand, rolling, smooth, buildGround, buildGrass, buildFlowers, parkTree, forest, scatter, bushes, SUMMER, AMBER,
  railFence, trailSign, bench, lampPost, rocks, place, box, flat, materials, pixelTexture, ambience, density, SMALL, GRASS,
  waterSurface, reeds, lilies, boulder
} from './kit.js';
import { buildDuck } from './cast.js';

const POND = { x: toX(545), z: toZ(415), rx: 4.3, rz: 2.9, level: -0.24 };
const SHACK = { x: toX(100), z: toZ(100) };
const ARCH_Z = -12.4;
const pondD = (x, z) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);

function h(x, z) {
  let y = rolling(x, z) * smooth(0, 3, Math.abs(z + 12) + Math.abs(x) * 0.4);
  // rolling knolls of the Long Meadow
  y += 0.75 * Math.exp(-((x - 11) ** 2 + (z + 8.5) ** 2) / 5) + 0.4 * Math.exp(-((x + 13.5) ** 2 + (z - 4.5) ** 2) / 4);
  // the ridge Endale Arch tunnels through
  y += 2.9 * smooth(0, 3.4, -z - 12.2) * smooth(26, 5, Math.abs(x)) * smooth(1.35, 1.75, Math.abs(x));
  const p = pondD(x, z);
  return y * smooth(0.95, 1.35, p) - 0.75 * smooth(1.12, 0.55, p);
}

const land = makeLand({
  h,
  paths: [
    { w: 1.0, pts: [[-46, 2], [-30, 0.5], [-16, 0], [-11, 0.9], [-6, -0.4], [-1, 0.6], [4, 0.2], [8, 2.2], [10.5, 4.6], [8.5, 7.2], [4.5, 8.4], [0.4, 8.8]] },
    { w: 0.95, pts: [[0, -24], [0, -13], [-0.5, -8.5], [0.9, -4], [-0.1, 0.4], [-1.2, 4.6], [0.3, 8.8], [0, 13], [0, 24]] },
    { w: 0.7, pts: [[-3.5, 0.2], [-7, -2.2], [-9.2, -4.4], [-10.8, -5.0]] },
    { w: 0.5, pts: [[-9.4, -4.8], [-7.5, -6.6], [-5.9, -7.7]] },
    { w: 0.6, pts: [[7.6, 1.9], [11, 0.4], [17, 0.9], [32, -2]] }
  ],
  keepOut: (x, z) => pondD(x, z) < 1.12 || (Math.abs(x - SHACK.x) < 1.5 && Math.abs(z - SHACK.z) < 1.1)
    || Math.hypot(x - toX(150), z - toZ(200)) < 0.7 || (z < -11.6 && Math.abs(x) < 3.4)
});

// Endale Arch: banded sandstone and brownstone voussoirs
function buildArch(group) {
  const { ashlar } = materials(), A = flat(0xdcc48c), B = flat(0x9a6246), g = new THREE.Group();
  const R = 1.35, spring = 1.15;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) g.add(box(0.52, 0.235, 1.0, s * (R + 0.26), 0.05 + i * 0.235, 0, i % 2 ? A : B));
    const wing = box(2.3, 2.75, 0.7, s * (R + 1.65), 1.2, -0.05, ashlar);
    g.add(wing, box(2.45, 0.16, 0.86, s * (R + 1.65), 2.62, -0.05, A));
    for (let i = 0; i < 4; i++) g.add(box(0.75, 2.3 - i * 0.45, 0.6, s * (R + 3.1 + i * 0.72), 0.95 - i * 0.22, -0.25 - i * 0.1, ashlar));
  }
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI, v = box(0.56, 0.31, 1.0, Math.cos(a) * (R + 0.26), spring + Math.sin(a) * (R + 0.26), 0, i % 2 ? A : B);
    v.rotation.z = a; g.add(v);
  }
  g.add(box(4.6, 0.5, 0.72, 0, 3.05, -0.06, ashlar), box(4.9, 0.18, 0.95, 0, 3.36, -0.06, A));
  // the tunnel: warm wood lining falling into shadow, light at the far end
  const lining = pixelTexture(32, 32, (ctx) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const v = (0.95 - y / 40) * (x % 5 === 0 ? 0.7 : 1); ctx.fillStyle = `rgb(${120 * v | 0},${80 * v | 0},${48 * v | 0})`; ctx.fillRect(x, y, 1, 1);
    }
  });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 9, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, spring, -4.6),
    new THREE.MeshBasicMaterial({ map: lining, side: THREE.BackSide, color: 0xb08868 }));
  g.add(barrel);
  for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.PlaneGeometry(9, spring + 0.2).rotateY(-s * Math.PI / 2).translate(s * R, spring / 2, -4.6), new THREE.MeshBasicMaterial({ color: 0x5a4030, side: THREE.DoubleSide })));
  const end = new THREE.Shape(); end.moveTo(-R, 0); end.lineTo(-R, spring); end.absarc(0, spring, R, Math.PI, 0, true); end.lineTo(R, 0);
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(end, 14).translate(0, 0, -9), new THREE.MeshBasicMaterial({ color: 0xf1dfa0 })));
  g.position.set(0, h(0, ARCH_Z) - 0.02, ARCH_Z);
  group.add(g);
}

function buildShack() {
  const { planks, dark, pale } = materials(), g = new THREE.Group(), cream = flat(0xf6ead0), red = flat(0xc93d38), blue = flat(0x4f6b8c);
  g.add(box(2.1, 0.12, 1.5, 0, 0.06, 0, dark), box(2.0, 2.2, 0.07, 0, 1.2, -0.68, planks));
  for (const s of [-1, 1]) g.add(box(0.07, 2.2, 1.36, s * 0.97, 1.2, 0, planks), box(0.1, 2.3, 0.1, s * 0.97, 1.2, 0.68, dark));
  for (let i = 0; i < 8; i++) g.add(box(0.235, 0.86, 0.06, -0.84 + i * 0.24, 0.52, 0.66, i % 2 ? blue : flat(0x5c7898)));
  g.add(box(2.25, 0.07, 0.42, 0, 0.99, 0.72, pale), box(2.05, 0.3, 0.07, 0, 2.2, 0.68, dark));
  const roof = box(2.5, 0.08, 1.95, 0, 2.48, 0.04, dark); roof.rotation.x = 0.13; g.add(roof);
  for (let i = 0; i < 9; i++) { // short scalloped awning, high enough to see him under
    const s = box(0.245, 0.03, 0.46, -0.98 + i * 0.245, 2.17, 0.9, i % 2 ? cream : red); s.rotation.x = 0.42;
    const flap = box(0.245, 0.11, 0.02, -0.98 + i * 0.245, 2.03, 1.11, i % 2 ? cream : red);
    g.add(s, flap);
  }
  const sign = pixelTexture(80, 20, (ctx) => {
    ctx.fillStyle = '#4a2c1a'; ctx.fillRect(0, 0, 80, 20); ctx.fillStyle = '#e8b85a'; ctx.fillRect(0, 0, 80, 1); ctx.fillRect(0, 19, 80, 1); ctx.fillRect(0, 0, 1, 20); ctx.fillRect(79, 0, 1, 20);
    ctx.fillStyle = '#fff0cc'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('COFFEE', 40, 11);
  });
  const dk = flat(0x4a2c1a);
  g.add(box(1.5, 0.38, 0.06, 0, 2.86, 0.62, [dk, dk, dk, dk, new THREE.MeshLambertMaterial({ map: sign, emissive: 0x3a2a18 }), dk]), box(0.05, 0.4, 0.05, -0.5, 2.62, 0.58, dk), box(0.05, 0.4, 0.05, 0.5, 2.62, 0.58, dk));
  // back shelf with tins, espresso machine, cups, a chalk menu, string lights
  g.add(box(1.6, 0.04, 0.24, 0, 1.75, -0.54, pale));
  for (let i = 0; i < 6; i++) g.add(box(0.13, 0.2 + (i % 2) * 0.06, 0.13, -0.6 + i * 0.24, 1.88 + (i % 2) * 0.03, -0.54, flat([0xb5533c, 0x5a7a68, 0xd9a441][i % 3])));
  g.add(box(0.46, 0.4, 0.34, 0.62, 1.22, 0.42, flat(0xb8bcbc)), box(0.4, 0.05, 0.36, 0.62, 1.44, 0.42, flat(0x8a2f2a)), box(0.3, 0.08, 0.06, 0.62, 1.2, 0.62, flat(0x3a3c3e)));
  for (const [x, z, k] of [[-0.72, 0.8, 3], [-0.58, 0.72, 2], [-0.45, 0.82, 1]]) for (let i = 0; i < k; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.1, 9), cream); c.position.set(x, 1.075 + i * 0.045, z); c.castShadow = true; g.add(c);
  }
  const menu = pixelTexture(24, 32, (ctx) => {
    ctx.fillStyle = '#2b302e'; ctx.fillRect(0, 0, 24, 32); ctx.fillStyle = '#f1ead6'; ctx.fillRect(5, 3, 14, 2);
    for (let y = 9; y < 29; y += 4) { ctx.fillRect(3, y, 7 + (y * 5) % 6, 1); ctx.fillStyle = '#f2c14e'; ctx.fillRect(18, y, 3, 1); ctx.fillStyle = '#f1ead6'; }
  });
  const board = box(0.5, 0.68, 0.05, 1.5, 0.42, 0.75, [dk, dk, dk, dk, new THREE.MeshLambertMaterial({ map: menu }), dk]); board.rotation.set(-0.2, -0.25, 0); g.add(board);
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffdf8a });
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 0), bulb); const t = i / 8; b.position.set(-1.1 + t * 2.2, 2.02 - 0.12 * Math.sin((t * 3 % 1) * Math.PI), 1.15); g.add(b); }
  const glow = new THREE.PointLight(0xffc070, 2.2, 3.2, 1.6); glow.position.set(0, 1.9, 0.35); g.add(glow);
  return g;
}

function buildFeeder(refs) {
  const { planks, dark } = materials(), g = new THREE.Group();
  g.add(box(0.1, 1.35, 0.1, 0, 0.66, 0, planks), box(0.62, 0.05, 0.5, 0, 1.34, 0, planks));
  for (const s of [-1, 1]) { const r = box(0.44, 0.04, 0.62, s * 0.19, 1.78, 0, dark); r.rotation.z = -s * 0.55; g.add(r, box(0.04, 0.4, 0.04, s * 0.24, 1.54, -0.18, planks), box(0.04, 0.4, 0.04, s * 0.24, 1.54, 0.18, planks)); }
  const seeds = new THREE.Group(), geo = [];
  for (let i = 0; i < 46; i++) { const a = i * 2.4, d = Math.sqrt(i / 46) * 0.2; geo.push(new THREE.OctahedronGeometry(0.022).translate(Math.cos(a) * d * 1.2, 1.385 + (1 - d * 4) * 0.05, Math.sin(a) * d)); }
  seeds.add(new THREE.Mesh(mergeGeometries(geo), flat(0xe6c25a)));
  const bag = box(0.2, 0.28, 0.12, 0.3, 0.14, 0.26, flat(0xcfae78)); bag.rotation.y = 0.4; seeds.add(bag);
  g.add(seeds);
  refs.seeds = seeds;
  return g;
}

export function buildPark() {
  const group = new THREE.Group(), refs = {};
  group.add(...buildGround(land, {
    grass: GRASS,
    paint: (x, z, f, m) => {
      const p = pondD(x, z) + (m - 0.5) * 0.09;
      return p < 0.98 ? [96, 104, 74] : p < 1.09 ? (f < 0.6 ? [206, 186, 136] : [190, 168, 118]) : null;
    }
  }));
  group.add(buildGrass(land, density(17000)), buildFlowers(land, SMALL ? 50 : 90, { seed: 131 }));
  group.add(waterSurface(land, POND.x - 5.2, POND.x + 5.2, POND.z - 3.7, POND.z + 3.7, POND.level, { mask: (x, z) => pondD(x, z) < 1.2 }));
  group.add(reeds(land, [[9.2, 5.6], [15.1, 7.0], [7.4, 9.6], [12.6, 5.9], [14.6, 10.8]], POND.level), lilies([[10.4, 7.2], [10.9, 7.6, 0.8], [9.9, 7.8, 1.2], [13.2, 9.6], [13.7, 9.2, 0.8], [12.1, 10.4, 1.1]], POND.level));
  const ducks = [0, 1].map((k) => { const d = buildDuck(k); group.add(d); return d; });

  buildArch(group);
  group.add(place(land, buildShack(), SHACK.x, SHACK.z - 0.35));
  group.add(place(land, buildFeeder(refs), toX(200), toZ(65) - 0.35));
  group.add(parkTree(land, 558, 118, 1.35, 4, SUMMER), parkTree(land, 40, 175, 1.05, 9), parkTree(land, 600, 215, 1.1, 14, AMBER), parkTree(land, 440, 60, 1.2, 21));
  group.add(forest(land, scatter(land, [[-46, -5, -26, -16, 18], [5, 46, -26, -16, 18], [-60, 60, -56, -44, 40], [-34, -20, -14, 14, 12], [-62, -44, -40, 30, 16], [20, 36, -14, 14, 13]], 311, 2.4)));
  group.add(bushes(land, [[425, 150, 1], [95, 385, 1.1], [500, 178, 0.9], [262, 40, 1.2], [385, 42, 1.1], [612, 330, 1.2], [30, 70, 1.2]]));
  group.add(bench(land, toX(480), toZ(190), 0), bench(land, toX(165), toZ(312), 0.15), bench(land, toX(430), toZ(420) + 0.4, 2.0));
  group.add(lampPost(land, toX(255), toZ(172)), lampPost(land, toX(425), toZ(300)), lampPost(land, toX(362), toZ(52)));
  group.add(trailSign(land, '↑ BOATHOUSE', toX(362), toZ(150), -0.2), trailSign(land, '← MEADOW', toX(62), toZ(202), 0.15), trailSign(land, 'PLAYGROUND ↓', toX(365), toZ(420), -0.15));
  group.add(rocks(land, [[388, 95, 0.45], [60, 440, 0.55], [470, 255, 0.35], [600, 372, 0.4]]));
  group.add(railFence(land, [-14.8, -15], [-14.8, toZ(165)]), railFence(land, [-14.8, toZ(330)], [-14.8, 14]));
  // a flat rock beside the hippie, with his thermos and sandwich
  group.add(place(land, boulder(0.36, 9), toX(150) - 0.85, toZ(200) - 0.35, 0, 0.05));

  const life = ambience(group, land, { seed: 21 });
  refs.update = (t) => {
    life(t);
    refs.seeds.visible = !state.worldItems.birdseed.collected;
    ducks.forEach((d, i) => {
      const a = t * 0.12 + i * 2.6, x = POND.x + Math.cos(a) * 2.3, z = POND.z + Math.sin(a) * 1.35;
      d.rotation.y = Math.atan2(x - d.position.x, z - d.position.z) || 0;
      d.position.set(x, POND.level - 0.03 + Math.sin(t * 2 + i) * 0.012, z);
    });
  };
  return {
    group, refs, land,
    obstacles: [
      { x: 558, y: 118, r: 14 }, { x: 40, y: 175, r: 11 }, { x: 600, y: 215, r: 12 }, { x: 440, y: 60, r: 13 },
      { x0: 460, x1: 500, y0: 180, y1: 200 }, { x0: 146, x1: 184, y0: 302, y1: 322 }, { x: 430, y: 428, r: 16 },
      { x: 545, y: 415, r: 58 }, { x: 495, y: 415, r: 40 }, { x: 595, y: 415, r: 40 },
      { x: 255, y: 172, r: 5 }, { x: 425, y: 300, r: 5 }, { x: 388, y: 95, r: 10 }, { x: 60, y: 440, r: 12 }, { x: 470, y: 255, r: 8 },
      { x0: 76, x1: 124, y0: 74, y1: 112 }, { x: 200, y: 58, r: 9 }, { x: 150, y: 200, r: 11 }, { x: 350, y: 350, r: 9 },
      { x0: 0, x1: 292, y0: 0, y1: 16 }, { x0: 348, x1: 640, y0: 0, y1: 16 }
    ]
  };
}
