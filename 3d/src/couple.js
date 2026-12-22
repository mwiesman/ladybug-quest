// The two leads, rebuilt: one continuous skinned body each (rings lofted along
// the torso and limbs, weighted to a small skeleton), faces painted in pixels,
// and hair + masks generated from the same head shape so they actually fit.
//
// Characters face +z. "L" is their left hand (x+), "R" their right (x-).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pixelTexture } from './kit.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- skeleton

const BONES = {
  hips: [null, 0, 0.66, 0], spine: ['hips', 0, 0.8, 0], chest: ['spine', 0, 0.95, 0],
  neck: ['chest', 0, 1.1, 0], head: ['neck', 0, 1.32, 0.01],
  armL: ['chest', 0.155, 1.04, 0], foreL: ['armL', 0.2, 0.82, 0], handL: ['foreL', 0.236, 0.62, 0],
  armR: ['chest', -0.155, 1.04, 0], foreR: ['armR', -0.2, 0.82, 0], handR: ['foreR', -0.236, 0.62, 0],
  thighL: ['hips', 0.075, 0.64, 0], shinL: ['thighL', 0.08, 0.36, 0], footL: ['shinL', 0.08, 0.08, 0],
  thighR: ['hips', -0.075, 0.64, 0], shinR: ['thighR', -0.08, 0.36, 0], footR: ['shinR', -0.08, 0.08, 0]
};
const NAMES = Object.keys(BONES);
const IDX = Object.fromEntries(NAMES.map((n, i) => [n, i]));

function makeSkeleton() {
  const bones = {};
  for (const [n, [parent, x, y, z]] of Object.entries(BONES)) {
    const b = new THREE.Bone();
    b.name = n;
    if (parent) {
      const p = BONES[parent];
      b.position.set(x - p[1], y - p[2], z - p[3]);
      bones[parent].add(b);
    } else b.position.set(x, y, z);
    bones[n] = b;
  }
  return bones;
}

// ---------------------------------------------------------------- lofting

