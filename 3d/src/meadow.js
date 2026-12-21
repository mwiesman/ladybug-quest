// The meadow: where the story starts and ends. Late-afternoon Long Meadow with
// the old oak, the picnic blanket and Brooklyn over the treetops.

import * as THREE from 'three';
import { toX, toZ } from './state.js';
import {
  makeLand, rolling, buildGround, buildGrass, buildFlowers, oakTree, parkTree, forest, scatter,
  railFence, trailSign, bench, lampPost, rocks, place, box, flat, pixelTexture, ambience, density, SMALL, GRASS, DIRT
} from './kit.js';

const OAK = { x: toX(295), z: toZ(150) };
export const BLANKET = { x: toX(290), z: toZ(270) };
const FENCE_X = 14.9;
const GAP = { z0: toZ(165), z1: toZ(345) }; // opening in the east fence

export function meadowHeight(x, z) {
  return rolling(x, z) + 0.3 * Math.exp(-((x - OAK.x) ** 2 + (z - OAK.z) ** 2) / 9); // oak's knoll
}

export const land = makeLand({
  h: meadowHeight,
  // Worn footpath: in through the fence, past the oak, off to the south-west
  paths: [{ w: 0.95, pts: [[46, -3], [30, 1.5], [17, 1.0], [10, 0.6], [4.5, 3.6], [-3, 4.6], [-9, 7.6], [-14, 13], [-20, 22]] }],
  keepOut: (x, z) => Math.hypot(x - OAK.x, z - OAK.z) < 1.9
    || Math.hypot(x - toX(295) - 0.2, z - toZ(195) - 0.5) < 0.95 // the ladybug's leaf
    || (Math.abs(x - BLANKET.x) < 1.5 && Math.abs(z - BLANKET.z) < 1.25)
});

function buildPicnic(group) {
  // Picnic blanket that follows the ground, basket, thermos, sketchbook
  const plaid = pixelTexture(24, 24, (ctx) => {
    ctx.fillStyle = '#e9ddbf'; ctx.fillRect(0, 0, 24, 24);
    ctx.fillStyle = 'rgba(58,96,128,0.55)'; ctx.fillRect(2, 0, 7, 24); ctx.fillRect(0, 2, 24, 7);
    ctx.fillStyle = 'rgba(196,120,60,0.5)'; ctx.fillRect(16, 0, 2, 24); ctx.fillRect(0, 16, 24, 2);
  }, { repeat: true });
  plaid.repeat.set(4, 3);
  const cloth = new THREE.PlaneGeometry(2.5, 1.95, 14, 12).rotateX(-Math.PI / 2);
  const cp = cloth.attributes.position;
  const ang = 0.14, ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i < cp.count; i++) {
    const lx = cp.getX(i), lz = cp.getZ(i);
    const x = BLANKET.x + lx * ca + lz * sa, z = BLANKET.z - lx * sa + lz * ca;
    cp.setXYZ(i, x, meadowHeight(x, z) + 0.03 + 0.018 * Math.sin(lx * 5) * Math.cos(lz * 6), z);
  }
  cloth.computeVertexNormals();
  const blanket = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ map: plaid, side: THREE.DoubleSide }));
  blanket.receiveShadow = true;
  group.add(blanket);

  const wicker = new THREE.MeshLambertMaterial({ map: pixelTexture(16, 8, (ctx) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 8; y++) {
      ctx.fillStyle = (x + y) % 3 ? '#b98a4e' : '#8f6535'; ctx.fillRect(x, y, 1, 1);
    }
  }) });
  const basket = new THREE.Group();
  basket.add(box(0.46, 0.24, 0.3, 0, 0.12, 0, wicker), box(0.49, 0.035, 0.33, 0, 0.255, 0, wicker));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 5, 10, Math.PI), wicker);
  handle.position.y = 0.26; handle.castShadow = true;
  basket.add(handle);
  group.add(place(land, basket, BLANKET.x - 0.95, BLANKET.z - 0.65, 0.5));
  const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8), flat(0xb8443a));
  thermos.position.set(BLANKET.x - 0.55, meadowHeight(BLANKET.x - 0.55, BLANKET.z - 0.75) + 0.16, BLANKET.z - 0.75);
  thermos.castShadow = true;
  group.add(thermos);

}

