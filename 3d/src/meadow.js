// The redesigned meadow: late-afternoon Long Meadow with real ground relief,
// wind-blown grass, a big sculpted oak, a treeline and a Brooklyn skyline.
// Still zero assets — geometry and chunky nearest-filtered pixel textures are
// generated here, which keeps it in the 8-bit family (and the low-res
// RuneScape / "Lost Boys" lane) while the lighting does the heavy lifting.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toX, toZ } from './state.js';

// ---------------------------------------------------------------- utilities

function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Cheap value noise
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v)
       + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}

export function pixelTexture(w, h, draw, { repeat = false, mip = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mip;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- layout

const OAK = { x: toX(295), z: toZ(150) };
export const BLANKET = { x: toX(290), z: toZ(270) };
const FENCE_X = 14.9;
export const GAP = { z0: toZ(165), z1: toZ(345) }; // opening in the east fence

// Worn footpath: in through the fence, past the oak, off to the south-west
const pathCurve = new THREE.CatmullRomCurve3([
  [46, -3], [30, 1.5], [17, 1.0], [10, 0.6], [4.5, 3.6], [-3, 4.6], [-9, 7.6], [-14, 13], [-20, 22]
].map(([x, z]) => new THREE.Vector3(x, 0, z)));
const pathPts = pathCurve.getSpacedPoints(160);
function pathDistance(x, z) {
  let best = 1e9;
  for (const p of pathPts) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// Ground height in world units. Gentle where she walks, rolling hills beyond.
export function meadowHeight(x, z) {
  let h = 0.16 * Math.sin(x * 0.33 + 1) * Math.cos(z * 0.29)
        + 0.07 * Math.sin(x * 0.85 + z * 0.4);
  h += 0.3 * Math.exp(-((x - OAK.x) ** 2 + (z - OAK.z) ** 2) / 9); // oak's knoll
  const out = Math.max(Math.abs(x) - 17, -z - 13, 0);
  if (out > 0) h += smooth(0, 40, out) * (2.2 + 1.6 * noise(x * 0.07 + 9, z * 0.07));
  return h;
}

// ---------------------------------------------------------------- ground

function buildGround() {
  // One painted texture for the whole area, ~14 texels per unit
  const SIZE = 72, RES = 1024;
  const grass = [[132, 154, 64], [152, 170, 72], [116, 140, 60], [176, 182, 84]];
  const dirt = [[190, 158, 106], [176, 142, 94], [204, 174, 122]];
  const map = pixelTexture(RES, RES, (ctx) => {
    const img = ctx.createImageData(RES, RES);
    // distance field at quarter res — evaluating the curve per texel is slow
    const q = RES / 4, dist = new Float32Array(q * q);
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) {
      dist[j * q + i] = pathDistance((i / q - 0.5) * SIZE, (j / q - 0.5) * SIZE);
    }
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
      const x = (i / RES - 0.5) * SIZE, z = (j / RES - 0.5) * SIZE;
      const n = noise(x * 0.35, z * 0.35), f = hash(i, j), m = noise(x * 1.7 + 40, z * 1.7);
      const qi = Math.min(q - 2, i >> 2), qj = Math.min(q - 2, j >> 2);
      const fx = (i & 3) / 4, fy = (j & 3) / 4;
      const d = (dist[qj * q + qi] * (1 - fx) + dist[qj * q + qi + 1] * fx) * (1 - fy)
              + (dist[(qj + 1) * q + qi] * (1 - fx) + dist[(qj + 1) * q + qi + 1] * fx) * fy;
      const edge = 0.95 + (m - 0.5) * 0.9 + (f - 0.5) * 0.35;
      const oak = Math.hypot(x - OAK.x, z - OAK.z);
      let c;
      if (d < edge || oak < 1.5 + m * 0.9) c = dirt[f < 0.6 ? 0 : f < 0.85 ? 1 : 2];
      else {
        c = grass[n + (f - 0.5) * 0.45 > 0.62 ? 1 : n + (f - 0.5) * 0.4 < 0.36 ? 2 : 0];
        if (f > 0.965) c = grass[3];
      }
      const o = (j * RES + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  map.anisotropy = 8;

  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 120, 120).rotateX(-Math.PI / 2);
  const far = new THREE.RingGeometry(34, 150, 48, 10).rotateX(-Math.PI / 2);
  for (const g of [geo, far]) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, meadowHeight(p.getX(i), p.getZ(i)) - (g === far ? 0.4 : 0));
    g.computeVertexNormals();
  }
  const near = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map }));
  near.receiveShadow = true;
  const distant = new THREE.Mesh(far, new THREE.MeshLambertMaterial({ color: 0xa3aa58 }));
  return [near, distant];
}

