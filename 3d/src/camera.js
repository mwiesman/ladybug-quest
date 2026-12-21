// Game camera. Each area has a follow profile; the director can override it
// with framed shots (intro, proposal, ending) and conversations pull in close.

import * as THREE from 'three';
import { player } from './player.js';
import { toX, toZ } from './state.js';

// Low and close, looking ahead of her into the scene
const FOLLOW = { up: 3.3, back: 6.6, lookUp: 1.45, ahead: 2.4, fov: 46 };
const PROFILES = {
  boathouse: { up: 3.7, back: 7.4, lookUp: 1.5, ahead: 2.6, fov: 46 },
  woods: { up: 3.6, back: 5.8, lookUp: 1.2, ahead: 2.0, fov: 46 }
};

const want = new THREE.Vector3(), wantLook = new THREE.Vector3(), look = new THREE.Vector3(0, 0.8, 0);
let lastArea = null, lift = 0;

// shot: { pos, look, fov?, cut?, ease?, lift? }   land: the current area's terrain
export function updateCamera(camera, dt, area, land, shot = null) {
  const f = PROFILES[area] ?? FOLLOW;
  const px = toX(player.x), pz = toZ(player.y), ground = land.walk(px, pz);
  // Portrait phones see a much narrower slice, so stand further back
  const wide = Math.max(1, Math.min(1.5, 1.15 / camera.aspect));
  let ease = 4, fov = f.fov;
  if (shot) {
    wantLook.copy(shot.look);
    want.copy(shot.pos).sub(shot.look).multiplyScalar(wide).add(shot.look);
    want.y = Math.max(want.y, land.h(want.x, want.z) + 0.4);
    ease = shot.ease ?? 2.2;
    fov = shot.fov ?? 40;
  } else {
    want.set(px, ground + f.up * wide, pz + f.back * wide);
    wantLook.set(px, ground + f.lookUp, pz - f.ahead);
  }
  const jump = shot?.cut || (!shot && area !== lastArea);
  if (shot) shot.cut = false;
  lastArea = area;
  const k = jump ? 1 : 1 - Math.exp(-dt * ease);
  camera.position.lerp(want, k);
  look.lerp(wantLook, k);
  camera.lookAt(look);
  // Letterbox bars and the dialog card cover the bottom of the frame, so
  // slide the picture up to keep the subject in the visible part
  const w = window.innerWidth, h = window.innerHeight;
  lift += ((shot?.lift ?? 0) - lift) * k;
  if (lift > 0.001) camera.setViewOffset(w, h, 0, h * lift, w, h);
  else if (camera.view?.enabled) camera.clearViewOffset();
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
  }
}
