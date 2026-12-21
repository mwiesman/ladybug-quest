// Game camera. Each area has a follow profile; the director can override it
// with framed shots (intro, proposal, ending) and conversations pull in close.

import * as THREE from 'three';
import { player } from './player.js';
import { toX, toZ } from './state.js';
import { meadowHeight } from './meadow.js';

const FOLLOW = { up: 7.5, back: 8.5, lookUp: 0.8, ahead: 0, fov: 50 };
const PROFILES = {
  meadow: { up: 3.3, back: 6.6, lookUp: 1.45, ahead: 2.4, fov: 46 }
};

const want = new THREE.Vector3(), wantLook = new THREE.Vector3(), look = new THREE.Vector3(0, 0.8, 0);
let lastArea = null, lift = 0;

// shot: { pos, look, fov?, cut?, ease? }   ground: height under the player
export function updateCamera(camera, dt, area, ground = 0, shot = null) {
  const f = PROFILES[area] ?? FOLLOW;
  const px = toX(player.x), pz = toZ(player.y);
  // Portrait phones see a much narrower slice, so stand further back
  const wide = Math.max(1, Math.min(1.5, 1.15 / camera.aspect));
  let ease = 4, fov = f.fov;
  if (shot) {
    wantLook.copy(shot.look);
    want.copy(shot.pos).sub(shot.look).multiplyScalar(wide).add(shot.look);
    if (area === 'meadow') want.y = Math.max(want.y, meadowHeight(want.x, want.z) + 0.4);
    ease = shot.ease ?? 2.2;
    fov = shot.fov ?? 40;
  } else {
    want.set(px, ground + f.up * wide, pz + f.back * wide);
    wantLook.set(px, ground + f.lookUp, pz - f.ahead);
  }
  const jump = shot?.cut || (!shot && area !== lastArea && f !== FOLLOW);
  if (shot) shot.cut = false;
  lastArea = area;
  const k = jump ? 1 : 1 - Math.exp(-dt * ease);
  camera.position.lerp(want, k);
  // the old areas aim straight at the player; framed views glide
  look.lerp(wantLook, f === FOLLOW && !shot ? 1 : k);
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