// ---------------------------------------------------------------- wind + grass

// Two-sided foliage normally shades its back faces black; leaves and grass
// glow through instead, so light both sides the same
const twoSided = (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
};

const wind = { value: 0 };
const playerPos = { value: new THREE.Vector3() };

function sway(material, amount, heightAttr) {
  material.onBeforeCompile = (s) => {
    twoSided(s);
    s.uniforms.uTime = wind;
    s.uniforms.uPlayer = playerPos;
    s.vertexShader = 'uniform float uTime; uniform vec3 uPlayer;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 rootPos = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
       float bend = ${heightAttr};
       float gust = sin(uTime * 1.6 + rootPos.x * 0.55 + rootPos.z * 0.35)
                  + 0.5 * sin(uTime * 3.7 + rootPos.x * 1.9 + rootPos.z);
       transformed.x += gust * bend * ${amount.toFixed(3)};
       vec2 away = rootPos.xz - uPlayer.xz;
       float push = smoothstep(0.75, 0.0, length(away)) * bend;
       transformed.xz += normalize(away + 0.001) * push * 0.35;
       transformed.y -= push * 0.12;`);
  };
  return material;
}

// Is this spot clear of the path, oak roots, blanket and the exit gap?
function grassy(x, z, margin = 1.15) {
  if (Math.hypot(x - OAK.x, z - OAK.z) < 1.9) return false;
  if (Math.hypot(x - toX(295) - 0.2, z - toZ(195) - 0.5) < 0.95) return false; // the ladybug's leaf
  if (Math.abs(x - BLANKET.x) < 1.5 && Math.abs(z - BLANKET.z) < 1.25) return false;
  return pathDistance(x, z) > margin + (noise(x * 1.7 + 40, z * 1.7) - 0.5) * 0.9;
}

function buildGrass(count) {
  // A tuft: five tapering blades fanned around the root
  const pos = [], col = [], nor = [];
  const r = rng(5);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + r(), lean = 0.05 + r() * 0.09, h = 0.2 + r() * 0.16, w = 0.026;
    const dx = Math.cos(a), dz = Math.sin(a), bx = dx * 0.04, bz = dz * 0.04;
    const px = -dz * w, pz = dx * w;
    const mid = [bx + dx * lean * 0.4, h * 0.55, bz + dz * lean * 0.4];
    const tip = [bx + dx * lean, h, bz + dz * lean];
    const A = [bx - px, 0, bz - pz], B = [bx + px, 0, bz + pz];
    const C = [mid[0] - px * 0.7, mid[1], mid[2] - pz * 0.7], D = [mid[0] + px * 0.7, mid[1], mid[2] + pz * 0.7];
    for (const v of [A, B, C, B, D, C, C, D, tip]) {
      pos.push(...v);
      const t = v[1] / 0.36;
      col.push(0.72 + t * 0.5, 0.76 + t * 0.4, 0.62 + t * 0.2);
      nor.push(0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mat = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    0.16, 'position.y');

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const tints = [0x9aab4a, 0xb2bc56, 0x86993f, 0xd0c868].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 6) {
    const x = -23 + r() * 46, z = -17 + r() * 34;
    const n = noise(x * 0.35, z * 0.35);
    if (r() > 0.35 + n * 0.9 || !grassy(x, z)) continue;
    const s = 0.65 + r() * 0.55 + smooth(0.55, 0.9, n) * 0.45;
    m.compose(new THREE.Vector3(x, meadowHeight(x, z) - 0.015, z),
      q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s, s * (0.8 + r() * 0.5), s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(tints[n > 0.62 ? 1 : n < 0.36 ? 2 : 0]).lerp(tints[3], r() * 0.35));
    i++;
  }
  mesh.count = i;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function buildFlowers(count) {
  // Stem + a slightly cupped ring of petals + a yellow eye
  const tint = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g.index ? g.toNonIndexed() : g;
  };
  const make = (petalHex, petals, len) => {
    const parts = [tint(new THREE.CylinderGeometry(0.008, 0.012, 0.32, 4).translate(0, 0.16, 0), 0x5f8a3a)];
    for (let i = 0; i < petals; i++) {
      const p = new THREE.CircleGeometry(0.034, 5).scale(0.75, len, 1).translate(0, 0.045 * len, 0);
      p.rotateX(-1.15).rotateY((i / petals) * Math.PI * 2).translate(0, 0.32, 0);
      parts.push(tint(p, petalHex));
    }
    parts.push(tint(new THREE.IcosahedronGeometry(0.022, 0).translate(0, 0.335, 0), 0xf2c230));
    return mergeGeometries(parts);
  };
  const kinds = [make(0xfffbf0, 8, 1.25), make(0xf6c93a, 5, 1), make(0xe8697f, 5, 1.2), make(0xa58be0, 6, 1.1)];
  const mat = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.12, 'position.y');
  const r = rng(77), group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  // Drifts of one kind rather than an even sprinkle
  for (const geo of kinds) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    let i = 0;
    while (i < count) {
      const cx = -18 + r() * 34, cz = -13 + r() * 26, n = 5 + Math.floor(r() * 9);
      for (let k = 0; k < n && i < count; k++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * 1.7, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        const s = grassy(x, z, 1.3) ? 0.75 + r() * 0.55 : 0;
        m.compose(new THREE.Vector3(x, meadowHeight(x, z), z), q.setFromAxisAngle(up, r() * 6.28),
          new THREE.Vector3(s, s, s));
        mesh.setMatrixAt(i++, m);
      }
    }
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

// ---------------------------------------------------------------- trees

let leafMat = null;
let barkMat = null;

function treeMaterials() {
  if (leafMat) return;
  const r = rng(31);
  const leaves = pixelTexture(32, 32, (ctx) => {
    ctx.clearRect(0, 0, 32, 32);
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 12;
      const x = Math.round(16 + Math.cos(a) * d), y = Math.round(16 + Math.sin(a) * d);
      const v = 185 + Math.floor(r() * 70);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x - 2, y - 1, 4, 2);
      ctx.fillRect(x - 1, y - 2, 2, 4);
    }
  });
  leafMat = new THREE.MeshLambertMaterial({
    map: leaves, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide
  });
  // Dissolve leaves that come between the camera and the girl, so walking
  // behind a tree never hides her
  leafMat.onBeforeCompile = (s) => {
    twoSided(s);
    s.uniforms.uPlayer = playerPos;
    s.uniforms.uTime = wind;
    s.vertexShader = 'uniform float uTime; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       transformed.x += sin(uTime * 1.3 + position.y * 1.7 + position.z) * 0.035;
       transformed.y += sin(uTime * 1.9 + position.x * 2.1) * 0.02;
       #ifdef USE_INSTANCING
         vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
       #else
         vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
       #endif`);
    s.fragmentShader = 'uniform vec3 uPlayer; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
       vec3 seg = uPlayer - cameraPosition;
       float along = clamp(dot(vW - cameraPosition, seg) / dot(seg, seg), 0.0, 1.0);
       float off = length(vW - (cameraPosition + seg * along));
       if (along < 0.93 && off < 1.7) {
         float cell = fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.99, 78.23))) * 43758.5);
         if (cell > smoothstep(0.7, 1.7, off)) discard;
       }`);
  };
  const bark = pixelTexture(32, 64, (ctx) => {
    for (let x = 0; x < 32; x++) for (let y = 0; y < 64; y++) {
      const ridge = Math.sin(x * 1.25 + Math.sin(y * 0.22) * 1.6) * 0.5 + 0.5;
      const v = 0.6 + ridge * 0.35 + (r() - 0.5) * 0.16;
      ctx.fillStyle = `rgb(${142 * v | 0},${110 * v | 0},${80 * v | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }, { repeat: true });
  barkMat = new THREE.MeshLambertMaterial({ map: bark });
}

