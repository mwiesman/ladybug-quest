// Stages the story beats in the meadow instead of on a black card: poses the
// couple, flies the ladybug and frames each line of the shared cutscene text.
// Purely visual — the game state machine in main.js still drives the beats.

import * as THREE from 'three';
import { state, toX, toZ } from './state.js';
import { player } from './player.js';
import { setPose, handPosition, buildBug } from './couple.js';
import { meadowHeight, BLANKET } from './meadow.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const at = (x, y, z) => V(x, meadowHeight(x, z) + y, z);

export function createDirector({ girl, boy, group, host }) {
  const bug = buildBug();
  bug.visible = false;
  bug.scale.setScalar(1.35);
  group.add(bug);

  let scene = null;    // 'intro' | 'ending' | null
  let shot = null, t = 0, beat = 0;
  let fly = null;      // { from, to(), dur, arc, t }
  let glimpsing = 0;
  let bugHome = null;  // () => position the bug sits at
  const tmp = V(0, 0, 0), prev = V(0, 0, 0);

  const cast = {};     // actor -> { x, z, y, turn } while directed
  const put = (who, x, z, turn, y = 0) => { cast[who] = { x, z, turn, y }; };
  const frame = (pos, look, opts = {}) => { shot = { pos, look, cut: true, lift: scene ? 0.075 : 0.13, ...opts, drift: opts.drift ?? null, base: pos.clone() }; };
  const flyTo = (to, dur, arc = 0.5) => { fly = { from: bug.position.clone(), to, dur, arc, t: 0 }; bugHome = to; };

  // ------------------------------------------------------------ intro
  const B = BLANKET;
  const GX = B.x + 0.36, BX = B.x - 0.36, LZ = B.z + 0.68; // feet, heads toward the oak
  const top = (y) => at(B.x, y, B.z);
  const boyHand = () => { handPosition(boy, 'L', tmp); return tmp.clone().add(V(0, 0.05, 0)); };

  const INTRO = [
    () => frame(at(-6.4, 1.1, 5.2), at(-1.2, 2.9, -3.6), { fov: 50, drift: V(0.35, 0.06, -0.1) }),
    () => frame(top(3.7).add(V(0.0, 0, 1.0)), top(0.1).add(V(0, 0, -0.1)), { fov: 42, drift: V(0, 0.1, 0) }),
    () => frame(top(1.75).add(V(0.0, 0, -0.15)), top(0.15).add(V(0, 0, -0.6)), { fov: 40, drift: V(0.05, -0.05, 0) }),
    () => {
      setPose(boy, 'lieReachL', 'wide');
      bug.visible = true;
      bug.position.copy(top(1.9).add(V(-1.6, 0, -0.8)));
      flyTo(boyHand, 2.2, 0.3);
      frame(at(B.x + 2.1, 1.05, B.z - 0.15), at(B.x - 0.05, 0.52, B.z - 0.5), { fov: 38, drift: V(-0.06, 0, 0) });
    },
    () => { setPose(girl, 'lieReachR', 'wide'); fly = null; frame(at(B.x + 1.5, 1.1, B.z + 0.1), at(B.x, 0.6, B.z - 0.45), { fov: 34, drift: V(0, 0, -0.06) }); },
    () => { flyTo(() => top(2.6).add(V(0.7, 0, -1.4)), 2.4, 0.25); frame(at(B.x + 2.2, 0.75, B.z + 0.3), at(B.x + 0.1, 1.0, B.z - 0.5), { fov: 46 }); },
    () => { bug.visible = false; frame(at(B.x + 1.2, 0.5, B.z + 2.8), at(B.x + 5, 5.4, B.z - 14), { fov: 56, drift: V(0, 0.05, 0) }); bugHome = null; fly = null; },
    () => {
      put('girl', toX(player.x), toZ(player.y), 0.55);
      put('boy', B.x - 0.1, B.z + 0.05, 0.75);
      setPose(girl, 'stand'); setPose(boy, 'sit');
      frame(at(1.5, 0.75, 6.2), at(-0.5, 1.15, 1.6), { fov: 40, drift: V(-0.1, 0.05, 0) });
    }
  ];

  // ------------------------------------------------------------ ending
  const L = { x: toX(state.ladybug.x), z: toZ(state.ladybug.y) };
  const leafTop = () => at(L.x, 0.2, L.z);
  const girlHand = () => { handPosition(girl, 'L', tmp); return tmp.clone().add(V(0, 0.045, 0)); };
  const EX = L.x + 1.15, EZ = L.z + 0.25;

  const net = (on) => { girl.userData.rig.net.visible = on; };
  const ENDING = [
    () => frame(at(4.8, 1.5, 4.6), at(-1.0, 2.1, -3.2), { fov: 48, drift: V(-0.3, 0.02, -0.15) }),
    () => frame(at(L.x + 0.5, 0.55, L.z + 1.1), at(L.x, 0.22, L.z), { fov: 26, drift: V(-0.05, 0, -0.04) }),
    () => { setPose(girl, 'netReady'); frame(at(L.x + 0.1, 0.85, L.z + 3.3), at(L.x + 0.55, 0.65, L.z), { fov: 38, drift: V(0, 0, -0.1) }); },
    () => { setPose(girl, 'netReady', 'wide'); flyTo(() => at(L.x + 0.1, 2.5, L.z - 0.3), 1.8, 0.2); frame(at(L.x + 0.6, 0.75, L.z + 3.4), at(L.x + 0.5, 1.25, L.z), { fov: 40 }); },
    () => { setPose(girl, 'netLow', 'happy'); frame(at(L.x - 0.4, 1.15, L.z + 2.5), at(EX - 0.1, 1.0, EZ), { fov: 34, drift: V(0.05, 0, 0) }); },
    () => { net(false); setPose(girl, 'stand'); frame(at(3.4, 2.4, 5.2), at(-0.9, 1.7, -3), { fov: 46, drift: V(-0.1, 0.12, 0.05) }); },
    () => { setPose(girl, 'present', 'wide'); flyTo(girlHand, 1.7, 0.3); frame(at(L.x + 0.1, 1.4, L.z + 2.5), at(EX - 0.35, 1.0, EZ), { fov: 34, drift: V(0.04, 0, -0.05) }); },
    () => { fly = null; setPose(girl, 'present', 'happy'); frame(at(L.x + 0.05, 1.4, L.z + 1.95), at(EX - 0.22, 1.08, EZ), { fov: 32, drift: V(0.02, 0, 0) }); },
    () => frame(at(L.x + 1.0, 1.6, L.z + 3.4), at(EX - 0.1, 1.05, EZ), { fov: 42, drift: V(0.05, 0.12, 0.25) }),
    () => frame(at(L.x + 1.5, 2.4, L.z + 6), at(0, 2.4, -4), { fov: 48, drift: V(0.05, 0.25, 0.35) })
  ];

  return {
    get directing() { return scene !== null; },

    begin(name) {
      scene = name; beat = -1; t = 0; fly = null;
      if (name === 'intro') {
        put('boy', BX, LZ, 0, 0.14); put('girl', GX, LZ, 0, 0.14);
        setPose(boy, 'lie'); setPose(girl, 'lie');
      } else {
        put('girl', EX, EZ, -Math.PI / 2 + 0.55);
        put('boy', toX(state.boy.x), toZ(state.boy.y), 0.4);
        setPose(boy, 'sit');
        net(true); setPose(girl, 'netLow');
        bug.visible = true; bugHome = leafTop; bug.position.copy(leafTop());
      }
    },
    beat(i) { beat = i; t = 0; (scene === 'intro' ? INTRO : ENDING)[i]?.(); },
    end() {
      scene = null; shot = null; fly = null; bug.visible = false; bugHome = null;
      delete cast.girl; delete cast.boy;
      net(false); setPose(girl, 'stand');
    },

    // ------------------------------------------------------ proposal
    // step: matches state.proposalDialogStep, plus 'yes' for the hug
    proposal(step) {
      const g = girl.position, b = boy.position, mid = g.clone().add(b).multiplyScalar(0.5);
      const gy = meadowHeight(mid.x, mid.z);
      if (step === 'wait') {
        // over her shoulder, back toward the oak
        setPose(girl, 'stand'); setPose(boy, 'stand', 'wide');
        const dir = b.clone().sub(g).setY(0).normalize();
        const side = V(-dir.z, 0, dir.x);
        frame(g.clone().addScaledVector(dir, -1.5).addScaledVector(side, -0.75).add(V(0, 1.65, 0)),
          g.clone().addScaledVector(dir, 3).add(V(0, 0.75, 0)), { fov: 42 });
      } else if (step === 'love') {
        setPose(boy, 'heart'); setPose(girl, 'stand', 'open');
        frame(V(mid.x - 0.1, gy + 1.5, mid.z + 4.3), V(mid.x - 0.55, gy + 0.72, mid.z), { fov: 38, drift: V(-0.05, 0, -0.05) });
      } else if (step === 'ask') {
        setPose(boy, 'kneel'); setPose(girl, 'gasp', 'wide');
        boy.userData.rig.box.visible = true;
        frame(V(mid.x - 0.95, gy + 0.95, mid.z + 3.9), V(mid.x - 0.5, gy + 0.68, mid.z), { fov: 38, drift: V(0.04, 0.01, 0) });
      } else if (step === 'yes') {
        setPose(boy, 'hug', 'happy'); setPose(girl, 'hug', 'happy');
        boy.userData.rig.box.visible = false;
        frame(V(mid.x + 0.3, gy + 1.5, mid.z + 3.7), V(mid.x - 0.25, gy + 0.78, mid.z), { fov: 38, drift: V(-0.12, 0.05, 0.12) });
      } else {
        shot = null;
        setPose(boy, 'stand'); setPose(girl, 'stand');
      }
    },
    follow(shotNow) { shot = shotNow; },

    // Close two-shot while chatting. land: current terrain; side: fixed camera
    // direction [x, z] for people with a building at their back
    talk(x, z, land, { eye = 0.62, dist = 4.3, side = null } = {}) {
      const g = girl.position, mx = (g.x + x) / 2, mz = (g.z + z) / 2;
      // stand side-on to the pair, so neither hides the other
      let nx = -(z - g.z), nz = x - g.x;
      const n = Math.hypot(nx, nz) || 1;
      nx /= n; nz /= n;
      if (nz < -0.05 || (Math.abs(nz) <= 0.05 && nx < 0)) { nx = -nx; nz = -nz; }
      // prefer a view from the south, where the scenery faces the camera
      if (side) [nx, nz] = side; else { nz += 0.55; const k = Math.hypot(nx, nz); nx /= k; nz /= k; }
      if (!shot?.talk) shot = { fov: 40, ease: 3.2, lift: 0.13, talk: true };
      const y = land.walk(mx, mz);
      shot.pos = V(mx + nx * dist, y + eye + 1.0, mz + nz * dist);
      shot.look = V(mx - nz * 0.7, y + eye - 0.1, mz + nx * 0.7); // right of the portrait card
    },
    endTalk() { if (shot?.talk) shot = null; },

    // First steps into the woods: the ladybug lifts off a fern and is gone
    glimpse(land) {
      const g = girl.position, sx = g.x + 1.6, sz = g.z - 4.2, y = land.h(sx, sz) + 0.75;
      host().add(bug);
      bug.visible = true; bug.scale.setScalar(2.2);
      bug.position.set(sx, y, sz);
      frame(V(g.x + 0.5, y + 0.75, g.z - 1.0), V(sx, y + 0.1, sz), { fov: 38, lift: 0, ease: 3 });
      glimpsing = 3.6;
      setTimeout(() => { if (glimpsing > 0) flyTo(() => V(sx + 3.5, y + 3.2, sz - 6), 2.4, 0.6); }, 1100);
      bugHome = null;
    },
    get glimpsing() { return glimpsing > 0; },

    actor(who) { return cast[who] ?? null; },
    get shot() { return shot; },

    update(dt) {
      t += dt;
      if (glimpsing > 0 && (glimpsing -= dt) <= 0) {
        shot = null; fly = null; bug.visible = false; bug.scale.setScalar(1.35); group.add(bug);
      }
      if (shot?.drift) shot.pos.copy(shot.base).addScaledVector(shot.drift, Math.min(t, 9));
      if (!bug.visible) return;
      prev.copy(bug.position);
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur);
        const k = fly.t * fly.t * (3 - 2 * fly.t), to = fly.to();
        bug.position.lerpVectors(fly.from, to, k);
        const wob = Math.sin(k * Math.PI);
        bug.position.y += wob * fly.arc + Math.sin(t * 9) * 0.03 * wob;
        bug.position.x += Math.sin(t * 5) * 0.14 * wob;
        bug.position.z += Math.cos(t * 4) * 0.08 * wob;
        tmp.copy(bug.position).sub(prev);
        if (tmp.lengthSq() > 1e-7) bug.rotation.y = Math.atan2(tmp.x, tmp.z);
        if (fly.t === 1) fly = null;
      } else if (bugHome) bug.position.copy(bugHome());
      bug.userData.fly(!!fly || (scene === 'ending' && (beat === 4 || beat === 5)) || (glimpsing > 0 && glimpsing < 1.3), t);
      if (!fly && scene === 'ending' && beat < 3) bug.rotation.y = 0.9 + Math.sin(t * 0.8) * 0.15;
    }
  };
}
