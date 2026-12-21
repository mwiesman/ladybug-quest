// Shared kit for the redesigned areas: painted pixel ground, wind-blown grass,
// leafy trees, water, props and sky. Each area describes its lay of the land
// (heights, paths, keep-outs) with makeLand() and dresses it with these.
// Zero assets — geometry and chunky nearest-filtered textures made in code.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toX, toZ } from './state.js';

// ---------------------------------------------------------------- utilities

export function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Cheap value noise
export function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x, y) {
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

export const SMALL = navigator.maxTouchPoints > 0;
export const density = (n) => Math.round(n * Number(new URLSearchParams(location.search).get('grass') ?? (SMALL ? 7000 : 17000)) / 17000);

// ---------------------------------------------------------------- land

export const GRASS = [[132, 154, 64], [152, 170, 72], [116, 140, 60], [176, 182, 84]];
export const DIRT = [[190, 158, 106], [176, 142, 94], [204, 174, 122]];

// Default relief: gentle where she walks, rolling hills beyond the play area
export function rolling(x, z) {
  let h = 0.16 * Math.sin(x * 0.33 + 1) * Math.cos(z * 0.29)
        + 0.07 * Math.sin(x * 0.85 + z * 0.4);
  const out = Math.max(Math.abs(x) - 17, -z - 13, 0);
  if (out > 0) h += smooth(0, 40, out) * (2.2 + 1.6 * noise(x * 0.07 + 9, z * 0.07));
  return h;
}

// paths: [{ pts: [[x, z], …], w: half-width }]   keepOut: (x, z) => bool
// path(x, z) is the distance to the nearest path edge, negative on it
export function makeLand({ h = rolling, paths = [], keepOut = () => false, walk = null }) {
  const lines = paths.map(({ pts, w }) => ({
    w, p: new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(110)
  }));
  const path = (x, z) => {
    let best = 1e9;
    for (const { w, p } of lines) {
      let b = 1e9;
      for (const q of p) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) b = d; }
      best = Math.min(best, Math.sqrt(b) - w);
    }
    return best;
  };
  const clear = (x, z, margin = 0.2) => !keepOut(x, z)
    && path(x, z) > margin + (noise(x * 1.7 + 40, z * 1.7) - 0.5) * 0.9;
  return { h, path, clear, walk: walk ?? h };
}

// paint(x, z, f, m) may return an [r,g,b] to override grass/path (sand, rubber, …)
export function buildGround(land, { grass, dirt = DIRT, paint = null, farColor = 0xa3aa58 }) {
  // One painted texture for the whole area, ~14 texels per unit
  const SIZE = 72, RES = 1024;
  const map = pixelTexture(RES, RES, (ctx) => {
    const img = ctx.createImageData(RES, RES);
    // distance field at quarter res — evaluating the curve per texel is slow
    const q = RES / 4, dist = new Float32Array(q * q);
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) {
      dist[j * q + i] = land.path((i / q - 0.5) * SIZE, (j / q - 0.5) * SIZE);
    }
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
      const x = (i / RES - 0.5) * SIZE, z = (j / RES - 0.5) * SIZE;
      const n = noise(x * 0.35, z * 0.35), f = hash(i, j), m = noise(x * 1.7 + 40, z * 1.7);
      const qi = Math.min(q - 2, i >> 2), qj = Math.min(q - 2, j >> 2);
      const fx = (i & 3) / 4, fy = (j & 3) / 4;
      const d = (dist[qj * q + qi] * (1 - fx) + dist[qj * q + qi + 1] * fx) * (1 - fy)
              + (dist[(qj + 1) * q + qi] * (1 - fx) + dist[(qj + 1) * q + qi + 1] * fx) * fy;
      const edge = (m - 0.5) * 0.9 + (f - 0.5) * 0.35;
      let c = paint?.(x, z, f, m, d);
      if (c) { /* painted */ }
      else if (d < edge) c = dirt[f < 0.6 ? 0 : f < 0.85 ? 1 : 2];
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
    for (let i = 0; i < p.count; i++) p.setY(i, land.h(p.getX(i), p.getZ(i)) - (g === far ? 0.4 : 0));
    g.computeVertexNormals();
  }
  const near = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map }));
  near.receiveShadow = true;
  const distant = new THREE.Mesh(far, new THREE.MeshLambertMaterial({ color: farColor }));
  return [near, distant];
}

// ---------------------------------------------------------------- wind + grass