// Tapered tube along a curve
function limb(points, r0, r1, sides = 8, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = Math.max(4, points.length * 3);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3(), c = new THREE.Vector3();
  const len = curve.getLength();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPointAt(t, c);
    let rad = r0 + (r1 - r0) * Math.pow(t, 0.8);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      const lobes = flare * Math.exp(-t * 7) * (0.65 + 0.55 * Math.cos((j / sides) * Math.PI * 10));
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(rad + lobes).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
      uv.setXY(k, (j / sides) * Math.max(1, Math.round(r0 * 7)), t * len * 0.9);
    }
  }
  g.computeVertexNormals();
  return g;
}

// Leaf cards around each clump, with normals pushed outward from the crown so
// the whole canopy shades as one soft volume
function canopy(clumps, density, palette, seed, cardSize = 0.95) {
  const r = rng(seed);
  const center = new THREE.Vector3();
  clumps.forEach((c) => center.add(new THREE.Vector3(c[0], c[1], c[2])));
  center.divideScalar(clumps.length);
  center.y -= 0.6;
  const lo = Math.min(...clumps.map((c) => c[1] - c[3])), hi = Math.max(...clumps.map((c) => c[1] + c[3]));
  const [dark, midC, light] = palette.map((c) => new THREE.Color(c));
  const pos = [], nor = [], col = [], uv = [];
  const d = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(),
    p = new THREE.Vector3(), c = new THREE.Color();
  const card = (size, facing) => {
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(facing).normalize().multiplyScalar(size);
    b.copy(facing).cross(a).normalize().multiplyScalar(size);
    const V = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [sx, sy, u, w] of V) {
      pos.push(p.x + a.x * sx + b.x * sy, p.y + a.y * sx + b.y * sy, p.z + a.z * sx + b.z * sy);
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
      uv.push(u, w);
    }
  };
  for (const [cx, cy, cz, cr] of clumps) {
    const count = Math.round(cr * cr * density);
    for (let i = 0; i < count; i++) {
      d.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
      const depth = 0.55 + 0.5 * Math.sqrt(r());
      p.set(cx, cy, cz).addScaledVector(d, cr * depth);
      p.y -= d.y < -0.3 ? cr * 0.15 * d.y : 0;
      n.copy(p).sub(center).normalize().multiplyScalar(0.8).add(d.clone().multiplyScalar(0.6));
      n.y += 0.25;
      n.normalize();
      const h = clamp01((p.y - lo) / (hi - lo)) * 0.55 + (d.y * 0.5 + 0.5) * 0.45;
      const t = clamp01(h * depth + (r() - 0.5) * 0.25);
      c.copy(t < 0.5 ? dark : midC).lerp(t < 0.5 ? midC : light, t < 0.5 ? t * 2 : (t - 0.5) * 2);
      const f = d.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1)).normalize();
      card(cardSize * (0.3 + r() * 0.2), f);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

