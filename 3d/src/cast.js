// The park's other residents. People share the leads' skeleton, faces and
// mask fitting (couple.js); animals are smooth bodies swept along a spine.
// Colours and outfits follow the 8-bit sprites (src/rendering/sprites.js).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pixelTexture, clamp01, flat, box, materials } from './kit.js';
import {
  loft, armRings, legRings, shoe, neckRings, thumb, hairCap, lock, surgicalMask, bandana, faces,
  assemble, setPose, animate, onHead, patch
} from './couple.js';

// ---------------------------------------------------------------- people

const TONES = {
  light: { hex: 0xf3c49a, base: '#f3c49a', shade: '#dba277', light: '#ffd8b2', blush: '#eda789' },
  tan: { hex: 0xd9a276, base: '#d9a276', shade: '#bd8258', light: '#ecb98e', blush: '#cf8a66' },
mixed: { hex: 0xcf9668, base: '#cf9668', shade: '#ad744a', light: '#e4b084', blush: '#c97c5c' },
  weathered: { hex: 0xe3ae86, base: '#e3ae86', shade: '#c48a62', light: '#f2c8a2', blush: '#d98f70' }
};

function person({ tone, iris, brow = '#241a16', eyes = 'hero', shirt, sleeve = shirt, sleeveEnd = 0.76, pants, legW = 1.04,
  shoes, build = 1, womanly = false, hem = 0.585, hair = [], mask, scale = 1, extra = [] }) {
  const skin = TONES[tone].hex, dark = new THREE.Color(shirt).multiplyScalar(0.75).getHex(), k = build;
  const hemW = (px) => { const l = clamp01(0.5 + px * 5); return { hips: 0.62, thighL: 0.38 * l, thighR: 0.38 * (1 - l) }; };
  const parts = [
    womanly ? loft([ // fitted waist, soft bust and hips, a skirted hem
      [0, hem, 0, 0.226, 0.192, hemW, shirt], [0, 0.6, 0, 0.186, 0.152, hemW, shirt], [0, 0.69, 0, 0.158, 0.126, { hips: 0.8, spine: 0.2 }, shirt],
      [0, 0.79, 0, 0.116, 0.088, { hips: 0.2, spine: 0.8 }, shirt], [0, 0.865, 0, 0.126, 0.094, { spine: 0.5, chest: 0.5 }, shirt],
      [0, 0.925, 0.004, 0.142, 0.106, { chest: 1 }, shirt], [0, 0.975, 0.004, 0.148, 0.108, { chest: 1 }, shirt], [0, 1.03, 0, 0.142, 0.092, { chest: 1 }, shirt],
      [0, 1.07, -0.002, 0.1, 0.074, { chest: 1 }, shirt], [0, 1.1, 0, 0.056, 0.055, { chest: 0.8, neck: 0.2 }, dark]
    ], { sides: 24, wave: (a, i) => {
      const front = Math.exp(-((Math.abs(a > Math.PI ? a - Math.PI * 2 : a) - 0.42) ** 2) / 0.2);
      return 1 + [0, 0, 0, 0, 0.1, 0.27, 0.25, 0.09, 0, 0][i] * front + (i < 2 ? 0.045 * Math.sin(a * 7) * (1 - i * 0.5) : 0);
    } }) : loft([
      [0, hem, 0, 0.166 * k, 0.134 * k, hemW, shirt], [0, 0.64, 0, 0.16 * k, 0.127 * k, hemW, shirt], [0, 0.74, 0, 0.143 * k, 0.108 * k, { hips: 0.4, spine: 0.6 }, shirt],
      [0, 0.86, 0, 0.144 * k, 0.106 * k, { spine: 0.6, chest: 0.4 }, shirt], [0, 0.98, 0.004, 0.164, 0.112, { chest: 1 }, shirt],
      [0, 1.05, 0, 0.148, 0.092, { chest: 1 }, shirt], [0, 1.09, -0.002, 0.078, 0.064, { chest: 1 }, shirt], [0, 1.1, 0, 0.056, 0.055, { chest: 0.8, neck: 0.2 }, dark]
    ], { sides: 16 }),
    loft([[0, 0.61, 0, 0.12, 0.09, { hips: 1 }, pants], [0, 0.57, 0, 0.1, 0.08, { hips: 1 }, pants], [0, 0.56, 0, 0.001, 0.001, { hips: 1 }, pants]], { sides: 12 }),
    loft(neckRings(skin)),
    ...[-1, 1].flatMap((s) => [
      loft(armRings(s, skin, sleeve, sleeveEnd).map((r) => { r[3] *= 1.08; r[4] *= 1.08; return r; })), thumb(s, skin),
      loft(legRings(s, pants, legW)), ...shoe(s, ...shoes)
    ]),
    ...extra
  ];
  return assemble({ skinHex: skin, parts, hair, mask, scale, face: faces(TONES[tone], iris, brow, eyes) });
}

const plainMask = (base, line, strap) => surgicalMask(pixelTexture(32, 40, (ctx) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, 32, 40);
  ctx.fillStyle = line; for (const y of [9, 18, 27]) ctx.fillRect(0, y, 32, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 1, 32, 2);
}), strap);

const shortHair = (color, high = 0.1) => hairCap(color, (t) => {
  const k = Math.abs(t);
  if (k < 0.9) return high - 0.035 * (k / 0.9) ** 2;
  if (k < 1.35) return high - 0.035 - 0.075 * ((k - 0.9) / 0.45);
  if (k < 1.75) return -0.013 + 0.055 * Math.sin(((k - 1.35) / 0.4) * Math.PI);
  return -0.013 - 0.1 * clamp01((k - 1.75) / 0.5);
}, (t, v) => 1.07 + 0.03 * (1 - v) + 0.03 * clamp01(-Math.cos(t)), 20);