// rings: [x, y, z, rx, rz, weights, color]; weights is {bone: w} or fn(px)
export function loft(rings, { sides = 10, uvScale = 7, wave = null } = {}) {
  const pos = [], uv = [], col = [], si = [], sw = [], index = [];
  const c = new THREE.Color();
  rings.forEach(([x, y, z, rx, rz, w, color], i) => {
    c.set(color ?? 0xffffff);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const k = wave ? wave(a, i) : 1;
      const px = x + Math.sin(a) * rx * k, pz = z + Math.cos(a) * rz * k;
      pos.push(px, y, pz);
      uv.push((j / sides) * uvScale, y * 9);
      col.push(c.r, c.g, c.b);
      const ws = Object.entries(typeof w === 'function' ? w(px, y) : w).filter((e) => e[1] > 0);
      const sum = ws.reduce((s, e) => s + e[1], 0);
      for (let n = 0; n < 4; n++) { si.push(ws[n] ? IDX[ws[n][0]] : 0); sw.push(ws[n] ? ws[n][1] / sum : 0); }
    }
  });
  const S = sides + 1;
  // rings may run up or down; keep the winding facing outward either way
  const down = rings[rings.length - 1][1] < rings[0][1];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * S + j, b = a + 1, d = a + S, e = d + 1;
    if (down) index.push(a, d, b, b, d, e); else index.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  // weld the normals across the seam
  const n = g.attributes.normal;
  for (let i = 0; i < rings.length; i++) {
    const a = i * S, b = a + sides;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export function armRings(s, skin, sleeve, sleeveEnd) {
  const A = s > 0 ? 'armL' : 'armR', F = s > 0 ? 'foreL' : 'foreR', H = s > 0 ? 'handL' : 'handR';
  const c = (y) => (y > sleeveEnd ? sleeve : skin);
  const cuff = sleeveEnd;
  const R = [
    [s * 0.085, 1.075, 0, 0.03, 0.05, { chest: 1 }, c(1.07)],
    [s * 0.14, 1.06, 0, 0.056, 0.06, { chest: 0.5, [A]: 0.5 }, c(1.06)],
    [s * 0.163, 1.0, 0, 0.056, 0.058, { [A]: 1 }, c(1)],
    [s * 0.18, 0.92, 0, 0.049, 0.052, { [A]: 1 }, c(0.92)],
    [s * 0.193, 0.855, 0, 0.044, 0.047, { [A]: 0.75, [F]: 0.25 }, c(0.855)],
    [s * 0.2, 0.82, 0, 0.043, 0.047, { [A]: 0.5, [F]: 0.5 }, c(0.82)],
    [s * 0.207, 0.785, 0, 0.042, 0.045, { [A]: 0.2, [F]: 0.8 }, c(0.785)],
    [s * 0.22, 0.71, 0, 0.038, 0.04, { [F]: 1 }, c(0.71)],
    [s * 0.234, 0.635, 0, 0.029, 0.033, { [F]: 0.6, [H]: 0.4 }, c(0.635)],
    [s * 0.241, 0.59, 0.004, 0.026, 0.042, { [H]: 1 }, skin],
    [s * 0.244, 0.545, 0.006, 0.024, 0.042, { [H]: 1 }, skin],
    [s * 0.244, 0.51, 0.006, 0.017, 0.03, { [H]: 1 }, skin],
    [s * 0.243, 0.5, 0.006, 0.001, 0.001, { [H]: 1 }, skin]
  ];
  // crisp cuff: duplicate the ring where sleeve meets skin, slightly wider
  const i = R.findIndex((r) => r[1] <= cuff);
  const t = (R[i - 1][1] - cuff) / (R[i - 1][1] - R[i][1]);
  const mix = (k) => R[i - 1][k] + (R[i][k] - R[i - 1][k]) * t;
  const w = t < 0.5 ? R[i - 1][5] : R[i][5];
  R.splice(i, 0, [mix(0), cuff + 0.001, mix(2), mix(3) + 0.012, mix(4) + 0.012, w, sleeve],
    [mix(0), cuff, mix(2), mix(3), mix(4), w, skin]);
  return R;
}
export const thumb = (s, skin) => loft([
  [s * 0.226, 0.6, 0.03, 0.013, 0.014, { [s > 0 ? 'handL' : 'handR']: 1 }, skin],
  [s * 0.218, 0.57, 0.052, 0.013, 0.014, { [s > 0 ? 'handL' : 'handR']: 1 }, skin],
  [s * 0.216, 0.55, 0.055, 0.001, 0.001, { [s > 0 ? 'handL' : 'handR']: 1 }, skin]
], { sides: 6 });

export function legRings(s, color, k = 1) {
  const T = s > 0 ? 'thighL' : 'thighR', S = s > 0 ? 'shinL' : 'shinR', F = s > 0 ? 'footL' : 'footR';
  return [
    [s * 0.06, 0.7, 0, 0.066 * k, 0.09 * k, { hips: 1 }, color],
    [s * 0.07, 0.62, 0, 0.079 * k, 0.09 * k, { hips: 0.45, [T]: 0.55 }, color],
    [s * 0.075, 0.52, 0, 0.072 * k, 0.08 * k, { [T]: 1 }, color],
    [s * 0.079, 0.42, 0, 0.061 * k, 0.067 * k, { [T]: 0.85, [S]: 0.15 }, color],
    [s * 0.08, 0.36, 0.002, 0.057 * k, 0.062 * k, { [T]: 0.5, [S]: 0.5 }, color],
    [s * 0.08, 0.3, 0, 0.055 * k, 0.06 * k, { [T]: 0.15, [S]: 0.85 }, color],
    [s * 0.08, 0.2, -0.006, 0.053 * k, 0.058 * k, { [S]: 1 }, color],
    [s * 0.08, 0.075, 0, 0.05 * k, 0.054 * k, { [S]: 0.7, [F]: 0.3 }, color]
  ];
}
export function shoe(s, color, sole, shaft = 0.13) {
  const w = { [s > 0 ? 'footL' : 'footR']: 1 };
  const F = s > 0 ? 'footL' : 'footR', S = s > 0 ? 'shinL' : 'shinR';
  const upper = loft([
    [s * 0.08, shaft, 0, 0.056, 0.06, { [S]: 0.6, [F]: 0.4 }, color],
    [s * 0.08, 0.085, 0.012, 0.055, 0.072, w, color],
    [s * 0.08, 0.055, 0.04, 0.056, 0.108, w, color],
    [s * 0.08, 0.022, 0.045, 0.06, 0.12, w, color]
  ]);
  const base = loft([
    [s * 0.08, 0.026, 0.045, 0.065, 0.126, w, sole], [s * 0.08, 0, 0.045, 0.065, 0.126, w, sole], [s * 0.08, 0, 0.045, 0.001, 0.001, w, sole]
  ]);
  return [upper, base];
}
export const neckRings = (skin) => [
  [0, 1.06, -0.004, 0.058, 0.055, { chest: 1 }, skin], [0, 1.11, 0, 0.046, 0.05, { chest: 0.4, neck: 0.6 }, skin],
  [0, 1.22, 0.008, 0.045, 0.05, { neck: 0.5, head: 0.5 }, skin]
];

// ---------------------------------------------------------------- head

// [y, half-width, half-depth, forward offset] from chin to crown
const HEAD = [
  [-0.172, 0.036, 0.04, 0.062], [-0.15, 0.078, 0.082, 0.042], [-0.1, 0.119, 0.124, 0.018], [-0.03, 0.143, 0.148, 0.004],
  [0.05, 0.15, 0.16, -0.004], [0.11, 0.138, 0.15, -0.008], [0.155, 0.102, 0.112, -0.01], [0.18, 0.055, 0.06, -0.01], [0.19, 0, 0, -0.01]
];
function headDim(y) {
  if (y <= HEAD[0][0]) return HEAD[0].slice(1);
  for (let i = 1; i < HEAD.length; i++) if (y <= HEAD[i][0]) {
    const a = HEAD[i - 1], b = HEAD[i], t = (y - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
  }
  return [0, 0, -0.01];
}
export const onHead = (theta, y, s = 1) => {
  const [rx, rz, zc] = headDim(y);
  return [Math.sin(theta) * rx * s, y * s, zc + Math.cos(theta) * rz * s];
};

// Generic patch over (theta, v); fn returns [x, y, z, u, v, shade]
export function patch(nt, nv, fn, { closed = false } = {}) {
  const pos = [], uv = [], col = [], index = [];
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nt; j++) {
    const [x, y, z, u, v, s = 1] = fn(j / nt, i / nv);
    pos.push(x, y, z); uv.push(u, v); col.push(s, s, s);
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nt; j++) {
    const a = i * (nt + 1) + j;
    index.push(a, a + nt + 1, a + 1, a + 1, a + nt + 1, a + nt + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (closed) {
    const n = g.attributes.normal;
    for (let i = 0; i <= nv; i++) {
      const a = i * (nt + 1), b = a + nt, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

function headGeometry() {
  return patch(22, 16, (a, b) => {
    const t = (a - 0.5) * Math.PI * 2, y = 0.19 - b * 0.362;
    const [x, yy, z] = onHead(t, y);
    const front = Math.cos(t) > 0;
    return [x, yy, z, front ? 0.5 + x / 0.34 : 0.02, front ? 0.5 + y / 0.42 : 0.98];
  }, { closed: true });
}

// Everyone's eyes differ: size, how open, lashes, brows, age lines.
//   w, h      eye size in texels          gap    inner edge from the nose line
//   half      heavy upper lid (texels)    lash   0 none, 1 short, 2 full
//   brow      [thickness, lift, tilt]     tilt > 0 raises the inner end
export const EYES = {
  heroine: { w: 10, h: 11, gap: 6, half: 0, lash: 2, brow: [2, 0, 1], iris: 7 },
  hero: { w: 9, h: 8, gap: 7, half: 1, lash: 0, brow: [3, 1, 1], iris: 6 },
  kid: { w: 11, h: 12, gap: 6, half: 0, lash: 0, brow: [2, -3, 1], iris: 8 },
  mom: { w: 11, h: 9, gap: 6, half: 0, lash: 1, brow: [1, -1, 0], iris: 7, shadow: true },
  hippie: { w: 10, h: 9, gap: 7, half: 3, lash: 0, brow: [2, -2, 2], iris: 7 },
  fisherman: { w: 8, h: 6, gap: 8, half: 1, lash: 0, brow: [4, 2, 0], iris: 5, lines: true },
  barista: { w: 10, h: 7, gap: 6, half: 1, lash: 0, brow: [3, 2, -1], iris: 6 }
};

// Pixel face. mood: open | blink | happy | wide
function faceTexture(skin, iris, brow, style, mood) {
  const E = EYES[style] ?? EYES.hero, INK = '#2a1a14';
  return pixelTexture(68, 84, (ctx) => {
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    px(0, 0, 68, 84, skin.base);
    for (const s of [0, 1]) {
      const m = (x, w) => (s ? 34 + E.gap + x : 34 - E.gap - x - w); // x runs outward from the nose
      const w = E.w, bottom = 42;
      if (mood === 'happy') {
        px(m(0, 2), 37, 2, 2, INK); px(m(2, w - 4), 35, w - 4, 2, INK); px(m(w - 2, 2), 37, 2, 2, INK);
      } else if (mood === 'blink') {
        px(m(0, w), 38, w, 2, INK);
        if (E.lash) px(m(w, 1), 37, 1, 2, INK);
      } else {
        const h = E.h + (mood === 'wide' ? 2 : 0), y0 = bottom - h, half = mood === 'wide' ? 0 : E.half, off = Math.floor((w - E.iris) / 2);
        px(m(0, w), y0, w, h, '#fffaf2');
        px(m(off, E.iris), y0 + 1, E.iris, h - 1, iris[0]); px(m(off, E.iris), y0 + h - 3, E.iris, 3, iris[1]);
        px(m(off + Math.floor(E.iris / 2) - 1, 3), y0 + 2, 3, Math.max(3, h - 4), '#1d1210');
        px((s ? 34 + E.gap : 34 - E.gap - w) + off + 1, y0 + 1 + half, 2, 2, '#ffffff');
        // rounded corners
        for (const x of [0, w - 1]) { px(m(x, 1), y0, 1, 2, skin.base); px(m(x, 1), y0 + h - 1, 1, 1, skin.base); }
        if (half) px(m(0, w), y0, w, half, skin.shade); // relaxed lid
        if (E.shadow) px(m(1, w - 1), y0 - 3, w - 1, 2, skin.blush);
        px(m(1, w - 2), y0 + half - 1, w - 2, 2, INK); px(m(0, 1), y0 + half + 1, 1, 1, INK); px(m(w - 1, 1), y0 + half + 1, 1, 1, INK);
        if (E.lash >= 1) px(m(w, 1), y0 - 1, 1, 2, INK);
        if (E.lash >= 2) { px(m(w, 2), y0, 2, 1, INK); px(m(w + 1, 1), y0 - 2, 1, 2, INK); }
        px(m(1, w - 2), y0 + h, w - 2, 1, skin.shade);
      }
      if (E.lines) for (const [dx, y] of [[2, 35], [3, 38], [2, 41]]) px(m(w + dx - 1, 3), y, 3, 1, skin.shade);
      const [th, lift, tilt] = E.brow, by = 25 + lift - (mood === 'wide' ? 4 : mood === 'happy' ? 2 : 0) - Math.max(0, E.h - 9) + (th > 2 ? 0 : 1);
      px(m(0, 3), by - (tilt > 0 ? tilt - 1 : tilt), 3, th, brow); px(m(3, w - 5), by - 1, w - 5, th, brow); px(m(w - 2, 3), by + (tilt >= 0 ? 1 : 0), 3, Math.max(1, th - 1), brow);
      px(m(5, 8), 45, 8, 4, skin.blush);
    }
    px(32, 40, 4, 5, skin.shade); px(33, 38, 3, 5, skin.light);
  });
}

// Lower-face covering. Same function as the head, pushed out a touch, with a
// nose ridge — so it sits below the eyes and follows the jaw like cloth.
export function maskPoint(theta, y, s) {
  const yy = Math.max(y, -0.115);
  const [rx, rz, zc] = headDim(yy);
  const tuck = 1 - Math.max(0, -0.115 - y) * 2.3; // narrows under the chin
  const nose = 0.02 * Math.exp(-((theta / 0.24) ** 2)) * Math.exp(-(((y + 0.045) / 0.045) ** 2));
  return [Math.sin(theta) * rx * s * tuck, y, zc + Math.cos(theta) * rz * s * tuck + nose];
}

export function tube(points, r, color) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 8, r, 5);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color }));
}

export function surgicalMask(map, strap) {
  const g = new THREE.Group(), W = 1.18;
  // the last row folds in under the chin so it never looks hollow from below
  const cloth = new THREE.Mesh(patch(16, 10, (a, row) => {
    const under = row > 0.95, b = Math.min(1, row / 0.9);
    const t = (a - 0.5) * 2 * W, k = Math.abs(t) / W;
    const top = -0.006 - 0.034 * k * k, bot = -0.186 + 0.078 * k * k;
    const pleat = 1.075 + 0.01 * Math.sin(b * Math.PI * 6) * (1 - k);
    const [x, y, z] = maskPoint(t, top + (bot - top) * b, pleat);
    if (under) return [x * 0.45, Math.max(y, -0.17) + 0.02, 0.012 + (z - 0.012) * 0.4, 0.5 + t / 2.4, 0.02, 0.8];
    return [x, y, z, 0.5 + t / 2.4, 1 - b];
  }), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  cloth.castShadow = true;
  g.add(cloth);
  for (const s of [-1, 1]) for (const [y, ey] of [[-0.042, 0.03], [-0.1, -0.045]]) {
    const p = maskPoint(s * W, y, 1.07), q = maskPoint(s * 1.4, (y + ey) / 2, 1.08);
    g.add(tube([p, q, [s * 0.166, ey, -0.012]], 0.0045, strap));
  }
  return g;
}

export function bandana(map) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(patch(34, 10, (a, row) => {
    const under = row > 0.95, b = Math.min(1, row / 0.9);
    const t = (a - 0.5) * Math.PI * 2, k = Math.abs(t) / Math.PI, f = clamp01(1 - Math.abs(t) / 1.25);
    const top = -0.004 - 0.03 * Math.min(1, k * 2.4) + 0.012 * k;
    const bot = -0.095 - 0.155 * Math.pow(f, 0.85); // drapes to a point over the neck
    const y = top + (bot - top) * b;
    const s = 1.09 + 0.1 * k + 0.012 * Math.sin(t * 7 + b * 5) * b;
    const [x, yy, z] = maskPoint(t, y, s);
    if (under && f > 0) return [x * 0.55, -0.15, 0.02 + z * 0.3, a * 2.5, y * 4.2, 0.8];
    return [x, yy, z + 0.02 * f * b, a * 2.5, y * 4.2];
  }, { closed: true }), mat);
  cloth.castShadow = true;
  g.add(cloth);
  // knot and two tails at the back
  const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 1), mat);
  knot.position.set(0, -0.055, -0.19);
  g.add(knot);
  const tails = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.012, -0.065, -0.195);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.17, 4).scale(1, 1, 0.3).rotateZ(Math.PI).translate(0, -0.085, 0), mat);
    t.castShadow = true;
    pivot.add(t);
    pivot.rotation.set(0.5, 0, s * 0.45);
    g.add(pivot);
    return pivot;
  });
  g.userData.tails = tails;
  return g;
}