export function buildMeadow() {
  const group = new THREE.Group();
  const refs = {};
  group.add(...buildGround(land, {
    grass: GRASS,
    paint: (x, z, f, m) => (Math.hypot(x - OAK.x, z - OAK.z) < 1.5 + m * 0.9 ? DIRT[f < 0.6 ? 0 : f < 0.85 ? 1 : 2] : null)
  }));
  group.add(buildGrass(land, density(17000)), buildFlowers(land, SMALL ? 60 : 110));
  group.add(oakTree(land, OAK.x, OAK.z));
  group.add(parkTree(land, 92, 95, 1.15, 3), parkTree(land, 190, 48, 0.95, 7), parkTree(land, 520, 70, 1.1, 12));
  // sides wooded, centre-right open to the skyline; nothing south, the camera lives there
  group.add(forest(land, scatter(land, [[-46, -9, -26, -17, 17], [16, 46, -26, -17, 12], [-60, 60, -56, -44, 44],
    [-34, -20, -16, 14, 16], [-62, -44, -40, 30, 18], [21, 34, -16, -5, 8], [22, 36, 6, 14, 6]])));
  group.add(railFence(land, [FENCE_X, -15], [FENCE_X, GAP.z0]), railFence(land, [FENCE_X, GAP.z1], [FENCE_X, 15]));
  group.add(trailSign(land, 'PARK →', 13.9, GAP.z0 - 0.25, -0.12));
  group.add(bench(land, 7.6, -1.5, 0.12), bench(land, -7.2, 4.6, 0.5), lampPost(land, 10.2, -1.1));
  group.add(rocks(land, [[448, 412, 0.55], [470, 425, 0.3], [120, 300, 0.4], [70, 200, 0.6], [540, 110, 0.5], [400, 60, 0.35]]));
  buildPicnic(group);

  // Faithful-to-real-life engagement horse poop — now with flies
  const poop = new THREE.Group(), dung = flat(0x6a4a26);
  for (const [dx, dy, dz, s] of [[0, 0.06, 0, 0.1], [0.13, 0.05, 0.05, 0.085], [-0.1, 0.05, 0.08, 0.08], [0.03, 0.05, -0.11, 0.08], [0.02, 0.16, 0.02, 0.08]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), dung);
    b.position.set(dx, dy, dz); b.scale.y = 0.8; b.castShadow = true;
    poop.add(b);
  }
  refs.flies = [];
  for (let i = 0; i < 3; i++) {
    const fly = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), new THREE.MeshBasicMaterial({ color: 0x1c1a18 }));
    poop.add(fly);
    refs.flies.push(fly);
  }
  group.add(place(land, poop, toX(69), toZ(451)));

  // Leaves letting go of the oak
  refs.leaves = Array.from({ length: 9 }, (_, i) => {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.05, 4).scale(0.7, 1.2, 1),
      new THREE.MeshLambertMaterial({ color: [0xc9b04a, 0x9cae48, 0xd08a3c][i % 3], side: THREE.DoubleSide }));
    l.userData.p = i / 9;
    group.add(l);
    return l;
  });

  const life = ambience(group, land);
  refs.update = (t) => {
    life(t);
    refs.leaves.forEach((l, i) => {
      const k = (t * 0.045 + l.userData.p) % 1, a0 = i * 2.4;
      const x = OAK.x + Math.cos(a0) * 2.6 + k * 2.4 + Math.sin(t * 1.4 + i) * 0.3, z = OAK.z + 1 + Math.sin(a0) * 1.8;
      l.position.set(x, meadowHeight(x, z) + 0.02 + (1 - Math.min(1, k * 1.25)) * 4, z);
      if (k < 0.8) l.rotation.set(t * 1.7 + i, t + i, 0);
    });
    refs.flies.forEach((f, i) => f.position.set(Math.sin(t * 5 + i * 2) * 0.22, 0.3 + Math.sin(t * 7 + i) * 0.08, Math.cos(t * 4.3 + i * 2.6) * 0.2));
  };

  return {
    group, refs, land,
    obstacles: [
      { x: 295, y: 150, r: 26 },                                // oak
      { x: 92, y: 95, r: 12 }, { x: 190, y: 48, r: 11 }, { x: 520, y: 70, r: 12 },
      { x: 290, y: 262, r: 13 },                                // the boy on his blanket
      { x: 464, y: 210, r: 12 }, { x: 480, y: 209, r: 12 },     // bench
      { x: 170, y: 336, r: 12 }, { x: 184, y: 328, r: 12 },     // bench
      { x: 524, y: 218, r: 6 },                                 // lamp
      { x: 448, y: 412, r: 14 }, { x: 70, y: 200, r: 14 }, { x: 540, y: 110, r: 12 }, { x: 120, y: 300, r: 10 }
    ]
  };
}