const SUMMER = [0x4d6e2c, 0x8fa840, 0xe0d86e];

function buildOak() {
  treeMaterials();
  const wood = [
    limb([[0, -0.3, 0], [0.05, 0.9, 0.05], [-0.12, 2.0, 0], [0.05, 3.2, -0.1]], 0.62, 0.36, 14, 0.55),
    limb([[0, 1.75, 0], [-0.9, 2.55, 0.35], [-2.1, 3.0, 0.5], [-3.2, 3.3, 0.2]], 0.32, 0.09),
    limb([[0, 2.1, 0], [0.9, 2.8, 0.3], [1.9, 3.5, 0.6], [2.9, 3.7, 0.5]], 0.3, 0.09),
    limb([[0, 2.6, 0], [-0.3, 3.5, -0.8], [-0.6, 4.4, -1.4]], 0.26, 0.08),
    limb([[0, 2.9, 0], [0.4, 4.0, 0.2], [0.3, 5.1, 0.1]], 0.32, 0.1),
    limb([[-1.4, 2.75, 0.4], [-1.7, 3.6, 0.8], [-1.6, 4.4, 1.0]], 0.13, 0.05, 6),
    limb([[1.3, 3.1, 0.4], [1.5, 4.0, -0.2], [1.7, 4.8, -0.5]], 0.13, 0.05, 6)
  ];
  // surface roots snaking out from the flare
  for (const a of [0.4, 1.5, 2.7, 3.9, 5.2]) {
    const x = Math.cos(a), z = Math.sin(a);
    wood.push(limb([[x * 0.5, 0.35, z * 0.5], [x * 1.0, 0.06, z * 1.0], [x * 1.5 + z * 0.2, -0.04, z * 1.5], [x * 1.9 + z * 0.3, -0.16, z * 1.9]], 0.2, 0.05, 6));
  }
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(mergeGeometries(wood), barkMat);
  const crown = new THREE.Mesh(canopy([
    [-3.1, 3.7, 0.2, 1.35], [-1.9, 4.5, 1.0, 1.45], [-1.9, 4.3, -1.1, 1.4], [0.2, 5.6, 0.1, 1.65],
    [0.1, 4.7, 1.5, 1.35], [-0.5, 5.0, -1.6, 1.5], [1.7, 5.0, -0.6, 1.5], [2.9, 4.1, 0.6, 1.35],
    [1.7, 4.5, 1.3, 1.25], [-0.9, 5.6, 0.7, 1.2], [2.3, 4.5, -1.5, 1.2]
  ], 62, SUMMER, 11, 1.0), leafMat);
  trunk.castShadow = trunk.receiveShadow = crown.castShadow = true;
  crown.receiveShadow = true;
  g.add(trunk, crown);
  g.position.set(OAK.x, meadowHeight(OAK.x, OAK.z) - 0.1, OAK.z);
  return g;
}