const longHair = (color, length, part = 0) => {
  const tail = (t) => clamp01((Math.abs(t) - 0.95) / 0.5);
  return [
    hairCap(color, (t) => {
      const k = Math.abs(t);
      return k < 0.95 ? 0.108 + 0.01 * Math.cos((t - part) * 3) - 0.075 * (k / 0.95) ** 2 : 0.033 - 0.18 * clamp01((k - 0.95) / 0.45);
    }, (t, v) => 1.09 + 0.05 * v + 0.03 * clamp01(-Math.cos(t)), 30),
    // a curtain from ear to ear around the back
    (() => {
      const c = new THREE.Color(color);
      const g = patch(40, 7, (a, b) => {
        const t = 1.0 + a * (Math.PI * 2 - 2.0), [x, , z] = onHead(t, -0.02, 1.13 + 0.025 * Math.sin(t * 13));
        const y = 0.0 - b * (length + 0.03 * Math.sin(t * 9)) * (0.75 + 0.25 * tail(t > Math.PI ? t - Math.PI * 2 : t));
        const f = 1 + 0.1 * b - 0.28 * Math.max(0, b - 0.7);
        return [x * f, y, z * f - 0.012 * b, 0, 0, 0.85 + 0.2 * Math.sin(t * 13 + 1)];
      });
      const col = g.attributes.color;
      for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
      return g;
    })()
  ];
};

const onBone = (rig, bone, obj, x = 0, y = 0, z = 0) => {
  obj.position.set(x, y, z);
  obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  rig.bones[bone].add(obj);
  return obj;
};
const mesh = (geo, m) => new THREE.Mesh(geo, typeof m === 'number' ? new THREE.MeshLambertMaterial({ color: m }) : m);
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };

// Hat brim that dips front and back
function brim(rx, color, droop = 0.03, y = 0) {
  const g = new THREE.RingGeometry(0.13, rx, 22, 3).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = (Math.hypot(p.getX(i), p.getZ(i)) - 0.13) / (rx - 0.13);
    p.setY(i, y - droop * d * d * (1 + 0.5 * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 2)));
  }
  g.computeVertexNormals();
  return mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
}

export function buildHippie() {
  // teal cotton printed with daisies
  const daisies = pixelTexture(48, 48, (ctx) => {
    ctx.fillStyle = '#2f8f8c'; ctx.fillRect(0, 0, 48, 48);
    ctx.fillStyle = '#277a78'; for (let i = 0; i < 60; i++) ctx.fillRect((i * 29) % 48, (i * 17) % 48, 1, 1);
    for (const [x, y] of [[8, 10], [32, 10], [20, 24], [44, 24], [8, 38], [32, 38]]) {
      ctx.fillStyle = '#fff6e0';
      for (const [dx, dy] of [[0, -4], [0, 4], [-4, 0], [4, 0], [-3, -3], [3, 3], [-3, 3], [3, -3]]) ctx.fillRect(x + dx - 1, y + dy - 1, 2, 2);
      ctx.fillStyle = '#f2b430'; ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }, { repeat: true });
  const g = person({
    tone: 'light', eyes: 'hippie', iris: ['#5f6f3a', '#8c9c55'], brow: '#5e4a30', shirt: 0x8a63cf, sleeve: 0x9b78dc, sleeveEnd: 0.68, pants: 0x4560a6, legW: 1.12,
    shoes: [0xb98a56, 0x6b4a2c, 0.06], hem: 0.56, hair: longHair(0x7a6040, 0.36), mask: bandana(daisies), scale: 1.05,
    extra: [ // fringed vest panels
      loft([[0, 1.06, 0.002, 0.146, 0.096, { chest: 1 }, 0x6b4a2e], [0, 0.98, 0.0, 0.172, 0.108, { chest: 1 }, 0x6b4a2e], [0, 0.8, -0.012, 0.155, 0.106, { spine: 1 }, 0x6b4a2e], [0, 0.72, -0.016, 0.156, 0.11, { hips: 0.5, spine: 0.5 }, 0x6b4a2e]],
        { sides: 20, wave: (a) => (Math.cos(a) > 0.62 ? 0.8 : 1.03) })
    ]
  });
  const rig = g.userData.rig;
  // flower crown instead of a plain headband
  const bloom = (petal, r, eye = 0xf2b430) => {
    const f = group(mesh(new THREE.SphereGeometry(r * 0.36, 6, 5).scale(1, 1, 0.7).translate(0, 0, r * 0.12), eye)), m = new THREE.MeshLambertMaterial({ color: petal, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) f.add(mesh(new THREE.CircleGeometry(r * 0.42, 6).scale(0.8, 1.3, 1).translate(0, r * 0.62, 0).rotateX(0.25).rotateZ((i / 6) * Math.PI * 2), m));
    return f;
  };
  const crown = group(mesh(new THREE.TorusGeometry(0.168, 0.011, 5, 26).rotateX(Math.PI / 2).scale(1, 1, 1.06), 0x6f8f3e));
  const petals = [0xfff6e0, 0xf07a9a, 0xf6b63c, 0xb79af0, 0xfff6e0, 0xf0603c];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2, f = bloom(petals[i % 6], i % 2 ? 0.034 : 0.046, i % 6 === 2 ? 0x8a4a1c : 0xf2b430);
    f.position.set(Math.sin(a) * 0.176, 0.006 * (i % 3), Math.cos(a) * 0.186); f.rotation.set(-0.35, a, 0, 'YXZ'); crown.add(f);
    if (i % 2) { const l = mesh(new THREE.SphereGeometry(0.022, 5, 4).scale(0.5, 1.2, 0.35), 0x7f9f46); l.position.set(Math.sin(a + 0.2) * 0.176, 0.024, Math.cos(a + 0.2) * 0.186); l.rotation.set(0.3, a, 0.7, 'YXZ'); crown.add(l); }
  }
  onBone(rig, 'head', crown, 0, 0.1, -0.006).rotation.x = -0.08;
  // daisies pinned to the vest and one tucked behind the ear side of the hair
  for (const [x, y, z, r, c] of [[0.108, 0.05, 0.088, 0.034, 0xfff6e0], [-0.112, -0.02, 0.09, 0.03, 0xf6b63c], [0.118, -0.06, 0.086, 0.026, 0xf07a9a]]) onBone(rig, 'chest', bloom(c, r), x, y, z).rotation.y = Math.sign(x) * 0.65;
  for (const [y, c] of [[-0.1, 0xfff6e0], [-0.2, 0xb79af0]]) for (const k of [-1, 1]) onBone(rig, 'head', bloom(c, 0.026), k * 0.155, y - (k > 0 ? 0.03 : 0), 0.075).rotation.y = k * 0.7;
  // round wire glasses
  const wire = flat(0xd9b04a), lens = new THREE.MeshLambertMaterial({ color: 0xf2b06a, transparent: true, opacity: 0.35 });
  const specs = group(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 5).rotateZ(Math.PI / 2), wire));
  for (const s of [-1, 1]) {
    const f = group(mesh(new THREE.TorusGeometry(0.044, 0.006, 5, 14), wire), mesh(new THREE.CircleGeometry(0.043, 14), lens),
      mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 4).rotateX(Math.PI / 2).translate(s * 0.044, 0, -0.075), wire));
    f.position.x = s * 0.062; f.rotation.y = s * 0.22;
    specs.add(f);
  }
  onBone(rig, 'head', specs, 0, 0.012, 0.166);
  // peace pendant
  const gold = flat(0xe2b93c), pend = group(mesh(new THREE.TorusGeometry(0.03, 0.006, 5, 14), gold), mesh(new THREE.BoxGeometry(0.007, 0.06, 0.006), gold));
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.007, 0.032, 0.006), gold); b.position.set(s * 0.01, -0.012, 0); b.rotation.z = s * 0.75; pend.add(b); }
  onBone(rig, 'chest', pend, 0, 0.0, 0.128);
  // sketchbook of clouds in the lap, pencil in hand
  const page = pixelTexture(24, 32, (ctx) => {
    ctx.fillStyle = '#f7efd9'; ctx.fillRect(0, 0, 24, 32); ctx.fillStyle = '#7f8ea6';
    for (const [x, y, w] of [[4, 9, 9], [6, 7, 5], [11, 18, 9], [13, 16, 5], [3, 25, 7]]) ctx.fillRect(x, y, w, 2);
  });
  const book = group(box(0.25, 0.018, 0.33, 0, 0, 0, flat(0x7a4e2c)), box(0.23, 0.012, 0.31, 0, 0.013, 0, new THREE.MeshLambertMaterial({ map: page })));
  book.rotation.x = 0.5;
  onBone(rig, 'hips', book, 0.03, 0.16, 0.29);
  const pencil = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 5), 0xf2b52c);
  pencil.rotation.x = 0.9;
  onBone(rig, 'handR', pencil, 0, -0.1, 0.03);
  rig.home = 'sketch';
  return g;
}

