// Dialog portraits: each speaker's own 3D model, posed for a bust shot and
// "painted" — flat colour, hard cel shadows, ink outlines and a rim light over
// a graphic backdrop. They breathe, blink and react to what is being said.
//
// Three small passes, drawn with the game's own renderer just before the scene:
// flat colour + depth, normals, then the ink-and-paint shader.

import * as THREE from 'three';
import { buildHeroine, buildHero, buildBug, setPose, animate, EYES } from './couple.js';
import { NPC_BUILDERS, updateNPC } from './cast.js';

export const W = 340, H = 520;

// ---------------------------------------------------------------- faces

// Same face layout as the in-game pixel face (68 x 84), drawn smooth and large
function paintedFace({ skin, iris, brow, style }, mood) {
  const E = EYES[style] ?? EYES.hero, INK = '#2a1712', K = 12;
  const c = document.createElement('canvas');
  c.width = 68 * K; c.height = 84 * K;
  const x = c.getContext('2d');
  x.scale(K, K);
  x.fillStyle = skin.base; x.fillRect(0, 0, 68, 84);
  x.lineCap = x.lineJoin = 'round';
  const w = E.w + 0.6, h = E.h + (mood === 'wide' ? 2 : 0) + 0.5, lid = mood === 'wide' ? 0 : E.half * 0.9;
  for (const s of [-1, 1]) {
    x.save();
    x.translate(34, 42); x.scale(s, 1); // now +x runs outward from the nose
    const a = E.gap - 0.3, b = a + w, mid = (a + b) / 2, top = -h + lid;
    // blush
    const g = x.createRadialGradient(mid + 1.5, 5, 0, mid + 1.5, 5, 6);
    g.addColorStop(0, skin.blush); g.addColorStop(1, skin.blush + '00');
    x.fillStyle = g; x.fillRect(a - 4, -2, w + 10, 14);
    x.strokeStyle = INK;
    const upper = (y0 = 0) => { // lid line: inner corner, arch, slightly lifted outer corner
      x.moveTo(a, -h * 0.42 + y0);
      x.bezierCurveTo(a + w * 0.16, top - 0.6 + y0, a + w * 0.62, top - 1.3 + y0, b, -h * 0.55 + y0);
    };
    if (mood === 'happy' || mood === 'blink') {
      const up = mood === 'happy' ? -1 : 1, y = mood === 'happy' ? -h * 0.32 : -h * 0.3;
      x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, y);
      x.quadraticCurveTo(mid, y + up * h * 0.52, b, y - 0.3); x.stroke();
    } else {
      const eye = () => { x.beginPath(); upper(); x.bezierCurveTo(b - 0.3, -0.6, a + w * 0.7, 0.4, mid, 0.4); x.bezierCurveTo(a + w * 0.2, 0.4, a + 0.2, -h * 0.12, a, -h * 0.42); };
      eye(); x.fillStyle = '#fffaf1'; x.fill();
      x.save(); eye(); x.clip();
      const r = E.iris * 0.56, cy = -h * 0.47 + lid * 0.25, ry = Math.max(r * 1.08, h * 0.46);
      const ig = x.createLinearGradient(0, cy - ry, 0, cy + ry);
      ig.addColorStop(0, iris[0]); ig.addColorStop(0.45, iris[0]); ig.addColorStop(1, iris[1]);
      x.fillStyle = ig; x.beginPath(); x.ellipse(mid - 0.3, cy, r, ry, 0, 0, 7); x.fill();
      x.lineWidth = 0.5; x.stroke();
      x.fillStyle = '#170d0b'; x.beginPath(); x.ellipse(mid - 0.3, cy + 0.1, r * 0.48, ry * 0.55, 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(42,23,18,.28)'; x.beginPath(); upper(1.6); x.lineTo(b, top - 4); x.lineTo(a, top - 4); x.fill(); // lid shadow
      x.restore();
      x.fillStyle = '#fff'; // catchlights stay on the same side in both eyes
      x.beginPath(); x.ellipse(mid - 0.3 - s * r * 0.42, cy - ry * 0.36, r * 0.34, ry * 0.26, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(mid - 0.3 + s * r * 0.38, cy + ry * 0.48, r * 0.16, r * 0.16, 0, 0, 7); x.fill();
      if (E.shadow) { x.strokeStyle = skin.blush; x.lineWidth = 1.6; x.beginPath(); upper(-1.7); x.stroke(); }
      x.strokeStyle = skin.shade; x.lineWidth = 0.7; x.beginPath(); upper(-2.2); x.stroke(); // crease
      x.strokeStyle = INK; x.lineWidth = E.lash === 2 ? 1.7 : 1.25; x.beginPath(); upper(); x.stroke();
      x.lineWidth = 0.5; x.beginPath(); x.moveTo(b - 0.6, -h * 0.25); x.quadraticCurveTo(b - 2, 0.3, mid, 0.5); x.stroke();
    }
    if (E.lash) for (let i = 0; i < E.lash + 1; i++) { // outer lashes
      const y = mood === 'happy' || mood === 'blink' ? -h * 0.32 : -h * 0.55;
      x.lineWidth = 0.9; x.beginPath(); x.moveTo(b - i * 1.3, y - i * 0.9);
      x.quadraticCurveTo(b + 1.1 - i, y - 0.9 - i, b + 1.7 - i * 1.1, y - 2 - i * 0.9); x.stroke();
    }
    if (E.lines) { x.strokeStyle = skin.shade; x.lineWidth = 0.6; for (const d of [-1, 0, 1]) { x.beginPath(); x.moveTo(b + 1.4, -h * 0.4 + d * 1.6); x.lineTo(b + 4.6, -h * 0.4 + d * 3); x.stroke(); } }
    // brow: a tapered stroke
    const [th, lift, tilt] = E.brow, up = mood === 'wide' ? 3 : mood === 'happy' ? 1.6 : 0;
    const by = Math.min(-h - 3.2, -15.4 + lift) - up, T = 0.7 + th * 0.5;
    x.fillStyle = brow; x.beginPath(); x.moveTo(a - 0.6, by - tilt * 0.8);
    x.quadraticCurveTo(mid, by - 2.4 - tilt * 0.3, b + 1.6, by + 1);
    x.quadraticCurveTo(mid, by - 2.2 + T * 1.3, a - 0.4, by - tilt * 0.8 + T); x.fill();
    x.restore();
  }
  // bridge of the nose, just above the mask
  x.strokeStyle = skin.shade; x.lineWidth = 0.8; x.beginPath(); x.moveTo(35.6, 37); x.quadraticCurveTo(36.8, 41, 35, 44); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- backdrops

const petal = (x, r, n, c, mid) => { x.fillStyle = c; for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * 6.283); x.beginPath(); x.ellipse(0, -r * 0.62, r * 0.27, r * 0.42, 0, 0, 7); x.fill(); x.restore(); } if (mid) { x.fillStyle = mid; x.beginPath(); x.arc(0, 0, r * 0.26, 0, 7); x.fill(); } };
const MOTIF = {
  dot: (x, r) => { x.beginPath(); x.arc(0, 0, r * 0.6, 0, 7); x.fill(); },
  daisy: (x, r) => petal(x, r * 1.2, 7, x.fillStyle),
  leaf: (x, r) => { x.beginPath(); x.moveTo(0, -r); x.quadraticCurveTo(r * 0.95, 0, 0, r); x.quadraticCurveTo(-r * 0.95, 0, 0, -r); x.fill(); },
  star: (x, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.45 : r * 1.1; x.lineTo(Math.sin(i * 0.6283) * k, -Math.cos(i * 0.6283) * k); } x.fill(); },
  wave: (x, r) => { x.lineWidth = r * 0.28; x.strokeStyle = x.fillStyle; x.beginPath(); for (let i = -1; i < 2; i++) x.arc(i * r * 1.1, 0, r * 0.55, Math.PI, 0, i === 0); x.stroke(); },
  paw: (x, r) => { x.beginPath(); x.ellipse(0, r * 0.3, r * 0.5, r * 0.42, 0, 0, 7); x.fill(); for (let i = -1.5; i < 2; i++) { x.beginPath(); x.ellipse(i * r * 0.36, -r * 0.38 + Math.abs(i) * r * 0.16, r * 0.17, r * 0.25, i * 0.2, 0, 7); x.fill(); } },
  bean: (x, r) => { x.beginPath(); x.ellipse(0, 0, r * 0.55, r * 0.85, 0, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = r * 0.16; x.beginPath(); x.moveTo(0, -r * 0.8); x.bezierCurveTo(r * 0.4, -r * 0.2, -r * 0.4, r * 0.2, 0, r * 0.8); x.stroke(); }
};