// Hair cap from the crown down to a hairline that depends on angle
export function hairCap(color, hairline, thickness, strands = 26) {
  const c = new THREE.Color(color);
  const g = patch(52, 11, (a, b) => {
    const t = (a - 0.5) * Math.PI * 2;
    const fold = b > 0.95; // last row tucks back in to give the edge thickness
    const v = Math.min(1, b / 0.91);
    const low = hairline(t);
    const y = 0.19 + (low - 0.19) * Math.pow(v, 0.8);
    const lock = 0.014 * Math.sin(t * strands * 0.5) * v;
    const s = fold ? 1.005 : thickness(t, v) + lock;
    const [x, yy, z] = onHead(t, y, s);
    const shade = 0.88 + 0.2 * Math.sin(t * strands * 0.5 + 0.6) * (0.4 + 0.6 * v) + 0.12 * (1 - v);
    return [x, yy + (fold ? 0 : 0.012 * (1 - v)), z, 0, 0, shade];
  }, { closed: true });
  tintGeo(g, c);
  return g;
}
function tintGeo(g, c) {
  const a = g.attributes.color;
  for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b);
}
// A lock of hair: tapered tube, flattened
export function lock(points, r0, color, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 8, 1, sides), p = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  const col = new Float32Array(p.count * 3), c = new THREE.Color(color);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    curve.getPointAt(t, q);
    const r = r0 * Math.sin(Math.PI * (0.18 + t * 0.82)) * (1 - t * 0.25) + 0.0015;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q);
      p.setXYZ(k, v.x, v.y, v.z);
      const sh = 0.86 + 0.22 * (j % 2);
      col.set([c.r * sh, c.g * sh, c.b * sh], k * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- assembly

export function assemble({ skinHex, parts, clothMap, cloth, face, hair, mask, scale }) {
  const group = new THREE.Group(), pose = new THREE.Group();
  group.add(pose);
  const bones = makeSkeleton();
  const list = NAMES.map((n) => bones[n]);
  pose.add(bones.hips);
  pose.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);

  const add = (geos, material) => {
    const m = new THREE.SkinnedMesh(mergeGeometries(geos), material);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    pose.add(m);
    m.bind(skeleton, new THREE.Matrix4());
    return m;
  };
  // faint woven noise keeps large flat colours from looking like plastic
  const weave = pixelTexture(16, 16, (ctx) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      const v = 236 + ((x * 7 + y * 13) % 5) * 4;
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, 1, 1);
    }
  }, { repeat: true });
  add(parts, new THREE.MeshLambertMaterial({ vertexColors: true, map: weave }));
  if (cloth) add(cloth, new THREE.MeshLambertMaterial({ map: clothMap, vertexColors: true, side: THREE.DoubleSide }));

  const faceMat = new THREE.MeshLambertMaterial({ map: face.open });
  const head = new THREE.Mesh(headGeometry(), faceMat);
  head.castShadow = true;
  bones.head.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), new THREE.MeshLambertMaterial({ color: skinHex }));
    ear.scale.set(0.5, 1.15, 0.8);
    ear.position.set(s * 0.151, -0.012, -0.004);
    bones.head.add(ear);
  }
  const hairMesh = hair.length ? new THREE.Mesh(mergeGeometries(hair.map((g) => { g.deleteAttribute('uv'); return g; })),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })) : new THREE.Group();
  hairMesh.castShadow = true;
  bones.head.add(hairMesh, mask);
  bones.head.scale.setScalar(1.12); // a touch of storybook proportion

  group.scale.setScalar(scale);
  group.userData.rig = {
    pose, bones, face, faceMat, mood: 'open', blink: 1.2 + Math.random() * 3, phase: 0, move: 0, target: 'stand',
    tails: mask.userData.tails ?? [], pigtails: [], look: new THREE.Vector2(), t: Math.random() * 10
  };
  return group;
}