// Two-sided foliage normally shades its back faces black; leaves and grass
// glow through instead, so light both sides the same
export const twoSided = (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
};

export const wind = { value: 0 };
export const playerPos = { value: new THREE.Vector3() };

export function sway(material, amount, heightAttr) {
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

export function buildGrass(land, count, { tints: tintHex = [0x9aab4a, 0xb2bc56, 0x86993f, 0xd0c868], bounds = [-23, 23, -17, 17], tall = 1 } = {}) {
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
  const tints = tintHex.map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 6) {
    const x = bounds[0] + r() * (bounds[1] - bounds[0]), z = bounds[2] + r() * (bounds[3] - bounds[2]);
    const n = noise(x * 0.35, z * 0.35);
    if (r() > 0.35 + n * 0.9 || !land.clear(x, z)) continue;
    const s = (0.65 + r() * 0.55 + smooth(0.55, 0.9, n) * 0.45) * tall;
    m.compose(new THREE.Vector3(x, land.h(x, z) - 0.015, z),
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

export function buildFlowers(land, count, { seed = 77, bounds = [-18, 16, -13, 13] } = {}) {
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
  const r = rng(seed), group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  // Drifts of one kind rather than an even sprinkle
  for (const geo of kinds) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    let i = 0;
    while (i < count) {
      const cx = bounds[0] + r() * (bounds[1] - bounds[0]), cz = bounds[2] + r() * (bounds[3] - bounds[2]), n = 5 + Math.floor(r() * 9);
      for (let k = 0; k < n && i < count; k++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * 1.7, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        const s = land.clear(x, z, 0.35) ? 0.75 + r() * 0.55 : 0;
        m.compose(new THREE.Vector3(x, land.h(x, z), z), q.setFromAxisAngle(up, r() * 6.28),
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

export let leafMat = null;
export let barkMat = null;

export function treeMaterials() {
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
export function limb(points, r0, r1, sides = 8, flare = 0) {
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
export function canopy(clumps, density, palette, seed, cardSize = 0.95) {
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

export const SUMMER = [0x4d6e2c, 0x8fa840, 0xe0d86e];
export const AMBER = [0x6a5a28, 0xb08f3a, 0xe8c05e];
export const DEEP = [0x34562f, 0x648a42, 0xb4c264];

const VARIANTS = [
  { clumps: [[0, 3.6, 0, 1.5], [-0.9, 2.9, 0.4, 1.1], [0.9, 2.9, 0.2, 1.15], [0.1, 2.7, -0.8, 1.1]], h: 2.6 },
  { clumps: [[0, 4.6, 0, 1.15], [0.1, 3.5, 0.2, 1.4], [-0.2, 2.5, 0, 1.25]], h: 2.6 },
  { clumps: [[0, 3.0, 0, 1.35], [-1.0, 2.6, 0, 0.95], [0.9, 2.5, 0.3, 1.0]], h: 2.1 }
];
const crowns = {};

// Random spots inside [x0, x1, z0, z1, count] boxes, clear of paths
export function scatter(land, regions, seed = 202, gap = 2.0) {
  const r = rng(seed), out = [];
  for (const [x0, x1, z0, z1, n] of regions) for (let i = 0; i < n; i++) {
    const wide = x1 - x0 > z1 - z0;
    const x = wide ? x0 + ((i + r() * 0.9) / n) * (x1 - x0) : x0 + r() * (x1 - x0);
    const z = wide ? z0 + r() * (z1 - z0) : z0 + ((i + r() * 0.9) / n) * (z1 - z0);
    if (land.path(x, z) > gap) out.push([x, z]);
  }
  return out;
}

// Many trees, instanced from three shapes. spots: [x, z, scale?]
export function forest(land, spots, { palettes = [SUMMER, DEEP, AMBER], mix = [0, 1, 2, 0, 1], seed = 5, size = 1.05, near = -30 } = {}) {
  treeMaterials();
  const r = rng(seed), group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  VARIANTS.forEach((v, vi) => {
    const kind = spots.filter((_, i) => mix[i % mix.length] === vi);
    if (!kind.length) return;
    const key = vi + ':' + palettes[vi].join();
    const leaves = crowns[key] ??= canopy(v.clumps, 26, palettes[vi], 50 + vi, 1.35);
    const stem = crowns['t' + vi] ??= limb([[0, -0.4, 0], [0.08, 1.2, 0], [0, v.h + 0.4, 0]], 0.24, 0.12, 7, 0.14);
    // only the near trees cast shadows; the far rows are out of reach anyway
    for (const close of [true, false]) {
      const mine = kind.filter(([, z]) => (z > near) === close);
      if (!mine.length) continue;
      const crown = new THREE.InstancedMesh(leaves, leafMat, mine.length);
      const trunk = new THREE.InstancedMesh(stem, barkMat, mine.length);
      mine.forEach(([x, z, k = 1], i) => {
        const s = (size + r() * 0.6) * k;
        m.compose(new THREE.Vector3(x, land.h(x, z), z), q.setFromAxisAngle(up, r() * 6.28),
          new THREE.Vector3(s, s * (0.9 + r() * 0.3), s));
        crown.setMatrixAt(i, m);
        trunk.setMatrixAt(i, m);
      });
      crown.castShadow = trunk.castShadow = close;
      trunk.receiveShadow = true;
      crown.frustumCulled = trunk.frustumCulled = false;
      group.add(crown, trunk);
    }
  });
  return group;
}

// A sculpted tree inside the play area
export function parkTree(land, lx, ly, scale, seed, palette = SUMMER) {
  treeMaterials();
  const x = toX(lx), z = toZ(ly), g = new THREE.Group();
  const trunk = new THREE.Mesh(mergeGeometries([
    limb([[0, -0.3, 0], [0.1, 1.0, 0], [0, 2.3, 0.05]], 0.24, 0.13, 8, 0.2),
    limb([[0.05, 1.4, 0], [0.6, 2.1, 0.2], [0.9, 2.6, 0.2]], 0.1, 0.05, 6),
    limb([[0.05, 1.6, 0], [-0.5, 2.2, -0.1], [-0.8, 2.7, 0]], 0.1, 0.05, 6)
  ]), barkMat);
  const crown = new THREE.Mesh(canopy([
    [0, 3.4, 0, 1.15], [-0.85, 2.9, 0.1, 0.9], [0.9, 2.8, 0.3, 0.9], [0.1, 2.8, -0.7, 0.85]
  ], 58, palette, seed, 0.95), leafMat);
  trunk.castShadow = crown.castShadow = crown.receiveShadow = trunk.receiveShadow = true;
  g.add(trunk, crown);
  g.position.set(x, land.h(x, z), z);
  g.rotation.y = seed;
  g.scale.setScalar(scale);
  return g;
}

export function oakTree(land, x, z, scale = 1, palette = SUMMER) {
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
  ], 62, palette, 11, 1.0), leafMat);
  trunk.castShadow = trunk.receiveShadow = crown.castShadow = true;
  crown.receiveShadow = true;
  g.add(trunk, crown);
  g.scale.setScalar(scale);
  g.position.set(x, land.h(x, z) - 0.1, z);
  return g;
}

// Low shrubs: a couple of leaf clumps sitting on the ground
export function bushes(land, spots, palette = DEEP) {
  treeMaterials();
  const group = new THREE.Group(), r = rng(17);
  const shapes = [0, 1].map((k) => canopy([[0, 0.35, 0, 0.5], [0.4, 0.28, 0.1 + k * 0.2, 0.38], [-0.38, 0.26, -0.1, 0.36]], 120, palette, 80 + k, 0.5));
  for (const [lx, ly, s = 1] of spots) {
    const x = toX(lx), z = toZ(ly), b = new THREE.Mesh(shapes[r() > 0.5 ? 1 : 0], leafMat);
    b.castShadow = b.receiveShadow = true;
    b.position.set(x, land.h(x, z), z); b.rotation.y = r() * 6; b.scale.setScalar(s);
    group.add(b);
  }
  return group;
}

// ---------------------------------------------------------------- props

export const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
export function box(w, h, d, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function place(land, g, x, z, ry = 0, dy = 0) {
  g.position.set(x, land.h(x, z) + dy, z);
  g.rotation.y = ry;
  return g;
}

let mats = null;
export function materials() {
  if (mats) return mats;
  const wood = (base) => new THREE.MeshLambertMaterial({ map: pixelTexture(32, 8, (ctx) => {
    const r = rng(9);
    for (let x = 0; x < 32; x++) for (let y = 0; y < 8; y++) {
      const v = 0.8 + (y % 4 === 0 ? -0.18 : 0) + (r() - 0.5) * 0.18;
      ctx.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }) });
  const masonry = (tones, mortar, bw, bh) => {
    const t = pixelTexture(32, 32, (ctx) => {
      const r = rng(23);
      ctx.fillStyle = mortar; ctx.fillRect(0, 0, 32, 32);
      for (let row = 0; row * bh < 32; row++) for (let i = -1; i * bw < 32; i++) {
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.fillRect(i * bw + (row % 2) * (bw / 2) + 1, row * bh + 1, bw - 1, bh - 1);
      }
    }, { repeat: true });
    return new THREE.MeshLambertMaterial({ map: t });
  };
  return (mats = {
    planks: wood([178, 136, 92]), dark: wood([120, 82, 54]), pale: wood([214, 184, 138]), iron: flat(0x2d3a33),
    stone: flat(0xa09a8c), brick: masonry(['#a8583c', '#b7654a', '#964a34', '#c0745a'], '#d2b698', 8, 4),
    ashlar: masonry(['#b9ad94', '#c8bca2', '#a89c84', '#bfb29a'], '#8f8570', 16, 8)
  });
}

// Split-rail fence from [x, z] to [x, z]
export function railFence(land, a, b) {
  const { planks } = materials(), g = new THREE.Group();
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 1.7)), r = rng(Math.round(Math.abs(a[0] * 31 + a[1] * 10) + 400));
  const at = (i) => { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, land.h(x, z), z]; };
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = at(i), post = box(0.13, 1.0, 0.13, x, y + 0.45, z, planks);
    post.rotation.set((r() - 0.5) * 0.08, yaw + r() * 0.4, (r() - 0.5) * 0.08);
    g.add(post);
    if (i === n) break;
    const [x2, y2, z2] = at(i + 1);
    for (const h of [0.38, 0.72]) {
      const rail = box(0.06, 0.09, Math.hypot(len / n, y2 - y) + 0.12, (x + x2) / 2, (y + y2) / 2 + h, (z + z2) / 2, planks);
      rail.rotation.order = 'YXZ';
      rail.rotation.set(-Math.atan2(y2 - y, len / n) + (r() - 0.5) * 0.04, yaw, 0);
      g.add(rail);
    }
  }
  return g;
}

// Black iron picket fence, merged into one mesh
export function ironFence(land, a, b, height = 1.05) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 0.24)), parts = [];
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = land.h(x, z);
    const post = i % 8 === 0 || i === n, w = post ? 0.075 : 0.026, h = height + (post ? 0.14 : 0);
    parts.push(new THREE.BoxGeometry(w, h, w).rotateY(yaw).translate(x, y + h / 2, z));
    parts.push(new THREE.ConeGeometry(post ? 0.07 : 0.032, post ? 0.12 : 0.09, 4).translate(x, y + h + 0.045, z));
    if (i < n) for (const k of [0.16, 0.86]) parts.push(new THREE.BoxGeometry(0.03, 0.035, len / n + 0.01).rotateY(yaw)
      .translate(x + (b[0] - a[0]) / n / 2, y + height * k, z + (b[1] - a[1]) / n / 2));
  }
  const m = new THREE.Mesh(mergeGeometries(parts), materials().iron);
  m.castShadow = true;
  return m;
}

export function trailSign(land, text, x, z, ry = 0) {
  const { planks } = materials(), g = new THREE.Group(), W = Math.max(64, text.length * 7 + 14);
  g.add(box(0.09, 1.25, 0.09, 0, 0.6, 0, planks));
  const face = pixelTexture(W, 16, (ctx) => {
    ctx.fillStyle = '#4d6b3c'; ctx.fillRect(0, 0, W, 16);
    ctx.fillStyle = '#f3e7c4'; ctx.fillRect(0, 0, W, 1); ctx.fillRect(0, 15, W, 1);
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, 9);
  });
  const side = flat(0x4d6b3c);
  g.add(box(W * 0.0155, 0.25, 0.05, 0.06, 1.08, 0.05, [side, side, side, side, new THREE.MeshLambertMaterial({ map: face }), side]));
  return place(land, g, x, z, ry);
}