export function buildKid() {
  const g = person({
    tone: 'mixed', eyes: 'kid', iris: ['#4a2e18', '#80552f'], brow: '#1c120d', shirt: 0xf39a26, sleeve: 0xf7b04a, sleeveEnd: 0.9, pants: 0x3f62b0,
    shoes: [0xd8433a, 0xf4eee0, 0.12], hair: [], mask: plainMask('#8fcfe6', '#74b4cf', 0xe6f4f8), scale: 0.72
  });
  const rig = g.userData.rig;
  // cap, backwards
  const cap = group(
    mesh(new THREE.SphereGeometry(0.178, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.84, 1.06), 0xe8662a),
    mesh(new THREE.CylinderGeometry(0.1775, 0.172, 0.05, 20, 1, true, Math.PI * 0.52, Math.PI * 0.96).scale(1, 1, 1.06).translate(0, -0.025, 0), new THREE.MeshLambertMaterial({ color: 0xe8662a, side: THREE.DoubleSide })),
    mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.014, 16, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 1.2).translate(0, -0.04, -0.13), 0xc44e1c),
    mesh(new THREE.SphereGeometry(0.018, 7, 5).translate(0, 0.152, 0), 0xc44e1c));
  cap.rotation.x = -0.1;
  onBone(rig, 'head', cap, 0, 0.066, -0.006);
  // star on the shirt
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.026 : 0.06; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  onBone(rig, 'chest', mesh(new THREE.ShapeGeometry(star), 0xfff3cf), 0, -0.04, 0.119);
  rig.bones.head.scale.setScalar(1.36); // little body, big head
  rig.home = 'cheer';
  return g;
}