export function faces(skin, iris, brow, style) {
  return { paint: { skin, iris, brow, style }, ...Object.fromEntries(['open', 'blink', 'happy', 'wide'].map((m) => [m, faceTexture(skin, iris, brow, style, m)])) };
}

// The ring: a brilliant-cut stone in the 8-bit game's icy blue, a size or two
// bigger than strictly tasteful. Facets flash as it turns, and it twinkles.
function buildRing() {
  const ring = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: 0xf2c84b, emissive: 0x6b4a08 });
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0048, 8, 20), gold));
  const cut = new THREE.LatheGeometry([[0, 0], [0.031, 0.026], [0.031, 0.029], [0.019, 0.041], [0, 0.041]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const time = { value: 0 };
  const gem = new THREE.Mesh(cut, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: 'varying vec3 vP; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float time; varying vec3 vP;
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));      // one flat normal per facet
        vec3 r = reflect(normalize(vP), n);
        float glint = 0.5 + 0.5 * sin(dot(r, vec3(9.0, 13.0, 7.0)) + time * 1.6);
        vec3 c = mix(vec3(0.16, 0.48, 0.86), vec3(0.62, 0.88, 1.0), smoothstep(0.1, 0.6, glint));
        c = mix(c, vec3(1.0), smoothstep(0.72, 0.9, glint));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  gem.position.y = 0.017;
  for (let i = 0; i < 4; i++) { // claws
    const claw = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0028, 0.034, 5).translate(0, 0.017, 0), gold), arm = new THREE.Group();
    claw.rotation.z = -0.86; claw.position.y = 0.016;
    arm.add(claw); arm.rotation.y = Math.PI / 8 + i * Math.PI / 2; ring.add(arm);
  }
  // four-point stars that flare in turn, sized to read from across the meadow
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(32, 0);
  x.quadraticCurveTo(33.5, 30.5, 64, 32); x.quadraticCurveTo(33.5, 33.5, 32, 64); x.quadraticCurveTo(30.5, 33.5, 0, 32); x.quadraticCurveTo(30.5, 30.5, 32, 0); x.fill();
  const map = new THREE.CanvasTexture(c), eye = new THREE.Vector3(), at = new THREE.Vector3();
  const stars = [[0.012, 0.062, 0.012, 0], [-0.026, 0.05, 0.008, 1.3], [0.024, 0.048, -0.016, 2.1]].map(([px, py, pz, offset]) => {
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    star.position.set(px, py, pz); star.scale.setScalar(0.001); star.userData.offset = offset;
    ring.add(star); return star;
  });
  gem.onBeforeRender = (renderer, scene, camera) => {
    time.value = performance.now() / 1000;
    const far = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(at.setFromMatrixPosition(gem.matrixWorld));
    for (const star of stars) {
      const t = ((time.value + star.userData.offset) % 2.6) / 0.7, flare = t < 1 ? Math.sin(t * Math.PI) : 0;
      star.scale.setScalar(0.001 + flare * (0.05 + 0.022 * far)); star.material.rotation = t * 0.35;
    }
  };
  ring.add(gem);
  return ring;
}

// The lead's build: round and storybook, with a grown woman's figure
const F = { bust: 0.36, waist: 0.9, hip: 1.03, head: 1.12, scale: 0.98 };