// [deep, main, bright, motif]
function backdrop([deep, main, bright, motif], flip) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  let seed = deep.charCodeAt(2) * 97 + main.charCodeAt(4); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = x.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, main); g.addColorStop(1, deep);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // motif, on its own layer so shapes can be knocked out
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const y = m.getContext('2d');
  for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) {
    y.save(); y.fillStyle = bright;
    y.translate(i * 68 + (j % 2) * 34 - 4, j * 62 + 6); y.rotate((rnd() - 0.5) * 1.1);
    MOTIF[motif](y, 11 + rnd() * 5); y.restore();
  }
  x.globalAlpha = 0.2; x.drawImage(m, 0, 0); x.globalAlpha = 1;
  // a slab of dry brush strokes behind the shoulders
  x.save(); x.translate(W / 2, H * 0.45); x.rotate((flip ? 1 : -1) * (0.3 + rnd() * 0.25));
  for (let i = 0; i < 74; i++) {
    const yy = (i / 73 - 0.5) * 250, len = 215 + rnd() * 60 - Math.abs(yy) * 0.3;
    x.fillStyle = bright; x.globalAlpha = rnd() > 0.12 ? 0.92 : 0.35;
    x.fillRect(-len * (0.92 + rnd() * 0.2), yy, len * 2 + rnd() * 30, 3 + rnd() * 1.6);
  }
  x.restore(); x.globalAlpha = 1;
  // halftone fading up from the bottom corner
  x.fillStyle = deep;
  for (let j = 0; j < 40; j++) for (let i = 0; i < 26; i++) {
    const px = i * 14 + (j % 2) * 7, py = H - j * 8, r = 5.4 * (1 - (j * 8) / 250) - (px / W) * 1.6;
    if (r > 0.4) { x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  }
  // paint spatter
  for (let i = 0; i < 34; i++) { x.fillStyle = i % 3 ? bright : deep; x.beginPath(); x.arc(rnd() * W, rnd() * H * 0.8, 0.8 + rnd() ** 4 * 7, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

// ---------------------------------------------------------------- sitters

// view: framed height (world units) · y: look-at height · turn: body yaw
// x: sideways shift · lean: canvas tilt · rise: camera above (+) / below (−)
const bug = () => { const g = new THREE.Group(), b = buildBug(); b.scale.multiplyScalar(4); g.add(b); return g; };
const SITTERS = {
  girl: { make: buildHeroine, view: 0.98, y: 1.2, turn: 0.42, lean: 0.05, bg: ['#5c1430', '#a92742', '#ffb27a', 'dot'] },
  boy: { make: buildHero, view: 0.98, y: 1.41, turn: -0.4, lean: -0.05, bg: ['#1c2a5c', '#3a58a8', '#f3a5c4', 'star'] },
  kid: { view: 0.9, y: 0.92, turn: 0.32, lean: 0.07, pose: 'cheer', bg: ['#0f4a5c', '#1f8c98', '#ffd45c', 'star'] },
  parent: { view: 1.06, y: 1.24, turn: 0.4, lean: 0.03, pose: 'coffee', bg: ['#26421f', '#5d8a3c', '#ffd9a0', 'leaf'] },
  hippie: { view: 1.0, y: 1.26, turn: 0.36, lean: -0.05, pose: 'stand', bg: ['#33205c', '#7446a8', '#ffc861', 'daisy'] },
  fisherman: { view: 1.06, y: 1.3, turn: -0.42, lean: 0.03, bg: ['#12384a', '#2f7488', '#f0c890', 'wave'] },
  coffeeCart: { view: 0.98, y: 1.33, turn: 0.38, lean: -0.03, bg: ['#3a1e16', '#8a4630', '#a9cfe0', 'bean'] },
  dog: { view: 0.92, x: 0.2, y: 0.66, turn: 0.5, lean: 0.06, bg: ['#0f4a52', '#2a8a86', '#ffe19a', 'paw'] },
  squirrel: { view: 0.8, x: -0.03, y: 0.4, turn: 0.62, lean: -0.04, bg: ['#2c3f1c', '#6d8a34', '#ffdf9e', 'leaf'] },
  bird: { view: 0.52, y: 0.27, turn: 0.75, lean: 0.05, bg: ['#1f3f6a', '#4f8cc0', '#ffe7b8', 'leaf'] },
  ladybug: { make: bug, view: 0.92, x: 0.06, y: 0.1, turn: 0.55, lean: 0, rise: 0.4, bg: ['#23451f', '#5c9440', '#ffe28a', 'daisy'] }
};

// How a line of dialog reads on someone's face
export function moodOf(text = '') {
  if (/\?!|!\?|\bwait\b|\bwhat\b|gasp|desperate|help/i.test(text)) return 'wide';
  if (/thank|love|yay|yes|happy|congrat|hug|great|awesome|perfect|beautiful|wag|haha|!!/i.test(text)) return 'happy';
  return null;
}

const flatten = (m) => new THREE.MeshBasicMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side });
const toPortrait = (model) => {
  const rig = model.userData.rig, done = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.transparent || o.material.isShaderMaterial) { o.visible = false; return; }
    if (!done.has(o.material)) done.set(o.material, flatten(o.material));
    o.material = done.get(o.material); o.frustumCulled = false;
  });
  if (rig) {
    rig.faceMat = done.get(rig.faceMat);
    rig.face = Object.fromEntries(['open', 'blink', 'happy', 'wide'].map((m) => [m, paintedFace(rig.face.paint, m)]));
    rig.faceMat.map = rig.face[rig.mood];
  }
  return model;
};