export function buildParent() {
  // Mom: olive tunic tied at the waist, long loose hair, sun hat, tote bag
  const wave = longHair(0x5a3520, 0.42, 0.4);
  for (const s of [-1, 1]) wave.push( // soft locks falling forward over the shoulders
    lock([[s * 0.13, 0.05, 0.07], [s * 0.165, -0.06, 0.075], [s * 0.15, -0.18, 0.085], [s * 0.165, -0.3, 0.1], [s * 0.135, -0.4, 0.11]], 0.042, 0x633b24),
    lock([[s * 0.145, 0.02, 0.0], [s * 0.185, -0.1, 0.02], [s * 0.17, -0.25, 0.04], [s * 0.185, -0.4, 0.045]], 0.05, 0x553220));
  const floral = pixelTexture(40, 40, (ctx) => {
    ctx.fillStyle = '#fbf3e6'; ctx.fillRect(0, 0, 40, 40);
    for (const [x, y, c] of [[6, 8, '#e58a7c'], [20, 14, '#8fae6a'], [33, 7, '#e8b04a'], [12, 24, '#e8b04a'], [27, 26, '#e58a7c'], [6, 36, '#8fae6a'], [37, 34, '#e58a7c'], [19, 35, '#c98fc0']]) {
      ctx.fillStyle = c; ctx.fillRect(x - 1, y - 2, 2, 4); ctx.fillRect(x - 2, y - 1, 4, 2);
    }
  });
  const rust = 0xc8693c;
  const g = person({
    tone: 'light', eyes: 'mom', iris: ['#5a3c22', '#8a6238'], brow: '#5a3520', shirt: 0x7f9a3c, sleeve: 0x8dab48, sleeveEnd: 0.8, pants: 0x34599a, legW: 0.95, womanly: true,
    shoes: [0x9a5a34, 0x4a2c1a, 0.15], hem: 0.5, hair: wave, mask: surgicalMask(floral, 0xfbf3e6), scale: 1.02,
    extra: [
      loft([[0, 0.815, 0, 0.122, 0.095, { spine: 1 }, rust], [0, 0.77, 0, 0.126, 0.1, { spine: 0.6, hips: 0.4 }, rust]], { sides: 18 }), // sash
      loft([[0.07, 0.8, 0.095, 0.022, 0.014, { spine: 1 }, rust], [0.078, 0.7, 0.118, 0.022, 0.012, { hips: 1 }, rust], [0.086, 0.62, 0.142, 0.028, 0.008, { hips: 1 }, rust]], { sides: 6 })
    ]
  });
  const rig = g.userData.rig, straw = 0x8a7f74;
  const crown = mesh(new THREE.CylinderGeometry(0.142, 0.192, 0.14, 20), straw);
  crown.position.y = 0.05;
  const ribbon = mesh(new THREE.CylinderGeometry(0.189, 0.198, 0.036, 20), rust);
  const bow = group(mesh(new THREE.SphereGeometry(0.03, 7, 5).scale(1.5, 0.8, 0.5).translate(0.035, 0, 0), rust), mesh(new THREE.SphereGeometry(0.03, 7, 5).scale(1.5, 0.8, 0.5).translate(-0.035, 0, 0), rust), mesh(new THREE.SphereGeometry(0.016, 6, 5), 0xa8502a));
  bow.position.set(0.142, 0.0, 0.142); bow.rotation.y = 0.78;
  onBone(rig, 'head', group(brim(0.33, straw, 0.06), crown, ribbon, bow), 0, 0.115, -0.01).rotation.x = -0.1;
  const gold = flat(0xe8bc48);
  for (const s of [-1, 1]) onBone(rig, 'head', mesh(new THREE.TorusGeometry(0.022, 0.004, 5, 14).rotateY(Math.PI / 2), gold), s * 0.166, -0.07, 0.02);
  const cup = group(mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.095, 10), 0xf7f0e2), mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.036, 10), 0xb5703c), mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.014, 10).translate(0, 0.052, 0), 0x5a3a26));
  cup.rotation.x = Math.PI / 2 + 0.25;
  onBone(rig, 'handR', cup, 0.012, -0.075, 0.045);
  // tote on her other shoulder, a toy dinosaur's head sticking out
  const canvas = flat(0xf0e2c2), tote = group(
    box(0.1, 0.26, 0.27, 0, -0.42, 0, canvas), box(0.105, 0.05, 0.275, 0, -0.44, 0, flat(rust)),
    mesh(new THREE.TorusGeometry(0.1, 0.009, 5, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 3.1, 1).translate(0, -0.3, 0), canvas),
    mesh(new THREE.SphereGeometry(0.04, 8, 6).scale(0.8, 0.9, 1.3).translate(0, -0.25, 0.05), 0x6fb07a), mesh(new THREE.SphereGeometry(0.007, 5, 4).translate(0.03, -0.235, 0.07), 0x1d1512));
  onBone(rig, 'chest', tote, 0.235, 0.115, -0.03);
  rig.home = 'coffee';
  return g;
}