// The surrounding woods: three tree shapes, instanced
function buildTreeline() {
  treeMaterials();
  const autumnish = [0x6a5a28, 0xb08f3a, 0xe8c05e];
  const variants = [
    { clumps: [[0, 3.6, 0, 1.5], [-0.9, 2.9, 0.4, 1.1], [0.9, 2.9, 0.2, 1.15], [0.1, 2.7, -0.8, 1.1]], pal: SUMMER, h: 2.6 },
    { clumps: [[0, 4.6, 0, 1.15], [0.1, 3.5, 0.2, 1.4], [-0.2, 2.5, 0, 1.25]], pal: [0x34562f, 0x648a42, 0xb4c264], h: 2.6 },
    { clumps: [[0, 3.0, 0, 1.35], [-1.0, 2.6, 0, 0.95], [0.9, 2.5, 0.3, 1.0]], pal: autumnish, h: 2.1 }
  ];
  const r = rng(202), spots = [];
  // [x0, x1, z0, z1, count] — nothing south of the play area, the camera lives there
  for (const [x0, x1, z0, z1, n] of [[-46, -9, -26, -17, 17], [16, 46, -26, -17, 12], [-60, 60, -56, -44, 44], [-34, -20, -16, 14, 16], [-62, -44, -40, 30, 18], [21, 34, -16, -5, 8], [22, 36, 6, 14, 6]]) {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + r() * 0.9) / n) * (x1 - x0), z = z0 + r() * (z1 - z0);
      const xx = Math.abs(x0) < 40 && z1 > -10 ? x0 + r() * (x1 - x0) : x;
      if (pathDistance(xx, z) > 3) spots.push([xx, z]);
    }
  }
  const group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  variants.forEach((v, vi) => {
   const kind = spots.filter((_, i) => i % 5 === vi || (vi < 2 && i % 5 === vi + 3));
   const leaves = canopy(v.clumps, 26, v.pal, 50 + vi, 1.35);
   const stem = limb([[0, -0.4, 0], [0.08, 1.2, 0], [0, v.h + 0.4, 0]], 0.24, 0.12, 7, 0.14);
   // only the near trees cast shadows; the far row is out of reach anyway
   for (const near of [true, false]) {
    const mine = kind.filter(([, z]) => (z > -30) === near);
    const crown = new THREE.InstancedMesh(leaves, leafMat, mine.length);
    const trunk = new THREE.InstancedMesh(stem, barkMat, mine.length);
    mine.forEach(([x, z], i) => {
      const s = 1.05 + r() * 0.6;
      m.compose(new THREE.Vector3(x, meadowHeight(x, z), z), q.setFromAxisAngle(up, r() * 6.28),
        new THREE.Vector3(s, s * (0.9 + r() * 0.3), s));
      crown.setMatrixAt(i, m);
      trunk.setMatrixAt(i, m);
    });
    crown.castShadow = trunk.castShadow = near;
    crown.frustumCulled = trunk.frustumCulled = false;
    group.add(crown, trunk);
   }
  });
  return group;
}

// A standalone tree inside the play area
function parkTree(lx, ly, scale, seed) {
  treeMaterials();
  const x = toX(lx), z = toZ(ly), g = new THREE.Group();
  const trunk = new THREE.Mesh(mergeGeometries([
    limb([[0, -0.3, 0], [0.1, 1.0, 0], [0, 2.3, 0.05]], 0.24, 0.13, 8, 0.2),
    limb([[0.05, 1.4, 0], [0.6, 2.1, 0.2], [0.9, 2.6, 0.2]], 0.1, 0.05, 6),
    limb([[0.05, 1.6, 0], [-0.5, 2.2, -0.1], [-0.8, 2.7, 0]], 0.1, 0.05, 6)
  ]), barkMat);
  const crown = new THREE.Mesh(canopy([
    [0, 3.4, 0, 1.15], [-0.85, 2.9, 0.1, 0.9], [0.9, 2.8, 0.3, 0.9], [0.1, 2.8, -0.7, 0.85]
  ], 58, SUMMER, seed, 0.95), leafMat);
  trunk.castShadow = crown.castShadow = crown.receiveShadow = trunk.receiveShadow = true;
  g.add(trunk, crown);
  g.position.set(x, meadowHeight(x, z), z);
  g.rotation.y = seed;
  g.scale.setScalar(scale);
  return g;
}

// ---------------------------------------------------------------- props