// ---------------------------------------------------------------- ink & paint

const PAINT = /* glsl */`
  precision highp float;
  uniform sampler2D tColor, tNormal, tDepth, tBack;
  uniform vec2 px; uniform float near, far, tall;
  varying vec2 vUv;
  float dist(vec2 u) { float d = texture2D(tDepth, u).x; return d >= 1.0 ? 1e3 : near * far / (far - d * (far - near)); }
  vec3 norm(vec2 u) { return texture2D(tNormal, u).xyz * 2.0 - 1.0; }
  vec3 paint(vec2 u) {
    float d = dist(u), unit = tall / 520.0;           // unit: world size of a pixel
    vec3 back = texture2D(tBack, u).rgb;
    float outer = 0.0, inner = 0.0, inside = d < 900.0 ? 1.0 : 0.0;
    vec3 n = norm(u);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854; vec2 o = vec2(cos(a), sin(a)) * px;
      float e = dist(u + o * 2.4);
      if ((e < 900.0) != (inside > 0.5)) outer = 1.0;
      if (inside > 0.5) {
        float f = dist(u + o * 1.5);
        inner = max(inner, smoothstep(0.018, 0.034, f < 900.0 ? f - d : 0.0));
        inner = max(inner, 0.75 * smoothstep(0.75, 1.1, 1.0 - dot(n, norm(u + o * 1.1))) * step(abs(f - d), 0.05));
      }
    }
    if (inside < 0.5) {
      // sticker edge: a cream line outside the ink
      float halo = 0.0;
      for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; if (dist(u + vec2(cos(a), sin(a)) * px * 6.0) < 900.0) halo = 1.0; }
      return mix(mix(back, vec3(1.0, 0.93, 0.8), halo), vec3(0.03, 0.012, 0.016), outer);
    }
    vec3 c = texture2D(tColor, u).rgb;
    // key light from the upper left; hard two-step shadow
    float l = dot(n, normalize(vec3(-0.55, 0.62, 0.56)));
    float lit = smoothstep(0.1, 0.135, l), deep = 1.0 - smoothstep(-0.36, -0.32, l);
    // anime-style cast shadow: anything nearer, up and to the left, shades this
    for (int i = 1; i <= 4; i++) {
      float gap = d - dist(u + vec2(-0.55, 0.9) * px * float(i) * 3.6);
      if (gap > 0.022 && gap < 0.4) lit = 0.0;
    }
    vec3 shade = c * mix(vec3(0.5, 0.36, 0.5), vec3(0.3, 0.2, 0.36), deep);
    vec3 o = mix(shade, c * vec3(1.12, 1.06, 0.98), lit);
    o += c * 0.28 * smoothstep(0.93, 0.95, l);         // soft highlight plane
    // rim light down the far edge
    float edge = dist(u + vec2(1.0, -0.12) * px * 6.5) - d;
    o = mix(o, vec3(1.0, 0.86, 0.62), 0.85 * step(0.1, edge) * step(0.15, n.x));
    return mix(o, c * 0.1 + vec3(0.02, 0.006, 0.01), max(outer, inner * 0.92));
  }
  void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) c += paint(vUv + (vec2(float(i), float(j)) - 0.5) * 0.5 * px);
    c = clamp(c * 0.25, 0.0, 1.0);
    gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
  }`;