export function buildFisherman() {
  const tufts = [-1, 1].flatMap((s) => [
    lock([[s * 0.13, 0.05, 0.02], [s * 0.165, 0.0, 0.02], [s * 0.16, -0.06, 0.03]], 0.03, 0xa7a49c),
    lock([[s * 0.1, 0.05, -0.1], [s * 0.13, -0.03, -0.12], [s * 0.1, -0.1, -0.11]], 0.045, 0x97948c)
  ]);
  const wader = 0x3f5a55, vest = 0x8a7a4e;
  const g = person({
    tone: 'weathered', eyes: 'fisherman', iris: ['#4a6a78', '#7f9fae'], brow: '#a7a49c', shirt: 0x5b6f7c, sleeve: 0x6d828f, sleeveEnd: 0.66, pants: wader, legW: 1.28,
    shoes: [0x3a4a44, 0x20262a, 0.2], build: 1.1, hem: 0.6, hair: [shortHair(0x97948c, 0.1), ...tufts], mask: plainMask('#8c8f92', '#75787b', 0xd8d8d4), scale: 1.08,
    extra: [
      loft([[0, 1.05, 0.002, 0.158, 0.104, { chest: 1 }, vest], [0, 0.97, 0.004, 0.18, 0.124, { chest: 1 }, vest], [0, 0.82, 0.002, 0.168, 0.124, { spine: 1 }, vest], [0, 0.76, 0.002, 0.172, 0.13, { spine: 0.6, hips: 0.4 }, 0x75663f]],
        { sides: 20, wave: (a) => (Math.cos(a) > 0.9 ? 0.9 : 1) }),
      loft([[0, 0.76, 0, 0.17, 0.132, { spine: 0.5, hips: 0.5 }, wader], [0, 0.62, 0, 0.178, 0.142, { hips: 1 }, wader], [0, 0.55, 0, 0.17, 0.14, { hips: 0.7, thighL: 0.15, thighR: 0.15 }, wader]], { sides: 16 })
    ]
  });
  const rig = g.userData.rig, hat = 0x8a5a32;
  for (const s of [-1, 1]) onBone(rig, 'chest', box(0.07, 0.065, 0.02, 0, 0, 0, flat(0x75663f)), s * 0.085, -0.05, 0.118).rotation.y = s * 0.45;
  const crown = mesh(new THREE.CylinderGeometry(0.12, 0.166, 0.12, 16), hat);
  crown.position.y = 0.05;
  const h = group(brim(0.25, hat, 0.055), crown, mesh(new THREE.CylinderGeometry(0.162, 0.17, 0.026, 16), 0x4a3524));
  [[0.13, 0xe0492e], [-0.6, 0xf2c23a], [0.8, 0x5aa0c8]].forEach(([a, c]) => { const f = mesh(new THREE.ConeGeometry(0.012, 0.05, 5), c); f.position.set(Math.sin(a) * 0.17, 0.02, Math.cos(a) * 0.17); f.rotation.z = 0.6; h.add(f); });
  onBone(rig, 'head', h, 0, 0.108, -0.01).rotation.x = -0.06;
  // rod: main.js keeps the line hanging straight down from rod.tip
  const rod = group(mesh(new THREE.CylinderGeometry(0.005, 0.014, 1.7, 6).translate(0, 0.72, 0), 0x6b4326), mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 7).translate(0, -0.04, 0), 0xc79a62), mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10).rotateZ(Math.PI / 2).translate(0, 0.09, 0.035), 0x9aa0a4));
  rod.rotation.set(2.1, 0, -0.5);
  onBone(rig, 'handR', rod, 0, -0.09, 0.02);
  const tip = new THREE.Object3D(); tip.position.y = 1.56; rod.add(tip);
  rig.rodTip = tip;
  rig.home = 'fish';
  return g;
}

export function buildBarista() {
  const cap = 0x4f6b8c; // faded denim
  const g = person({
    tone: 'tan', eyes: 'barista', iris: ['#4a3320', '#7a5836'], brow: '#1f1713', shirt: 0xa8483a, sleeve: 0xb9574a, sleeveEnd: 0.72, pants: 0x2e2a2c, shoes: [0x2a2422, 0x181412, 0.1],
    hair: [shortHair(0x241a14, 0.08)], mask: plainMask('#33302f', '#242120', 0x33302f), scale: 1.04,
    extra: [loft([[0, 1.03, 0.012, 0.1, 0.11, { chest: 1 }, 0xe8dcc0], [0, 0.95, 0.012, 0.15, 0.112, { chest: 1 }, 0xe8dcc0], [0, 0.8, 0.012, 0.15, 0.11, { spine: 1 }, 0xe8dcc0], [0, 0.6, 0.014, 0.17, 0.134, { hips: 1 }, 0xe8dcc0]],
      { sides: 20, wave: (a) => (Math.cos(a) > 0.1 ? 1.02 : 0.8) })]
  });
  const rig = g.userData.rig;
  // cap pulled low, shading the eyes
  const c = group(
    mesh(new THREE.SphereGeometry(0.178, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.48).scale(1, 0.86, 1.07), cap),
    mesh(new THREE.SphereGeometry(0.016, 7, 5).translate(0, 0.153, 0), 0x3f5674),
    mesh(new THREE.CylinderGeometry(0.125, 0.13, 0.014, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.25).translate(0, 0.0, 0.12), 0x3f5674));
  c.rotation.x = 0.2; c.scale.set(1.07, 1.1, 1.07);
  onBone(rig, 'head', c, 0, 0.066, -0.004);
  rig.home = 'lean';
  return g;
}

// ---------------------------------------------------------------- animals