export function buildHeroine() {
  const wst = F.waist, hp = F.hip;
  const skin = 0xf6c9a0, brown = 0x7d431d;
  const gingham = pixelTexture(8, 8, (ctx) => {
    ctx.fillStyle = '#fbf1e2'; ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = '#e58a82'; ctx.fillRect(0, 0, 4, 8); ctx.fillRect(0, 0, 8, 4);
    ctx.fillStyle = '#c4242c'; ctx.fillRect(0, 0, 4, 4);
  }, { repeat: true });
  const skirtW = (px) => {
    const l = clamp01(0.5 + px * 4.5);
    return { hips: 0.42, thighL: 0.58 * l, thighR: 0.58 * (1 - l) };
  };
  const W = 0xffffff, cream = 0xfff4e0, red = 0xc4242c;
  const cloth = [
    loft([ // bodice into skirt
      [0, 1.075, 0, 0.085, 0.062, { chest: 1 }, W], [0, 1.045, 0.002, 0.138, 0.088, { chest: 1 }, W],
      [0, 0.97, 0.008, 0.142, 0.104, { chest: 1 }, W], [0, 0.925, 0.006, 0.133, 0.1, { chest: 1 }, W], [0, 0.875, 0.004, 0.118 * (wst + 1) / 2, 0.092, { spine: 0.6, chest: 0.4 }, W],
      [0, 0.815, 0, 0.108 * wst, 0.084 * wst, { spine: 1 }, W], [0, 0.79, 0, 0.116 * wst, 0.092 * wst, { spine: 0.6, hips: 0.4 }, W],
      [0, 0.72, 0, 0.17 * hp, 0.142 * hp, { hips: 1 }, W], [0, 0.6, 0, 0.222 * hp, 0.19 * hp, (x) => ({ ...skirtW(x), hips: 0.9 }), W],
      [0, 0.47, 0, 0.265, 0.232, skirtW, W], [0, 0.375, 0, 0.292, 0.26, skirtW, W]
    ], { sides: 24, uvScale: 13, wave: (a, i) => {
      if (i > 6) return 1 + 0.05 * Math.sin(a * 8) * ((i - 6) / 4);
      const t = Math.abs(a > Math.PI ? a - Math.PI * 2 : a);
      return 1 + F.bust * [0, 0.35, 1, 0.92, 0.2, 0, 0][i] * Math.exp(-((t - 0.42) ** 2) / 0.2);
    } }),
    ...[-1, 1].map((s) => loft([ // puffed sleeves
      [s * 0.12, 1.085, 0, 0.045, 0.055, { chest: 0.7, [s > 0 ? 'armL' : 'armR']: 0.3 }, W],
      [s * 0.152, 1.055, 0, 0.074, 0.076, { chest: 0.25, [s > 0 ? 'armL' : 'armR']: 0.75 }, W],
      [s * 0.168, 0.985, 0, 0.079, 0.08, { [s > 0 ? 'armL' : 'armR']: 1 }, W],
      [s * 0.177, 0.935, 0, 0.056, 0.058, { [s > 0 ? 'armL' : 'armR']: 1 }, W]
    ], { sides: 12, uvScale: 6 }))
  ];
  const parts = [
    loft(neckRings(skin)),
    loft([[0, 1.085, 0.002, 0.074, 0.066, { chest: 1 }, cream], [0, 1.05, 0.008, 0.112, 0.094, { chest: 1 }, cream]], { sides: 14 }), // collar
    loft([[0, 0.825, 0, 0.114 * wst, 0.09 * wst, { spine: 1 }, red], [0, 0.785, 0, 0.12 * wst, 0.096 * wst, { spine: 0.6, hips: 0.4 }, red]], { sides: 16 }), // sash
    loft([[0, 0.385, 0, 0.291, 0.259, skirtW, red], [0, 0.352, 0, 0.3, 0.268, skirtW, red]], { sides: 24, wave: (a) => 1 + 0.05 * Math.sin(a * 8) }),
    ...[-1, 1].flatMap((s) => [
      loft(armRings(s, skin, cream, 0.93)), thumb(s, skin),
      loft(legRings(s, 0x35508c, 0.86)), ...shoe(s, 0x7b4a26, 0x3d2817, 0.17)
    ])
  ];

  // Hair: soft parted fringe, tucked behind the ears, low to the nape
  const hair = [hairCap(brown,
    (t) => {
      const k = Math.abs(t);
      if (k < 0.95) return 0.104 + 0.012 * Math.sin(t * 9 + 0.8) - 0.07 * (k / 0.95) ** 2;
      if (k < 1.5) return 0.027 - 0.06 * ((k - 0.95) / 0.55);
      return -0.033 - 0.105 * clamp01((k - 1.5) / 0.7);
    },
    (t, v) => 1.09 + 0.035 * v + 0.05 * clamp01(-Math.cos(t)), 30)];
  hair.push(lock([[0.07, 0.17, 0.09], [0.12, 0.09, 0.125], [0.155, -0.02, 0.085], [0.152, -0.1, 0.06]], 0.022, brown),
    lock([[-0.05, 0.17, 0.1], [-0.115, 0.1, 0.13], [-0.155, -0.02, 0.085], [-0.152, -0.09, 0.06]], 0.022, brown));

  const dots = pixelTexture(64, 40, (ctx) => {
    ctx.fillStyle = '#cf2440'; ctx.fillRect(0, 0, 64, 40);
    ctx.fillStyle = '#b51c36'; for (let y = 9; y < 40; y += 11) ctx.fillRect(0, y, 64, 1);
    // small scattered dots, kept off the top edge — see the note in characters.js
    ctx.fillStyle = '#ffdcdc';
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) ctx.fillRect(3 + i * 11 + (row % 2) * 5, 7 + row * 9, 2, 2);
  });
  const g = assemble({
    skinHex: skin, parts, cloth, clothMap: gingham, hair, mask: surgicalMask(dots, 0xf4e6e0), scale: F.scale,
    face: faces({ base: '#f6c9a0', shade: '#e2a97f', light: '#ffdcb8', blush: '#f0a58c' }, ['#7a4a22', '#a9703a'], '#5a2f14', 'heroine')
  });

  g.userData.rig.bones.head.scale.setScalar(F.head);

  // Pigtails on their own pivots so they can bounce
  const rig = g.userData.rig, hm = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.152, -0.005, -0.075);
    const tail = new THREE.Mesh(mergeGeometries([
      lock([[0, 0.01, 0], [s * 0.06, 0.01, -0.02], [s * 0.095, -0.08, -0.02], [s * 0.075, -0.2, 0.005], [s * 0.1, -0.29, 0.02]], 0.062, brown, 8),
      lock([[0, 0, 0], [s * 0.04, -0.03, -0.03], [s * 0.06, -0.12, -0.035], [s * 0.045, -0.24, -0.02]], 0.045, brown, 7)
    ]), hm);
    tail.castShadow = true;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.013, 6, 9), new THREE.MeshLambertMaterial({ color: 0xc4242c }));
    tie.rotation.y = Math.PI / 2; tie.position.x = s * 0.018;
    pivot.add(tail, tie);
    rig.bones.head.add(pivot);
    rig.pigtails.push({ pivot, s, v: 0, a: 0 });
  }

  // The ring (hidden until she says yes)
  const ring = buildRing();
  ring.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis( // round the finger, stone outward
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  ring.position.set(0.012, -0.105, 0.012);
  ring.visible = false;
  rig.bones.handL.add(ring);
  rig.ring = ring;

  // Her net (only shown in the ending)
  const net = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.1, 6), new THREE.MeshLambertMaterial({ color: 0xa87a48 }));
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 16), pole.material);
  hoop.position.y = 0.7;
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.168, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.7),
    new THREE.MeshLambertMaterial({ color: 0xfffdf2, wireframe: true, transparent: true, opacity: 0.75 }));
  bag.position.y = 0.7;
  net.add(pole, hoop, bag);
  net.position.set(0, -0.07, 0.02);
  net.rotation.x = Math.PI / 2;
  net.visible = false;
  net.traverse((o) => { o.castShadow = true; });
  rig.bones.handR.add(net);
  rig.net = net;
  return g;
}