// Prospect Park bench: iron arms, long wooden slats
export function bench(land, x, z, ry = 0) {
  const { planks, iron } = materials(), g = new THREE.Group();
  for (const o of [-0.1, 0.05, 0.2]) g.add(box(1.7, 0.045, 0.12, 0, 0.42, o, planks));
  for (const h of [0.62, 0.78]) { const s = box(1.7, 0.11, 0.04, 0, h, -0.2, planks); s.rotation.x = -0.15; g.add(s); }
  for (const s of [-0.75, 0, 0.75]) {
    g.add(box(0.05, 0.42, 0.05, s, 0.21, 0.2, iron), box(0.05, 0.86, 0.05, s, 0.43, -0.2, iron), box(0.05, 0.04, 0.42, s, 0.58, 0, iron));
  }
  return place(land, g, x, z, ry);
}

export function lampPost(land, x, z) {
  const { iron } = materials(), g = new THREE.Group();
  const add = (geo, y, m = iron) => { const p = new THREE.Mesh(geo, m); p.position.y = y; p.castShadow = m === iron; g.add(p); };
  add(new THREE.CylinderGeometry(0.045, 0.07, 2.7, 8), 1.35);
  add(new THREE.CylinderGeometry(0.1, 0.15, 0.35, 8), 0.17);
  add(new THREE.IcosahedronGeometry(0.17, 1), 2.85, new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
  add(new THREE.ConeGeometry(0.13, 0.14, 8), 3.05);
  return place(land, g, x, z);
}

export function boulder(s, seed = 1, color = 0xa09a8c) {
  const geo = new THREE.IcosahedronGeometry(s, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.3 * hash(Math.round(p.getX(i) / s * 28) + seed, Math.round(p.getY(i) / s * 28 + p.getZ(i) / s * 50));
    p.setXYZ(i, p.getX(i) * k * 1.25, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, flat(color));
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function rocks(land, spots) {
  const g = new THREE.Group();
  spots.forEach(([lx, ly, s], i) => g.add(place(land, boulder(s, lx), toX(lx), toZ(ly), i * 1.7, s * 0.2)));
  return g;
}

// ---------------------------------------------------------------- water

// Pixel-stepped ripples, sun glitter and a pale rim where it meets the bank
export function waterSurface(land, x0, x1, z0, z1, level, { mask = null } = {}) {
  const nx = Math.round((x1 - x0) * 1.6), nz = Math.round((z1 - z0) * 1.6);
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, level, (z0 + z1) / 2);
  const p = geo.attributes.position, depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) depth[i] = level - land.h(p.getX(i), p.getZ(i));
  geo.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
  if (mask) {
    const idx = [], I = geo.index;
    for (let i = 0; i < I.count; i += 3) if ([0, 1, 2].some((k) => mask(p.getX(I.getX(i + k)), p.getZ(I.getX(i + k))))) idx.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
    geo.setIndex(idx);
  }
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind;
    s.vertexShader = 'attribute float depth; varying float vDepth; varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vDepth = depth; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = `uniform float uTime; varying float vDepth; varying vec3 vWp;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      ` + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 px = floor(vWp.xz * 9.0) / 9.0;
        float r1 = n2(px * vec2(0.9, 2.6) + vec2(uTime * 0.25, uTime * 0.12));
        float r2 = n2(px * vec2(1.7, 4.4) - vec2(uTime * 0.2, uTime * 0.3));
        float rip = r1 * 0.6 + r2 * 0.4;
        vec3 deep = vec3(0.045, 0.16, 0.20), mid = vec3(0.10, 0.30, 0.33), sky = vec3(0.50, 0.62, 0.62);
        vec3 w = mix(deep, mid, smoothstep(0.3, 0.55, rip));
        float view = 1.0 - clamp(normalize(cameraPosition - vWp).y, 0.0, 1.0);
        w = mix(w, sky, smoothstep(0.5, 0.75, rip) * (0.25 + 0.6 * view * view));
        w += vec3(1.0, 0.82, 0.5) * step(0.80, rip) * 0.5;
        float edge = vDepth + (rip - 0.5) * 0.12;
        w = mix(vec3(0.80, 0.86, 0.80), w, smoothstep(0.03, 0.12, edge));
        diffuseColor.rgb = w;
        diffuseColor.a = mix(0.55, 0.94, smoothstep(0.0, 0.5, vDepth));`);
  };
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

// Cattails and long blades for a bank. spots: [x, z] in world units
export function reeds(land, spots, level) {
  const stalk = [], heads = [], r = rng(63);
  for (const [cx, cz] of spots) for (let i = 0; i < 9; i++) {
    const x = cx + (r() - 0.5) * 0.9, z = cz + (r() - 0.5) * 0.6, h = 0.7 + r() * 0.55, y = Math.min(land.h(x, z), level);
    const lean = new THREE.Matrix4().makeRotationZ((r() - 0.5) * 0.3).setPosition(x, y, z);
    stalk.push(new THREE.ConeGeometry(0.028, h, 3).translate(0, h / 2, 0).applyMatrix4(lean));
    if (i % 3 === 0) heads.push(new THREE.CapsuleGeometry(0.035, 0.13, 2, 6).translate(0, h, 0).applyMatrix4(lean));
  }
  const g = new THREE.Group();
  for (const [geo, c] of [[stalk, 0x8a9a44], [heads, 0x7a4a28]]) { const m = new THREE.Mesh(mergeGeometries(geo), flat(c)); m.castShadow = true; g.add(m); }
  return g;
}

export function lilies(spots, level) {
  const g = new THREE.Group(), pad = new THREE.MeshLambertMaterial({ color: 0x7c9c42, side: THREE.DoubleSide });
  spots.forEach(([x, z, s = 1], i) => {
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.19 * s, 9, 0.3, 5.7).rotateX(-Math.PI / 2), pad);
    p.position.set(x, level + 0.012, z); p.rotation.y = i * 2.1;
    p.receiveShadow = true;
    g.add(p);
    if (i % 3 === 0) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.09, 6, 1, true), new THREE.MeshLambertMaterial({ color: 0xf6c4d2, side: THREE.DoubleSide, flatShading: true }));
      f.rotation.x = Math.PI; f.position.set(x, level + 0.06, z);
      g.add(f);
    }
  });
  return g;
}

// ---------------------------------------------------------------- sky

export function buildSky() {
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

// Pollen, butterflies. Returns an update(t) to call each frame.
export function ambience(group, land, { butterflies = 4, pollen = 90, color = 0xfff2c0, size = 0.045, seed = 66 } = {}) {
  const r = rng(seed), base = new Float32Array(pollen * 3);
  for (let i = 0; i < pollen; i++) { base[i * 3] = -14 + r() * 28; base[i * 3 + 1] = 0.3 + r() * 2.6; base[i * 3 + 2] = -10 + r() * 22; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.8 }));
  pts.frustumCulled = false;
  group.add(pts);
  const flock = Array.from({ length: butterflies }, (_, i) => {
    const c = [0xf4a63a, 0xf7f0dc, 0x8fb4e8, 0xf4a63a][i % 4];
    const b = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.15 });
    const wing = new THREE.CircleGeometry(0.07, 5).scale(1, 1.25, 1).translate(0.065, 0, 0).rotateX(-Math.PI / 2);
    const R = new THREE.Mesh(wing, m), L = new THREE.Mesh(wing.clone().scale(-1, 1, 1), m);
    b.add(R, L);
    b.userData = { L, R, x: -8 + i * 5.5, z: 1 + (i % 2) * 5 - 2, p: i * 1.9 + seed };
    group.add(b);
    return b;
  });
  return (t) => {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      a.setXYZ(i, base[i * 3] + Math.sin(t * 0.3 + i) * 0.8, base[i * 3 + 1] + Math.sin(t * 0.5 + i * 2.3) * 0.3, base[i * 3 + 2] + Math.cos(t * 0.25 + i * 1.7) * 0.6);
    }
    a.needsUpdate = true;
    for (const f of flock) {
      const u = f.userData, s = t * 0.35 + u.p;
      const x = u.x + Math.sin(s) * 2.6 + Math.sin(s * 2.7) * 0.7, z = u.z + Math.sin(s * 1.3 + 1) * 2.2;
      f.rotation.y = Math.atan2(x - f.position.x, z - f.position.z);
      f.position.set(x, land.h(x, z) + 0.75 + Math.sin(t * 2.3 + u.p) * 0.22, z);
      const flap = Math.sin(t * 13 + u.p);
      u.R.rotation.z = flap; u.L.rotation.z = -flap;
    }
  };
}

// ---------------------------------------------------------------- light

export const GOLDEN = {
  background: 0xf3dcb4, fog: [0xe9d3ae, 26, 120],
  sun: { color: 0xffcb8a, intensity: 4.3, dir: [-13, 9, 4.5] },
  sky: { sky: 0xb4c4e4, ground: 0xa89a58, intensity: 1.5 }
};
export const WOODLAND = {
  background: 0xc8c79a, fog: [0xaab287, 12, 62],
  sun: { color: 0xffd694, intensity: 3.6, dir: [-9, 12, 4] },
  sky: { sky: 0x9fb8b4, ground: 0x6a7a48, intensity: 1.45 }
};