// Smooth body swept through [x, y, z, halfWidth, halfHeight, colour] stations
export function sweep(stations, sides = 10) {
  const pos = [], col = [], index = [], c = new THREE.Color(), t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  const P = stations.map((s) => new THREE.Vector3(s[0], s[1], s[2]));
  stations.forEach(([, , , rw, rh, color], i) => {
    t.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
    side.set(1, 0, 0).addScaledVector(t, -t.x).normalize();
    up.crossVectors(t, side);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, u = Math.cos(a), w = Math.sin(a);
      pos.push(P[i].x + side.x * w * rw + up.x * u * rh, P[i].y + side.y * w * rw + up.y * u * rh, P[i].z + side.z * w * rw + up.z * u * rh);
      const cc = Array.isArray(color) ? (up.y * u + side.y * w < -0.25 ? color[1] : color[0]) : color; // [back, belly]
      c.set(cc); col.push(c.r, c.g, c.b);
    }
  });
  const S = sides + 1;
  for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < sides; j++) { const a = i * S + j; index.push(a, a + 1, a + S, a + 1, a + S + 1, a + S); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
let coat = null;
const fur = (...geos) => {
  coat ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], coat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
function eyeballs(head, x, y, z, r) {
  const lids = [];
  for (const s of [-1, 1]) {
    const e = group(mesh(new THREE.SphereGeometry(r, 8, 6), 0x1d1512), mesh(new THREE.SphereGeometry(r * 0.35, 5, 4).translate(s * r * 0.15, r * 0.45, r * 0.75), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    e.position.set(s * x, y, z);
    head.add(e); lids.push(e);
  }
  return lids;
}
const pivot = (x, y, z, ...kids) => { const g = group(...kids); g.position.set(x, y, z); return g; };

export function buildDog() {
  const G = 0xdba040, C = 0xf6dfa4, D = 0xb87a2a, both = [G, C], g = new THREE.Group(), body = new THREE.Group();
  body.add(fur(sweep([[0, 0.46, -0.36, 0.01, 0.01, G], [0, 0.46, -0.33, 0.1, 0.1, both], [0, 0.45, -0.2, 0.135, 0.145, both], [0, 0.44, 0, 0.135, 0.145, both],
    [0, 0.46, 0.18, 0.145, 0.165, both], [0, 0.52, 0.29, 0.12, 0.15, both], [0, 0.62, 0.36, 0.092, 0.11, [G, C]], [0, 0.72, 0.4, 0.085, 0.09, G]], 14)));
  const legs = [];
  for (const [x, z, back] of [[0.085, 0.22, 0], [-0.085, 0.22, 0], [0.09, -0.24, 1], [-0.09, -0.24, 1]]) {
    const shin = pivot(0, -0.19, back ? -0.03 : 0, fur(sweep([[0, 0.02, 0, 0.042, 0.042, G], [0, -0.09, back ? 0.02 : 0, 0.032, 0.034, G], [0, -0.17, back ? 0.03 : 0.0, 0.034, 0.036, C], [0, -0.2, back ? 0.05 : 0.025, 0.042, 0.05, C], [0, -0.215, 0.03, 0.004, 0.004, C]], 8)));
    const leg = pivot(x, 0.4, z, fur(sweep([[0, 0.05, 0, 0.055, back ? 0.1 : 0.07, G], [0, -0.06, 0, 0.056, back ? 0.085 : 0.06, G], [0, -0.19, back ? -0.03 : 0, 0.042, 0.045, G]], 8)), shin);
    leg.userData.shin = shin; body.add(leg); legs.push(leg);
  }
  // plumed tail
  const tail = pivot(0, 0.5, -0.33, fur(sweep([[0, 0, 0.02, 0.03, 0.03, G], [0, 0.07, -0.09, 0.034, 0.05, [G, C]], [0, 0.17, -0.17, 0.034, 0.075, [G, C]], [0, 0.29, -0.19, 0.028, 0.06, [G, C]], [0, 0.37, -0.16, 0.003, 0.004, C]], 8)));
  const head = pivot(0, 0.76, 0.42);
  head.add(fur(sweep([[0, 0.02, -0.12, 0.02, 0.02, G], [0, 0.03, -0.08, 0.098, 0.095, G], [0, 0.035, 0.0, 0.112, 0.108, G], [0, 0.015, 0.075, 0.088, 0.088, G], [0, -0.02, 0.12, 0.058, 0.056, [G, C]], [0, -0.03, 0.19, 0.052, 0.046, C], [0, -0.03, 0.225, 0.034, 0.03, C], [0, -0.028, 0.235, 0.002, 0.002, C]], 12)));
  head.add(mesh(new THREE.SphereGeometry(0.024, 8, 6).scale(1.15, 0.8, 0.8).translate(0, 0.002, 0.226), 0x221815));
  const tongue = mesh(new THREE.SphereGeometry(0.026, 8, 6).scale(0.9, 0.25, 1.6).translate(0, -0.03, 0.03), 0xf0808c);
  tongue.position.set(0.012, -0.05, 0.175); tongue.rotation.x = 0.85; head.add(tongue);
  const eyes = eyeballs(head, 0.054, 0.052, 0.09, 0.023);
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.016, 6, 5).scale(1.3, 0.5, 0.6).translate(s * 0.048, 0.088, 0.086), D));
    const ear = pivot(s * 0.088, 0.085, -0.015, fur(sweep([[0, 0.01, 0, 0.012, 0.03, D], [s * 0.035, -0.02, 0, 0.018, 0.052, D], [s * 0.052, -0.09, 0.01, 0.018, 0.058, D], [s * 0.046, -0.15, 0.015, 0.012, 0.035, D], [s * 0.042, -0.17, 0.015, 0.002, 0.004, D]], 8)));
    head.add(ear); (g.userData.ears ??= []).push(ear);
  }
  const collar = mesh(new THREE.TorusGeometry(0.094, 0.017, 7, 16).scale(1, 1.12, 1), 0xd0302e);
  collar.position.set(0, 0.665, 0.375); collar.rotation.x = 0.95 + Math.PI / 2 - 0.4;
  body.add(collar, pivot(0, 0.575, 0.47, mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 10).rotateX(Math.PI / 2), 0xf2c84b)), tail, head);
  // his ball, once he has it back
  const ball = mesh(new THREE.IcosahedronGeometry(0.065, 2), 0xd9e84a); ball.position.set(0.24, 0.065, 0.62); ball.visible = false;
  g.add(body, ball);
  Object.assign(g.userData, { body, legs, tail, head, tongue, eyes, ball });
  return g;
}