export function buildHero() {
  const skin = 0xf3c49a, shirt = 0x3f78a8, sleeve = 0x5594c4, jean = 0x2b4470, dark = 0x2a211d;
  const hem = (px) => {
    const l = clamp01(0.5 + px * 5);
    return { hips: 0.62, thighL: 0.38 * l, thighR: 0.38 * (1 - l) };
  };
  const parts = [
    loft([ // shirt, untucked
      [0, 0.585, 0, 0.168, 0.134, hem, shirt], [0, 0.63, 0, 0.163, 0.127, hem, shirt], [0, 0.74, 0, 0.143, 0.107, { hips: 0.4, spine: 0.6 }, shirt],
      [0, 0.86, 0, 0.144, 0.102, { spine: 0.6, chest: 0.4 }, shirt], [0, 0.98, 0.004, 0.166, 0.112, { chest: 1 }, shirt],
      [0, 1.05, 0, 0.15, 0.092, { chest: 1 }, shirt], [0, 1.09, -0.002, 0.078, 0.064, { chest: 1 }, shirt], [0, 1.1, 0, 0.056, 0.055, { chest: 0.8, neck: 0.2 }, 0x2f5f88]
    ], { sides: 16 }),
    loft([[0, 0.61, 0, 0.12, 0.09, { hips: 1 }, jean], [0, 0.57, 0, 0.1, 0.08, { hips: 1 }, jean], [0, 0.56, 0, 0.001, 0.001, { hips: 1 }, jean]], { sides: 12 }),
    loft(neckRings(skin)),
    // placket and two buttons
    loft([[0, 1.075, 0.064, 0.016, 0.012, { chest: 1 }, 0x2f5f88], [0, 1.0, 0.11, 0.016, 0.01, { chest: 1 }, 0x2f5f88], [0, 0.94, 0.112, 0.016, 0.006, { chest: 1 }, 0x2f5f88]], { sides: 6 }),
    ...[-1, 1].flatMap((s) => [
      loft(armRings(s, skin, sleeve, 0.76).map((r) => { r[3] *= 1.1; r[4] *= 1.1; return r; })), thumb(s, skin),
      loft(legRings(s, jean, 1.04)), ...shoe(s, 0x34302e, 0xe9e2d4, 0.1)
    ])
  ];

  const hair = [hairCap(dark,
    (t) => {
      const k = Math.abs(t);
      if (k < 0.9) return 0.112 + 0.014 * Math.sin(t * 8 + 2) - 0.045 * (k / 0.9) ** 2;
      if (k < 1.35) return 0.062 - 0.075 * ((k - 0.9) / 0.45);           // sideburns
      if (k < 1.75) return -0.013 + 0.055 * Math.sin(((k - 1.35) / 0.4) * Math.PI); // round the ear
      return -0.013 - 0.1 * clamp01((k - 1.75) / 0.5);
    },
    (t, v) => 1.08 + 0.05 * (1 - v) + 0.04 * clamp01(-Math.cos(t)), 22)];
  // Tousled top
  // overlapping locks swept forward and to one side
  for (const [x, z, dx, dz, h, r] of [
    [0.05, -0.02, 0.075, 0.1, 0.02, 0.052], [0.0, 0.0, 0.06, 0.135, 0.03, 0.054], [-0.06, 0.0, 0.02, 0.135, 0.028, 0.054],
    [-0.09, -0.02, -0.05, 0.11, 0.012, 0.05], [0.09, -0.03, 0.06, 0.05, 0.0, 0.048],
    [0.03, -0.08, 0.07, 0.08, 0.035, 0.055], [-0.04, -0.08, 0.05, 0.1, 0.04, 0.056], [-0.08, -0.08, -0.05, 0.06, 0.015, 0.05],
    [0.0, -0.11, 0.05, -0.05, 0.02, 0.05]
  ]) hair.push(lock([[x, 0.135, z], [x + dx * 0.45, 0.178 + h * 0.8, z + dz * 0.45], [x + dx * 0.85, 0.172 + h * 0.8, z + dz * 0.9], [x + dx * 1.15, 0.125 + h * 0.5, z + dz * 1.2]], r, dark, 7));

  const tie = pixelTexture(96, 64, (ctx) => {
    // spiral-fold tie-dye, sampled per texel so the bands bleed
    const pal = [[123, 88, 214], [70, 110, 226], [236, 72, 160], [250, 196, 226], [160, 120, 232], [92, 190, 226]];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) {
      let best = 1e9, d2 = 0, a = 0;
      for (const [cx, cy] of [[20, 22], [68, 44], [70, 6], [116, 22], [-28, 44], [20, 86]]) {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < best) { best = d; d2 = Math.sqrt(d); a = Math.atan2(y - cy, x - cx); }
      }
      const f = (d2 * 0.17 + (a / (Math.PI * 2)) * 6 + 0.35 * Math.sin(a * 9 + d2 * 0.4) + 60) % 6;
      const i = Math.floor(f), t = f - i, p = pal[i], q = pal[(i + 1) % 6], k = t < 0.55 ? 0 : (t - 0.55) / 0.45;
      ctx.fillStyle = `rgb(${p.map((v, n) => Math.round(v + (q[n] - v) * k)).join(',')})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }, { repeat: true });

  const g = assemble({
    skinHex: skin, parts, hair, mask: bandana(tie), scale: 1.06,
    face: faces({ base: '#f3c49a', shade: '#dba277', light: '#ffd8b2', blush: '#eda789' }, ['#3f6a8c', '#6fa0c0'], '#241a16', 'hero')
  });

  // Ring box, held in the right hand during the proposal
  const rig = g.userData.rig, box = new THREE.Group(), velvet = new THREE.MeshLambertMaterial({ color: 0x8c1f38 });
  box.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.08), velvet));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.08).translate(0, 0.015, 0.04), velvet);
  lid.position.set(0, 0.024, -0.04); lid.rotation.x = -1.75;
  const ring = buildRing();
  ring.position.y = 0.032;
  box.add(lid, ring);
  box.visible = false;
  box.position.set(0, -0.12, 0.06);
  box.rotation.x = Math.PI / 2 + 0.1;
  rig.bones.handR.add(box);
  rig.box = box;
  return g;
}

// ---------------------------------------------------------------- animation

// Bone rotations [x, y, z] per pose. Arms/legs hang along -y, so negative x
// swings them forward. `drop` lowers the hips; `tilt` leans the whole figure.
const P = {
  stand: { armL: [0, 0, 0.02], armR: [0, 0, -0.02], foreL: [-0.18, 0, 0], foreR: [-0.18, 0, 0] },
  sit: {
    // one leg stretched out, the other knee up with its foot flat
    drop: 0.53, spine: [-0.16, 0, 0], chest: [0.05, 0, 0], neck: [0.12, 0, 0],
    thighL: [-2.05, 0, 0.1], shinL: [1.05, 0, 0], footL: [1.0, 0, 0], thighR: [-1.56, 0, -0.16], shinR: [0.05, 0, 0], footR: [0.1, 0, 0],
    armL: [0.5, 0, 0.26], armR: [0.5, 0, -0.26], foreL: [-0.05, 0, 0], foreR: [-0.05, 0, 0]
  },
  lie: { drop: 0, tilt: -Math.PI / 2, armL: [0.05, 0, 0.32], armR: [0.05, 0, -0.32], foreL: [-0.25, 0, 0], foreR: [-0.25, 0, 0], thighL: [-0.1, 0, 0.06], thighR: [-0.5, 0, -0.04], shinR: [0.85, 0, 0] },
  lieReachL: { drop: 0, tilt: -Math.PI / 2, armL: [-1.35, 0, 0.42], foreL: [-0.35, 0, 0], armR: [0.05, 0, -0.32], foreR: [-0.25, 0, 0], thighR: [-0.5, 0, -0.04], shinR: [0.85, 0, 0], neck: [0, 0.35, 0] },
  lieReachR: { drop: 0, tilt: -Math.PI / 2, armR: [-1.35, 0, -0.42], foreR: [-0.35, 0, 0], armL: [0.05, 0, 0.32], foreL: [-0.25, 0, 0], thighL: [-0.45, 0, 0.04], shinL: [0.8, 0, 0], neck: [0, -0.35, 0] },
  heart: { armR: [-0.75, 0, 0.5], foreR: [-1.55, 0, 0.5], armL: [-0.45, 0, 0.1], foreL: [-0.7, 0, 0], neck: [0.05, 0, 0] },
  kneel: {
    drop: 0.3, spine: [0.05, 0, 0], neck: [-0.3, 0, 0],
    thighL: [-1.45, 0.1, 0.05], shinL: [1.42, 0, 0], thighR: [0.14, 0, -0.03], shinR: [1.5, 0, 0], footR: [0.5, 0, 0],
    armR: [-0.95, 0, 0.12], foreR: [-0.7, 0, 0.1], armL: [-0.8, 0, -0.28], foreL: [-0.85, 0, -0.25]
  },
  gasp: { armL: [-0.95, 0, -0.35], foreL: [-1.75, 0, -0.2], armR: [-0.95, 0, 0.35], foreR: [-1.75, 0, 0.2], neck: [0.16, 0, 0], spine: [-0.05, 0, 0] },
  hug: { armL: [-1.3, 0, -0.32], foreL: [-0.75, 0, -0.35], armR: [-1.15, 0, 0.32], foreR: [-0.85, 0, 0.35], spine: [0.1, 0, 0], neck: [0.1, 0, 0.18] },
  present: { armL: [-1.1, 0, -0.1], foreL: [-0.55, 0, 0], armR: [0.02, 0, -0.04], foreR: [-0.2, 0, 0], neck: [0.2, 0, 0] },
  // supporting cast
  sketch: { // cross-legged on the grass, book in the lap
    drop: 0.55, spine: [0.1, 0, 0], neck: [0.2, 0, 0],
    thighL: [-1.5, 0, 0.75], shinL: [0, 0, -1.9], thighR: [-1.5, 0, -0.75], shinR: [0, 0, 2.2],
    armL: [-0.55, 0, 0.12], foreL: [-1.0, 0, -0.5], armR: [-0.7, 0, -0.1], foreR: [-0.95, 0, 0.35]
  },
  sketchUp: { // looks up from the page to talk
    drop: 0.55, spine: [0.02, 0, 0], neck: [-0.12, 0, 0.06],
    thighL: [-1.5, 0, 0.75], shinL: [0, 0, -1.9], thighR: [-1.5, 0, -0.75], shinR: [0, 0, 2.2],
    armL: [-0.55, 0, 0.12], foreL: [-1.0, 0, -0.5], armR: [-0.35, 0, -0.3], foreR: [-1.5, 0, -0.2]
  },
  cheer: { armL: [-0.15, 0, 2.55], foreL: [-0.15, 0, 0.2], armR: [-0.15, 0, -2.55], foreR: [-0.15, 0, -0.2], neck: [-0.12, 0, 0] },
  coffee: { armR: [-0.7, 0, 0.12], foreR: [-1.25, 0, 0.25], armL: [0.1, 0, 0.18], foreL: [-0.5, 0, -0.5], hips: [0, 0, 0.03] },
  fish: { armR: [-0.75, 0, 0.18], foreR: [-0.75, 0, 0.1], armL: [-0.6, 0, -0.3], foreL: [-1.0, 0, -0.25], spine: [0.04, 0, 0], neck: [0.12, 0, 0] },
  lean: { spine: [0.24, 0, 0], neck: [-0.2, 0, 0], armL: [-0.75, 0, 0.3], foreL: [-0.75, 0, -0.5], armR: [-0.75, 0, -0.3], foreR: [-0.75, 0, 0.5] },
  netReady: { armR: [-0.85, 0, 0.1], foreR: [-0.55, 0, 0], armL: [-0.7, 0, -0.35], foreL: [-0.9, 0, 0], spine: [0.22, 0, 0], thighL: [-0.35, 0, 0], shinL: [0.35, 0, 0], thighR: [0.12, 0, 0], shinR: [0.25, 0, 0], drop: 0.035, neck: [-0.1, 0, 0] },
  netLow: { armR: [0.05, 0, -0.1], foreR: [-0.1, 0, 0], foreL: [-0.2, 0, 0], neck: [0.12, 0, 0] }
};

export const POSES = Object.keys(P);

export function setPose(group, name, mood = null) {
  const rig = group.userData.rig;
  rig.target = name;
  rig.wantMood = mood;
}

const e = new THREE.Euler(), q = new THREE.Quaternion();

// speed: world units/sec the character is travelling (0 = idle)
export function animate(group, dt, speed = 0) {
  const rig = group.userData.rig, b = rig.bones, p = P[rig.target] ?? P.stand;
  rig.t += dt;
  rig.move += (clamp01(speed / 3) - rig.move) * Math.min(1, dt * 9);
  rig.phase += dt * (5 + speed * 1.05) * (rig.move > 0.02 ? 1 : 0);
  const m = rig.move, run = clamp01((speed - 6) / 5), k = 1 - Math.exp(-dt * 9);
  const s = Math.sin(rig.phase), c = Math.cos(rig.phase), breathe = Math.sin(rig.t * 1.9);

  for (const n of NAMES) {
    let [x, y, z] = p[n] ?? [0, 0, 0];
    if (n === 'chest') x += breathe * 0.018;
    if (n === 'neck') { x += Math.sin(rig.t * 0.7) * 0.03; y += Math.sin(rig.t * 0.43) * 0.07; }
    if (m > 0.01) {
      const stride = 0.55 + run * 0.35;
      if (n === 'thighL') x += -s * stride * m;
      if (n === 'thighR') x += s * stride * m;
      if (n === 'shinL') x += Math.max(0, c) * (0.85 + run * 0.5) * m + 0.08 * m;
      if (n === 'shinR') x += Math.max(0, -c) * (0.85 + run * 0.5) * m + 0.08 * m;
      if (n === 'armL') x += s * (0.5 + run * 0.4) * m;
      if (n === 'armR') x += -s * (0.5 + run * 0.4) * m;
      if (n === 'foreL' || n === 'foreR') x -= (0.25 + run * 0.9) * m;
      if (n === 'spine') { x += (0.05 + run * 0.12) * m; y += s * 0.1 * m; }
      if (n === 'chest') y -= s * 0.16 * m;
      if (n === 'hips') y = -s * 0.08 * m;
    }
    b[n].quaternion.slerp(q.setFromEuler(e.set(x, y, z)), n.startsWith('thigh') || n.startsWith('shin') ? Math.min(1, k * (1 + m * 3)) : k);
  }
  const drop = p.drop ?? 0;
  b.hips.position.y += (BONES.hips[2] - drop + Math.abs(c) * 0.035 * m - 0.015 * m - b.hips.position.y) * Math.min(1, k * 1.4);
  rig.pose.rotation.x += ((p.tilt ?? 0) - rig.pose.rotation.x) * k;

  // Loose bits lag behind: pigtails bounce, bandana tails flutter
  for (const t of rig.pigtails) {
    const want = Math.abs(c) * 0.32 * m + 0.05 * Math.sin(rig.t * 1.6 + t.s);
    t.v += ((want - t.a) * 90 - t.v * 9) * dt;
    t.a += t.v * dt;
    t.pivot.rotation.z = t.s * t.a;
    t.pivot.rotation.x = 0.3 * m + 0.04 * Math.sin(rig.t * 1.3);
  }
  rig.tails.forEach((t, i) => { t.rotation.x = 0.35 + 0.12 * Math.sin(rig.t * 3 + i * 2) + m * (0.7 + 0.2 * Math.sin(rig.t * 11 + i)); });

  // Blink, unless a mood is being held
  rig.blink -= dt;
  if (rig.blink < -0.13) rig.blink = 1.8 + Math.random() * 3.2;
  const mood = rig.wantMood === 'happy' ? 'happy' : rig.blink < 0 ? 'blink' : rig.wantMood ?? 'open';
  if (mood !== rig.mood) { rig.mood = mood; rig.faceMat.map = rig.face[mood]; }
}

// World position of a hand, for things that land on it
export function handPosition(group, side, out) {
  return group.userData.rig.bones[side === 'L' ? 'handL' : 'handR'].localToWorld(out.set(0, -0.09, 0));
}

// ---------------------------------------------------------------- ladybug

export function buildBug() {
  const g = new THREE.Group(), black = new THREE.MeshLambertMaterial({ color: 0x1b1718 });
  const shellMap = pixelTexture(32, 32, (ctx) => {
    ctx.fillStyle = '#e02a22'; ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#f4604e'; ctx.fillRect(0, 24, 32, 3);
    ctx.fillStyle = '#1b1718';
    for (const [x, y] of [[7, 8], [19, 5], [13, 15], [24, 14]]) ctx.fillRect(x, y, 5, 5);
  });
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6).scale(0.92, 0.5, 1.15), black);
  belly.position.y = 0.022;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), black);
  head.position.set(0, 0.027, 0.06);
  g.add(belly, head);
  for (const s of [-1, 1]) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshBasicMaterial({ color: 0xfff8ea }));
    spot.position.set(s * 0.016, 0.037, 0.074);
    const feeler = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.035, 4), black);
    feeler.position.set(s * 0.012, 0.055, 0.082); feeler.rotation.set(0.6, 0, -s * 0.5);
    g.add(spot, feeler);
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.035, 4), black);
      leg.position.set(s * 0.048, 0.012, 0.03 - i * 0.03); leg.rotation.z = s * 0.9;
      g.add(leg);
    }
  }
  const halves = [-1, 1].map((s) => {
    const half = new THREE.Group();
    half.position.set(0, 0.024, 0.04);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 8, 7, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, 0, Math.PI / 2).scale(1, 1, 1.15).translate(0, 0, -0.04),
      new THREE.MeshLambertMaterial({ map: shellMap, side: THREE.DoubleSide }));
    shell.castShadow = true;
    half.add(shell);
    g.add(half);
    return half;
  });
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8).scale(0.45, 1, 1).translate(0, -0.06, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    w.position.set(0, 0.05, 0.03);
    w.visible = false;
    g.add(w);
    return w;
  });
  g.userData.fly = (on, t) => {
    halves.forEach((h, i) => { const s = i ? 1 : -1; h.rotation.set(on ? 0.35 : 0, on ? -s * 0.85 : 0, on ? s * 0.5 : 0); });
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.visible = on; w.rotation.set(0, -s * 0.9, s * Math.sin(t * 60) * 0.6); });
  };
  g.userData.fly(false, 0);
  return g;
}