const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
function box(w, h, d, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function place(g, x, z, ry = 0) {
  g.position.set(x, meadowHeight(x, z), z);
  g.rotation.y = ry;
  return g;
}

function buildProps(group, refs) {
  const planks = new THREE.MeshLambertMaterial({ map: pixelTexture(32, 8, (ctx) => {
    const r = rng(9);
    for (let x = 0; x < 32; x++) for (let y = 0; y < 8; y++) {
      const v = 0.8 + (y % 4 === 0 ? -0.18 : 0) + (r() - 0.5) * 0.18;
      ctx.fillStyle = `rgb(${168 * v | 0},${128 * v | 0},${86 * v | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }) });
  const iron = flat(0x2d3a33);

  // Split-rail fence down the east side, open where the path leaves
  const run = (z0, z1) => {
    const n = Math.round(Math.abs(z1 - z0) / 1.7), r = rng(Math.round(z0 * 10 + 400));
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n, y = meadowHeight(FENCE_X, z);
      const post = box(0.13, 1.0, 0.13, FENCE_X, y + 0.45, z, planks);
      post.rotation.set((r() - 0.5) * 0.08, r(), (r() - 0.5) * 0.08);
      group.add(post);
      if (i === n) break;
      const zb = z0 + ((z1 - z0) * (i + 1)) / n, yb = meadowHeight(FENCE_X, zb);
      for (const h of [0.38, 0.72]) {
        const rail = box(0.06, 0.09, Math.hypot(zb - z, yb - y) + 0.12, FENCE_X, (y + yb) / 2 + h, (z + zb) / 2, planks);
        rail.rotation.x = -Math.atan2(yb - y, zb - z) + (r() - 0.5) * 0.04;
        group.add(rail);
      }
    }
  };
  run(-15, GAP.z0);
  run(GAP.z1, 15);

  // Trail sign at the gap
  const sign = new THREE.Group();
  sign.add(box(0.09, 1.25, 0.09, 0, 0.6, 0, planks));
  const face = pixelTexture(64, 16, (ctx) => {
    ctx.fillStyle = '#4d6b3c'; ctx.fillRect(0, 0, 64, 16);
    ctx.fillStyle = '#f3e7c4'; ctx.fillRect(0, 0, 64, 1); ctx.fillRect(0, 15, 64, 1);
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PARK →', 32, 9);
  });
  const board = box(0.95, 0.25, 0.05, 0.12, 1.08, 0.05, new THREE.MeshLambertMaterial({ map: face }));
  sign.add(board);
  group.add(place(sign, 13.9, GAP.z0 - 0.25, -0.12));

  // Prospect Park benches: iron arms, long wooden slats
  const bench = (x, z, ry) => {
    const g = new THREE.Group();
    for (const o of [-0.1, 0.05, 0.2]) g.add(box(1.7, 0.045, 0.12, 0, 0.42, o, planks));
    for (const h of [0.62, 0.78]) { const s = box(1.7, 0.11, 0.04, 0, h, -0.2, planks); s.rotation.x = -0.15; g.add(s); }
    for (const s of [-0.75, 0, 0.75]) {
      g.add(box(0.05, 0.42, 0.05, s, 0.21, 0.2, iron), box(0.05, 0.86, 0.05, s, 0.43, -0.2, iron), box(0.05, 0.04, 0.42, s, 0.58, 0, iron));
    }
    return place(g, x, z, ry);
  };
  group.add(bench(7.6, -1.5, 0.12), bench(-7.2, 4.6, 0.5));

  // Lamp post
  const lamp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.7, 8), iron);
  pole.position.y = 1.35; pole.castShadow = true;
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
  globe.position.y = 2.85;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.35, 8), iron);
  base.position.y = 0.17;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.14, 8), iron);
  cap.position.y = 3.05;
  lamp.add(pole, globe, base, cap);
  group.add(place(lamp, 10.2, -1.1));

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
  group.add(place(basket, BLANKET.x - 0.95, BLANKET.z - 0.65, 0.5));
  const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8), flat(0xb8443a));
  thermos.position.set(BLANKET.x - 0.55, meadowHeight(BLANKET.x - 0.55, BLANKET.z - 0.75) + 0.16, BLANKET.z - 0.75);
  thermos.castShadow = true;
  group.add(thermos);

  // Rocks
  const r = rng(404), stone = flat(0xa09a8c);
  for (const [lx, ly, s] of [[448, 412, 0.55], [470, 425, 0.3], [120, 300, 0.4], [70, 200, 0.6], [540, 110, 0.5], [400, 60, 0.35]]) {
    const geo = new THREE.IcosahedronGeometry(s, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.82 + 0.3 * hash(Math.round(p.getX(i) * 50) + lx, Math.round(p.getY(i) * 50 + p.getZ(i) * 90));
      p.setXYZ(i, p.getX(i) * k * 1.25, p.getY(i) * k * 0.7, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, stone);
    m.castShadow = m.receiveShadow = true;
    m.position.set(toX(lx), meadowHeight(toX(lx), toZ(ly)) + s * 0.2, toZ(ly));
    m.rotation.y = r() * 6;
    group.add(m);
  }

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
  group.add(place(poop, toX(69), toZ(451)));
}

// ---------------------------------------------------------------- sky

function buildSky() {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(vec3(1.0, 0.86, 0.66), vec3(0.62, 0.79, 0.90), smoothstep(0.0, 0.22, h));
        c = mix(c, vec3(0.30, 0.53, 0.80), smoothstep(0.2, 0.8, h));
        float s = max(dot(d, normalize(vec3(-0.80, 0.30, -0.52))), 0.0);
        c += vec3(1.0, 0.72, 0.38) * (pow(s, 6.0) * 0.28 + pow(s, 90.0) * 0.5);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  // the colours above are authored in sRGB; undo the output conversion
  dome.material.fragmentShader = dome.material.fragmentShader
    .replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(pow(min(c, 1.0), vec3(2.2)), 1.0);');
  dome.renderOrder = -10;
  group.add(dome);

  const clouds = [];
  const r = rng(91);
  for (let i = 0; i < 11; i++) {
    const tex = pixelTexture(96, 40, (ctx) => {
      const puffs = Array.from({ length: 9 }, (_, k) => [14 + k * 8.5 + r() * 4, 27 - Math.sin((k / 8) * Math.PI) * (8 + r() * 8), 6 + Math.sin((k / 8) * Math.PI) * 7]);
      for (let y = 0; y < 34; y++) for (let x = 0; x < 96; x++) {
        let best = 9;
        for (const [px, py, pr] of puffs) best = Math.min(best, Math.hypot(x - px, (y - py) * 1.15) / pr);
        if (best > 1) continue;
        const lit = clamp01(1.25 - (y - 6) / 26 - x / 300 + (hash(x >> 1, y >> 1) - 0.5) * 0.12);
        ctx.fillStyle = lit > 0.72 ? '#fffaf0' : lit > 0.45 ? '#fbe9d2' : lit > 0.25 ? '#e6cfc6' : '#c9bccb';
        ctx.fillRect(x, y, 1, 1);
      }
    });
    const w = 22 + r() * 20;
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.42),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, fog: false, depthWrite: false }));
    cloud.position.set(-100 + i * 19 + r() * 8, 20 + r() * 24, -100 - r() * 25);
    cloud.renderOrder = -9;
    cloud.userData.v = 0.35 + r() * 0.4;
    clouds.push(cloud);
    group.add(cloud);
  }

  // Brooklyn over the treetops: brownstone rows, apartment blocks, and the
  // clock tower by Atlantic Avenue
  const lit = pixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 16, 16);
    for (let y = 2; y < 16; y += 4) for (let x = 2; x < 16; x += 4) {
      ctx.fillStyle = hash(x, y + 3) > 0.75 ? '#ffe2a0' : '#c4c0c4'; ctx.fillRect(x, y, 2, 2);
    }
  }, { repeat: true });
  const tones = [0xc79a7c, 0xb98c78, 0xd0b496, 0xa99aa0, 0xbfa690];
  const block = (x, z, w, h, tone) => {
    const g = new THREE.BoxGeometry(w, h, w * 0.8), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * h / 3);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tone, map: lit }));
    m.position.set(x, h / 2 - 1, z);
    group.add(m);
  };
  for (let i = 0; i < 26; i++) block(-72 + i * 5.8 + r() * 2, -74 - r() * 10, 4 + r() * 3, 11 + r() * 7 + (r() > 0.8 ? 5 : 0), tones[i % 5]);
  for (let i = 0; i < 12; i++) block(-88 - r() * 8, -62 + i * 8 + r() * 2, 4 + r() * 3, 11 + r() * 7, tones[i % 5]);
  block(-20, -80, 5, 24, 0xd8bf98); block(-20, -80, 3.4, 29, 0xe0caa4);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2, 5, 8), new THREE.MeshLambertMaterial({ color: 0x9fb8a4 }));
  spire.position.set(-20, 30.5, -80);
  group.add(spire);
  return { group, clouds };
}

// ---------------------------------------------------------------- life

function buildLife(group, refs) {
  // Drifting pollen catching the light
  const n = 90, r = rng(66), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = -14 + r() * 28; p[i * 3 + 1] = 0.3 + r() * 2.6; p[i * 3 + 2] = -10 + r() * 22; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  refs.pollen = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff2c0, size: 0.045, transparent: true, opacity: 0.8 }));
  refs.pollenBase = p.slice();
  group.add(refs.pollen);

  // Butterflies
  refs.butterflies = [0xf4a63a, 0xf7f0dc, 0x8fb4e8, 0xf4a63a].map((c, i) => {
    const b = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.15 });
    const wing = new THREE.CircleGeometry(0.07, 5).scale(1, 1.25, 1).translate(0.065, 0, 0).rotateX(-Math.PI / 2);
    const R = new THREE.Mesh(wing, m), L = new THREE.Mesh(wing.clone().scale(-1, 1, 1), m);
    b.add(R, L);
    b.userData = { L, R, x: -8 + i * 5.5, z: 1 + (i % 2) * 5 - 2, p: i * 1.9 };
    group.add(b);
    return b;
  });

  // Leaves letting go of the oak
  refs.leaves = Array.from({ length: 9 }, (_, i) => {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.05, 4).scale(0.7, 1.2, 1),
      new THREE.MeshLambertMaterial({ color: [0xc9b04a, 0x9cae48, 0xd08a3c][i % 3], side: THREE.DoubleSide }));
    l.userData.p = i / 9;
    group.add(l);
    return l;
  });
}

// ---------------------------------------------------------------- assembly

export function buildMeadow() {
  const group = new THREE.Group();
  const refs = {};
  const small = navigator.maxTouchPoints > 0;
  const grass = Number(new URLSearchParams(location.search).get('grass') ?? (small ? 7000 : 17000));

  group.add(...buildGround());
  if (grass > 0) group.add(buildGrass(grass));
  group.add(buildFlowers(small ? 60 : 110));
  group.add(buildOak());
  group.add(parkTree(92, 95, 1.15, 3), parkTree(190, 48, 0.95, 7), parkTree(520, 70, 1.1, 12));
  group.add(buildTreeline());
  buildProps(group, refs);
  const sky = buildSky();
  group.add(sky.group);
  buildLife(group, refs);

  refs.update = (t, dt, px, pz) => {
    wind.value = t;
    playerPos.value.set(px, meadowHeight(px, pz) + 0.8, pz);
    for (const c of sky.clouds) {
      c.position.x += c.userData.v * dt;
      if (c.position.x > 115) c.position.x = -115;
    }
    const a = refs.pollen.geometry.attributes.position, b = refs.pollenBase;
    for (let i = 0; i < a.count; i++) {
      a.setXYZ(i, b[i * 3] + Math.sin(t * 0.3 + i) * 0.8, b[i * 3 + 1] + Math.sin(t * 0.5 + i * 2.3) * 0.3, b[i * 3 + 2] + Math.cos(t * 0.25 + i * 1.7) * 0.6);
    }
    a.needsUpdate = true;
    for (const f of refs.butterflies) {
      const u = f.userData, s = t * 0.35 + u.p;
      const x = u.x + Math.sin(s) * 2.6 + Math.sin(s * 2.7) * 0.7, z = u.z + Math.sin(s * 1.3 + 1) * 2.2;
      f.rotation.y = Math.atan2(x - f.position.x, z - f.position.z);
      f.position.set(x, meadowHeight(x, z) + 0.75 + Math.sin(t * 2.3 + u.p) * 0.22, z);
      const flap = Math.sin(t * 13 + u.p) * 1.0;
      u.R.rotation.z = flap; u.L.rotation.z = -flap;
    }
    refs.leaves.forEach((l, i) => {
      const k = (t * 0.045 + l.userData.p) % 1, a0 = i * 2.4;
      const x = OAK.x + Math.cos(a0) * 2.6 + k * 2.4 + Math.sin(t * 1.4 + i) * 0.3, z = OAK.z + 1 + Math.sin(a0) * 1.8;
      l.position.set(x, meadowHeight(x, z) + 0.02 + (1 - Math.min(1, k * 1.25)) * 4, z);
      if (k < 0.8) l.rotation.set(t * 1.7 + i, t + i, 0);
    });
    refs.flies.forEach((f, i) => f.position.set(Math.sin(t * 5 + i * 2) * 0.22, 0.3 + Math.sin(t * 7 + i) * 0.08, Math.cos(t * 4.3 + i * 2.6) * 0.2));
  };

  return {
    group, refs,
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

// Late-afternoon light for this area
export const MEADOW_LIGHT = {
  background: 0xf3dcb4, fog: [0xe9d3ae, 26, 120],
  sun: { color: 0xffcb8a, intensity: 4.3, dir: [-13, 9, 4.5] },
  sky: { sky: 0xb4c4e4, ground: 0xa89a58, intensity: 1.5 }
};