export function buildSquirrel() {
  const R = 0xa9622e, C = 0xf0d6a8, T = 0x9a6a34, g = new THREE.Group(), body = new THREE.Group();
  body.add(fur(sweep([[0, 0.05, -0.1, 0.02, 0.02, R], [0, 0.09, -0.09, 0.085, 0.09, R], [0, 0.15, -0.045, 0.1, 0.105, R], [0, 0.23, 0.0, 0.08, 0.08, R], [0, 0.3, 0.025, 0.055, 0.055, R], [0, 0.34, 0.035, 0.05, 0.05, R]], 12)));
  body.add(mesh(new THREE.SphereGeometry(0.075, 10, 8).scale(0.85, 1.25, 0.55).translate(0, 0.18, 0.05), C));
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.SphereGeometry(0.062, 9, 7).scale(0.7, 1, 1.1).translate(s * 0.078, 0.075, 0.0), R),
      mesh(new THREE.SphereGeometry(0.03, 8, 5).scale(0.8, 0.5, 2).translate(s * 0.07, 0.016, 0.055), T),
      fur(sweep([[s * 0.06, 0.25, 0.04, 0.022, 0.022, R], [s * 0.062, 0.21, 0.08, 0.018, 0.018, R], [s * 0.026, 0.215, 0.115, 0.014, 0.014, R]], 7)));
  }
  // one brush of a tail, up the back and curling over
  const tail = pivot(0, 0.07, -0.12, fur(sweep([[0, -0.03, 0.03, 0.02, 0.025, T], [0, 0.02, -0.06, 0.05, 0.055, T], [0, 0.14, -0.12, 0.07, 0.085, [T, 0xc9964e]], [0, 0.28, -0.11, 0.078, 0.095, [T, 0xc9964e]], [0, 0.4, -0.05, 0.07, 0.085, [T, 0xc9964e]], [0, 0.46, 0.0, 0.055, 0.065, 0xc9964e], [0, 0.44, -0.0 + 0.055, 0.035, 0.04, 0xd9ab62], [0, 0.4, 0.075, 0.004, 0.005, 0xd9ab62]], 12)));
  const head = pivot(0, 0.385, 0.05);
  head.add(fur(sweep([[0, 0, -0.075, 0.01, 0.01, R], [0, 0.01, -0.05, 0.062, 0.06, R], [0, 0.01, 0.01, 0.074, 0.068, R], [0, -0.005, 0.06, 0.05, 0.046, [R, C]], [0, -0.015, 0.092, 0.026, 0.026, C], [0, -0.015, 0.104, 0.002, 0.002, C]], 12)),
    mesh(new THREE.SphereGeometry(0.011, 7, 5).translate(0, -0.004, 0.102), 0x2a1a14),
    mesh(new THREE.BoxGeometry(0.018, 0.018, 0.006).translate(0, -0.042, 0.084), 0xfffaf0));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6).translate(s * 0.036, -0.022, 0.05), C));
    const ear = mesh(new THREE.ConeGeometry(0.022, 0.075, 6), R); ear.position.set(s * 0.045, 0.085, -0.02); ear.rotation.z = -s * 0.2; head.add(ear);
  }
  const eyes = eyeballs(head, 0.05, 0.02, 0.046, 0.015);
  const acorn = pivot(0, 0.215, 0.13, mesh(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1.2, 1), 0xc98f3e), mesh(new THREE.SphereGeometry(0.034, 8, 4, 0, 6.3, 0, 1.5).translate(0, 0.008, 0), 0x6b4424));
  body.add(tail, head, acorn);
  g.add(body);
  g.scale.setScalar(1.25);
  Object.assign(g.userData, { body, tail, head, eyes, acorn });
  return g;
}

export function buildBird() {
  const B = 0x6f4a32, O = 0xe86a34, g = new THREE.Group(), body = new THREE.Group();
  body.add(fur(sweep([[0, 0.1, -0.15, 0.012, 0.01, B], [0, 0.1, -0.1, 0.05, 0.045, [B, 0xf2e2c8]], [0, 0.11, -0.02, 0.085, 0.085, [B, O]], [0, 0.135, 0.05, 0.08, 0.085, [B, O]], [0, 0.18, 0.085, 0.055, 0.06, [B, O]]], 12)));
  const head = pivot(0, 0.225, 0.1, fur(sweep([[0, 0, -0.06, 0.008, 0.008, 0x4a3226], [0, 0, -0.045, 0.045, 0.045, 0x4a3226], [0, 0, 0.0, 0.058, 0.056, 0x4a3226], [0, -0.006, 0.04, 0.036, 0.036, 0x4a3226], [0, -0.008, 0.058, 0.004, 0.004, 0x4a3226]], 10)),
    mesh(new THREE.ConeGeometry(0.014, 0.05, 5).rotateX(Math.PI / 2).translate(0, -0.008, 0.075), 0xf2a62c));
  const eyes = eyeballs(head, 0.042, 0.012, 0.026, 0.011);
  const wings = [-1, 1].map((s) => {
    const w = pivot(s * 0.07, 0.145, 0.01, mesh(new THREE.SphereGeometry(0.1, 8, 5).scale(0.95, 0.14, 0.62).translate(s * 0.085, 0, -0.02), 0x5a3c2a));
    body.add(w); return w;
  });
  const tail = mesh(new THREE.BoxGeometry(0.055, 0.012, 0.13).translate(0, 0, -0.065), 0x4a3226); tail.position.set(0, 0.1, -0.13); tail.rotation.x = 0.15;
  const legs = [-1, 1].map((s) => { const l = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 4).translate(0, -0.035, 0), 0xf2a62c); l.position.set(s * 0.03, 0.05, 0.02); return l; });
  body.add(head, tail, ...legs);
  g.add(body);
  g.scale.setScalar(1.35);
  Object.assign(g.userData, { body, head, wings, legs, eyes });
  return g;
}

export function buildDuck(kind = 0) {
  // 0/1 white ducks, 2 a Canada goose — as drawn in the 8-bit pond
  const goose = kind === 2, W = goose ? 0x9a8468 : 0xf7f1e2, H = goose ? 0x26221f : 0xf7f1e2, g = new THREE.Group();
  g.add(fur(sweep([[0, 0.1, -0.22, 0.004, 0.004, W], [0, 0.075, -0.15, 0.06, 0.045, W], [0, 0.05, -0.02, 0.1, 0.075, W], [0, 0.05, 0.09, 0.08, 0.07, W], [0, 0.08, 0.13, 0.04, 0.045, H], [0, goose ? 0.24 : 0.17, 0.145, 0.026, 0.028, H], [0, goose ? 0.3 : 0.215, 0.155, 0.04, 0.036, H], [0, goose ? 0.3 : 0.215, 0.2, 0.02, 0.02, H]], 12)));
  const hy = goose ? 0.295 : 0.21;
  g.add(mesh(new THREE.BoxGeometry(0.034, 0.014, 0.05).translate(0, hy, 0.225), goose ? 0x1a1817 : 0xf2a02c));
  if (goose) g.add(mesh(new THREE.SphereGeometry(0.03, 7, 5).scale(1.4, 0.7, 0.7).translate(0, hy - 0.022, 0.155), 0xf4efe2));
  eyeballs(g, 0.032, hy + 0.014, 0.168, 0.007);
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.075, 8, 6).scale(0.3, 0.6, 1.4).translate(s * 0.088, 0.075, -0.05), goose ? 0x7d6a52 : 0xe6dcc6));
  g.scale.setScalar(1.45);
  return g;
}