export function createPortraits(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, W / H, 0.5, 12);
  const opts = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
  const colour = new THREE.WebGLRenderTarget(W * 2, H * 2, { ...opts, type: THREE.HalfFloatType });
  colour.depthTexture = new THREE.DepthTexture(W * 2, H * 2, THREE.UnsignedIntType);
  const normals = new THREE.WebGLRenderTarget(W * 2, H * 2, opts);
  const normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tColor: { value: colour.texture }, tNormal: { value: normals.texture }, tDepth: { value: colour.depthTexture }, tBack: { value: null },
      px: { value: new THREE.Vector2(1 / W, 1 / H) }, near: { value: cam.near }, far: { value: cam.far }, tall: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: PAINT, depthTest: false, depthWrite: false
  }));
  quad.frustumCulled = false;
  const screen = new THREE.Scene(); screen.add(quad);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const made = {}, size = new THREE.Vector2(), old = new THREE.Vector4(), clear = new THREE.Color();
  let t = 0;

  function sitter(who) {
    const id = SITTERS[who] ? who : 'girl';
    if (!made[id]) {
      const S = SITTERS[id], model = toPortrait((S.make ?? NPC_BUILDERS[id])());
      model.visible = false; scene.add(model);
      made[id] = { id, S, model, back: backdrop(S.bg, S.turn < 0) };
      for (let i = 0; i < 40; i++) step(made[id], 0.04, null);
    }
    return made[id];
  }

  function step({ id, S, model }, dt, mood) {
    const rig = model.userData.rig;
    if (rig) { setPose(model, S.pose ?? (rig.home && id !== 'hippie' ? rig.home : 'stand'), mood); animate(model, dt, 0); }
    else if (NPC_BUILDERS[id]) updateNPC(id, model, dt, { t, speed: 0, talking: true, happy: mood === 'happy', stopped: true });
    model.position.set(0, 0, 0); model.rotation.set(0, S.turn, 0);
  }

  // Paint one frame of `who` onto a 2D canvas context
  function paint(ctx, who, dt = 0.016, mood = null) {
    const P = sitter(who), { S, model } = P;
    t += dt;
    step(P, dt, mood);
    const far = S.view / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.set(S.x ?? 0, S.y + (S.rise ?? -0.04) * far, far); cam.up.set(Math.sin(S.lean), Math.cos(S.lean), 0);
    cam.lookAt(S.x ?? 0, S.y, 0);
    const u = quad.material.uniforms;
    u.tBack.value = P.back; u.tall.value = S.view;

    const was = { target: renderer.getRenderTarget(), shadow: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, alpha: renderer.getClearAlpha() };
    renderer.getClearColor(clear); renderer.getViewport(old); renderer.getDrawingBufferSize(size);
    renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
    model.visible = true;
    renderer.setClearColor(0x8080ff, 1);
    renderer.setRenderTarget(colour); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = normalMat;
    renderer.setRenderTarget(normals); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = null;
    model.visible = false;
    // through a corner of the game canvas, copied out before the scene draws over it
    const k = Math.min(1, size.x / W, size.y / H), w = Math.floor(W * k), h = Math.floor(H * k), dpr = renderer.getPixelRatio();
    renderer.setRenderTarget(null); renderer.setViewport(0, 0, w / dpr, h / dpr);
    renderer.render(screen, flat);
    ctx.drawImage(renderer.domElement, 0, size.y - h, w, h, 0, 0, W, H);
    renderer.setViewport(old); renderer.setClearColor(clear, was.alpha); renderer.setRenderTarget(was.target);
    renderer.shadowMap.autoUpdate = was.shadow; renderer.toneMapping = was.tone;
  }
  return { paint, warm: sitter };
}