export function buildTurtle() {
  const g = new THREE.Group(), skin = 0x7f9a44;
  const shell = pixelTexture(24, 12, (ctx) => {
    ctx.fillStyle = '#4e6330'; ctx.fillRect(0, 0, 24, 12); ctx.fillStyle = '#75893c';
    for (let x = 0; x < 24; x += 6) for (let y = 1; y < 12; y += 5) ctx.fillRect(x + 1, y, 4, 3);
  });
  g.add(mesh(new THREE.SphereGeometry(0.15, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.62, 1.15).translate(0, 0.03, 0), new THREE.MeshLambertMaterial({ map: shell })),
    mesh(new THREE.CylinderGeometry(0.145, 0.13, 0.035, 14).scale(0.93, 1, 1.18).translate(0, 0.025, 0), 0xb0a050));
  const head = pivot(0, 0.055, 0.17, fur(sweep([[0, -0.01, -0.03, 0.026, 0.024, skin], [0, 0.02, 0.03, 0.028, 0.026, skin], [0, 0.035, 0.07, 0.034, 0.03, skin], [0, 0.03, 0.105, 0.02, 0.018, skin], [0, 0.028, 0.112, 0.002, 0.002, skin]], 8)));
  eyeballs(head, 0.027, 0.046, 0.078, 0.007);
  for (const [x, z] of [[0.12, 0.1], [-0.12, 0.1], [0.12, -0.11], [-0.12, -0.11]]) g.add(mesh(new THREE.SphereGeometry(0.036, 7, 5).scale(1.3, 0.5, 1).translate(x, 0.015, z), skin));
  g.add(head);
  g.userData.head = head;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export const NPC_BUILDERS = {
  hippie: buildHippie, kid: buildKid, parent: buildParent, fisherman: buildFisherman, coffeeCart: buildBarista,
  dog: buildDog, squirrel: buildSquirrel, bird: buildBird
};

// ---------------------------------------------------------------- animation

// ctx: { t, speed, talking, happy, near, stopped }
export function updateNPC(id, m, dt, ctx) {
  const { t, speed = 0, talking = false, happy = false } = ctx, u = m.userData;
  if (u.rig) {
    let pose = u.rig.home, lift = 0;
    if (id === 'kid') { // bouncing on the spot unless running or chatting
      if (speed > 0.5 || talking) pose = 'stand';
      else lift = Math.abs(Math.sin(t * 5.2)) * 0.16;
    }
    if (id === 'hippie' && talking) pose = 'sketchUp';
    if (id === 'fisherman' && talking) pose = 'stand';
    if (id === 'fisherman') u.rig.bones.handR.children.forEach((c) => { if (c.type === 'Group') c.rotation.x = talking ? 2.9 : 2.1; });
    setPose(m, pose, happy ? 'happy' : null);
    animate(m, dt, speed);
    m.position.y += lift;
    return;
  }
  if (u.eyes) { const shut = (t * 0.31 + m.id) % 1 < 0.035; for (const e of u.eyes) e.scale.y = shut ? 0.12 : 1; }
  if (id === 'dog') {
    const joy = happy || talking ? 1 : 0;
    u.tail.rotation.y = Math.sin(t * (joy ? 19 : 8)) * (joy ? 0.75 : 0.45);
    u.body.rotation.y = Math.sin(t * (joy ? 19 : 8) + 2.6) * (joy ? 0.05 : 0.015);
    u.head.rotation.x = -0.1 + Math.sin(t * 6) * 0.03;
    u.head.rotation.z = Math.sin(t * 0.6) * 0.16;
    u.body.position.y = joy ? Math.abs(Math.sin(t * 7)) * 0.05 : Math.sin(t * 6) * 0.004;
    u.tongue.scale.z = 1 + Math.sin(t * 9) * 0.12;
    u.ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (0.05 + Math.abs(Math.sin(t * 7)) * 0.12 * joy); });
    u.ball.visible = happy;
  } else if (id === 'squirrel') {
    const run = clamp01(speed / 3);
    u.tail.rotation.x = Math.sin(t * 2.4) * 0.07 + (Math.sin(t * 0.9) > 0.9 ? Math.sin(t * 26) * 0.12 : 0) - run * 0.8;
    u.body.rotation.x = run * 0.75;
    u.body.position.y = run * Math.abs(Math.sin(t * 16)) * 0.13;
    u.head.rotation.y = run ? 0 : Math.round(Math.sin(t * 1.1) * 1.6) * 0.35;
    u.head.rotation.x = -run * 0.6 + Math.sin(t * 13) * 0.03;
    u.acorn.visible = happy;
  } else if (id === 'bird') {
    const flying = !ctx.stopped, flap = Math.sin(t * 19);
    u.wings.forEach((w, i) => {
      const s = i ? 1 : -1;
      w.rotation.z = flying ? s * flap * 0.95 : 0;
      w.rotation.y = flying ? 0 : s * 1.32;

    });
    u.legs.forEach((l) => { l.visible = !flying; });
    u.body.rotation.x = flying ? 0.12 : -0.25;
    u.body.position.y = flying ? 0 : 0.03 + Math.max(0, Math.sin(t * 5)) * 0.05 * (Math.sin(t * 0.8) > 0.2 ? 1 : 0);
    u.head.rotation.y = flying ? 0 : Math.round(Math.sin(t * 1.7) * 1.5) * 0.45;
  }
}
