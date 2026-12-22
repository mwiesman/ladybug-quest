// The Ladybug Quest 3D — bootstrap and main loop.
// A 3D reimagining of the 8-bit game that shares its data layer:
// dialog, trades, items, area graph, and cutscene text are all imported
// from the original src/data files.

import * as THREE from 'three';
import { state, MODE, toX, toZ, WORLD_SCALE } from './state.js';
import { getArea, builtAreas } from './areas3d.js';
import { NPC_BUILDERS, updateNPC } from './cast.js';
import { buildHeroine, buildHero, animate, setPose } from './couple.js';
import { SMALL, buildSky, wind, playerPos, GOLDEN, WOODLAND } from './kit.js';
import { createDirector } from './director.js';
import { updateCamera } from './camera.js';
import { player, initInput, updatePlayer, checkAreaTransition, updateTransition } from './player.js';
import { checkInteraction, checkNearInteractable, getNPCPosition } from './quest.js';
import { advanceDialog, acceptTrade, declineTrade, isDialogOpen, showDialog, closeDialog, showProposalPrompt, hideProposalPrompt, drawPortrait } from './dialog.js';
import { createPortraits } from './portrait.js';
import { initTouch, isTouchDevice, clearTouchTarget } from './touch.js';
import { initHUD, setInteractPrompt, toggleInventory, showAreaLabel, showCutsceneOverlay, setCutsceneText, updateInventoryDisplay, showItemNotification } from './hud.js';
import { initAudio, playMusic, resumeAudioOnInteraction, toggleMute } from '../../src/systems/audio.js';
import { saveGame, loadSaveData, applySaveData, hasSave, deleteSave } from './save.js';
import { INTRO_CUTSCENE, ENDING_CUTSCENE } from '../../src/data/cutscenes.js';
import { inventory } from './state.js';

// --- Renderer / scene --------------------------------------------------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, SMALL ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').prepend(renderer.domElement);

const portraits = createPortraits(renderer);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa4cbe4);
scene.fog = new THREE.Fog(0xbcd4de, 26, 62);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 8, 12);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Lighting: warm sun + soft sky fill
const sun = new THREE.DirectionalLight(0xffe9c8, 1.9);
sun.position.set(10, 16, 6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(SMALL ? 1024 : 2048); // phones get a lighter pass
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 60 });
scene.add(sun);
scene.add(sun.target);
const skyLight = new THREE.HemisphereLight(0xc4d8dc, 0x55704a, 1.0);
scene.add(skyLight);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;

// --- World -------------------------------------------------------------

const sky = buildSky();
scene.add(sky.group);

const girl = buildHeroine();
scene.add(girl);
const boy = buildHero();
setPose(boy, 'sit');

const npcMeshes = {};

// Fetch an area, building it on first visit and moving its residents in
const area = (id = state.currentArea) => getArea(id, (a) => {
  scene.add(a.group);
  if (id === 'meadow') a.group.add(boy);
  for (const [npcId, npc] of Object.entries(state.npcs)) {
    if (npc.area !== id || !NPC_BUILDERS[npcId]) continue;
    const m = npcMeshes[npcId] = NPC_BUILDERS[npcId]();
    const p = npcSpot(npcId, a.land);
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = REST[npcId] ?? 0;
    a.group.add(m);
  }
});

// Which way everyone faces when left alone (radians, 0 = toward the camera)
const REST = { hippie: 0.45, coffeeCart: 0, dog: 0.8, kid: 0.5, parent: -0.75, fisherman: 0.25, squirrel: 0.5, bird: 0.4 };

// Where a character stands in the scene. The barista leans on his counter,
// a little behind the spot you talk to him from.
function npcSpot(id, land) {
  const p = getNPCPosition(state.npcs[id]), x = toX(p.x), z = toZ(p.y);
  if (id === 'coffeeCart') return { x, z: z - 0.1, y: land.walk(x, z) + 0.12 };
  return { x, z, y: land.walk(x, z) };
}

const director = createDirector({ girl, boy, group: area('meadow').group, host: () => area().group });

const groundAt = (x, z) => area().land.walk(x, z);
const sunDir = new THREE.Vector3();

function setActiveArea(areaId) {
  const here = area(areaId);
  for (const [, a] of builtAreas()) a.group.visible = a === here;
  const L = areaId === 'woods' ? WOODLAND : GOLDEN;
  scene.background.set(L.background);
  scene.fog.color.set(L.fog[0]); scene.fog.near = L.fog[1]; scene.fog.far = L.fog[2];
  sun.color.set(L.sun.color); sun.intensity = L.sun.intensity;
  skyLight.color.set(L.sky.sky); skyLight.groundColor.set(L.sky.ground); skyLight.intensity = L.sky.intensity;
  sunDir.set(...L.sun.dir);
}
setActiveArea(state.currentArea);

// --- Proposal sequence (boy stops girl before she first leaves the meadow;
// port of the sequence in the 8-bit main.js) ------------------------------

let run = null, settle = 0, kneeling = false;

function updateProposal(dt) {
  if (state.proposalPhase < 0 || state.proposalDone) return false;

  if (isDialogOpen()) {
    // Frozen while a dialog line is showing — except stepping in for the hug
    if (state.proposalDialogStep === 5) state.boy.x += (player.x - 8.5 - state.boy.x) * Math.min(1, dt * 2.5);
  } else if (state.proposalDialogStep === 0) {
    showDialog({ dialog: ['Wait!'], isStatic: true, speaker: 'boy' });
    state.proposalDialogStep = 1;
    player.moving = false;
    run = { x: state.boy.x, y: state.boy.y, t: 0 };
    director.proposal('wait');
  } else if (state.proposalDialogStep === 1) {
    // He gets up and runs to her, stopping an arm's length short
    const endX = player.x - 21, endY = player.y;
    const dist = Math.hypot(endX - run.x, endY - run.y) * WORLD_SCALE;
    const dur = 0.35 + dist / 6.2;
    run.t = Math.min(1, run.t + dt / dur);
    const p = run.t * (2 - run.t * 0.9) / 1.1; // eases off as he arrives
    state.boy.x = run.x + (endX - run.x) * p;
    state.boy.y = run.y + (endY - run.y) * p;
    state.proposalPhase += dt * 60;
    if (run.t >= 1) {
      state.proposalDialogStep = 2;
      settle = 0.45;
      director.proposal('love');
    }
  } else if ((settle -= dt) > 0) {
    // hold the beat before he speaks / kneels
  } else if (state.proposalDialogStep === 2) {
    showDialog({
      dialog: ['Adielle. I love you more than anything\ncomprehendable in the universe\nProbably even more than Snoopy'],
      isStatic: true, speaker: 'boy'
    });
    state.proposalDialogStep = 3;
    settle = 0;
  } else if (state.proposalDialogStep === 3) {
    if (!kneeling) {
      kneeling = true;
      settle = 0.9;
      director.proposal('ask');
      return true;
    }
    kneeling = false;
    showProposalPrompt(false);
    state.proposalDialogStep = 4;
  }
  return true; // block normal gameplay while active
}

function acceptProposal() {
  hideProposalPrompt();
  state.proposalDialogStep = 5;
  director.proposal('yes');
  spawnHearts();
  showDialog({
    dialog: ['*gives ring* *hugs* *cries* *the usual*'],
    isStatic: true, speaker: 'boy'
  });
}

function declineProposal() {
  showProposalPrompt(true); // she can only say yes
}

function finishProposal() {
  state.proposalDone = true;
  state.proposalPhase = -1;
  state.proposalDialogStep = 0;
  director.proposal('done');
  spawnHearts();
  saveGame();
}

// Floating hearts above the newly engaged couple
const hearts = [];

function makeHeartTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = '52px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('❤️', 32, 36);
  return new THREE.CanvasTexture(c);
}

let heartTex = null, nextHeart = 0;

function addHeart(spread = 1) {
  heartTex ??= makeHeartTexture();
  const cx = (toX(player.x) + toX(state.boy.x)) / 2;
  const cz = (toZ(player.y) + toZ(state.boy.y)) / 2;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0 }));
  sprite.scale.setScalar(0.16 + Math.random() * 0.14);
  sprite.position.set(cx + (Math.random() - 0.5) * 1.6 * spread, groundAt(cx, cz) + 1.2 + Math.random() * 0.4, cz + (Math.random() - 0.5) * 1.2 * spread);
  scene.add(sprite);
  hearts.push({ sprite, area: state.currentArea, age: 0, vy: 0.5 + Math.random() * 0.4, life: 2.5 + Math.random() });
}

function spawnHearts() {
  for (let i = 0; i < 9; i++) addHeart();
}

function updateHearts(dt) {
  // Once engaged, standing close to him sets a few drifting up
  const together = state.proposalDone && state.currentArea === 'meadow' &&
    (state.mode === MODE.PLAYING || state.mode === MODE.DIALOG) &&
    Math.hypot(player.x - state.boy.x, player.y - state.boy.y) < 55;
  nextHeart = together ? nextHeart - dt : 0.2;
  if (nextHeart <= 0) {
    addHeart(0.7);
    nextHeart = 0.45 + Math.random() * 0.4;
  }

  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.life -= dt;
    h.age += dt;
    h.sprite.position.y += h.vy * dt;
    h.sprite.material.opacity = Math.max(0, Math.min(1, h.life, h.age * 5));
    if (h.life <= 0 || h.area !== state.currentArea) {
      scene.remove(h.sprite);
      h.sprite.material.dispose();
      hearts.splice(i, 1);
    }
  }
}

// --- Per-frame world updates -------------------------------------------

function turn(obj, to, k) {
  let d = (to - obj.rotation.y) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  obj.rotation.y += d * Math.min(1, k);
}

const seen = {}; // last position per NPC, for walk speed

function updateWorldVisuals(dt) {
  const t = state.elapsed, here = area();

  // The couple. The director places them during cutscenes; otherwise they
  // follow their logical positions.
  const posing = state.proposalPhase >= 0 && !state.proposalDone;
  const gCue = director.actor('girl'), bCue = director.actor('boy');
  const gx = gCue?.x ?? toX(player.x), gz = gCue?.z ?? toZ(player.y);
  const bx = bCue?.x ?? toX(state.boy.x), bz = bCue?.z ?? toZ(state.boy.y);
  const boySpeed = bCue ? 0 : Math.hypot(bx - boy.position.x, bz - boy.position.z) / Math.max(dt, 1e-3);
  girl.position.set(gx, groundAt(gx, gz) + (gCue?.y ?? 0), gz);
  boy.position.set(bx, groundAt(bx, bz) + (bCue?.y ?? 0), bz);

  let girlTurn = player.facing, boyTurn = 0.35;
  if (posing) girlTurn = Math.atan2(bx - gx, bz - gz);
  const near = Math.hypot(gx - bx, gz - bz) < 5;
  if (posing || (state.proposalDone && near)) boyTurn = Math.atan2(gx - bx, gz - bz);
  if (state.currentDialog?.speaker === 'boy' && !gCue) {
    girlTurn = Math.atan2(bx - gx, bz - gz);
    boyTurn = Math.atan2(gx - bx, gz - bz);
  }
  const facing = npcMeshes[state.currentDialog?.id];
  if (facing && !gCue) girlTurn = Math.atan2(facing.position.x - gx, facing.position.z - gz);
  turn(girl, gCue ? gCue.turn : girlTurn, gCue ? 1 : dt * 14);
  turn(boy, bCue ? bCue.turn : boyTurn, bCue ? 1 : dt * 10);

  animate(girl, dt, player.moving && !posing && !gCue && !isDialogOpen() && !director.glimpsing ? player.speed * WORLD_SCALE * 0.62 : 0);
  if (state.currentArea === 'meadow') animate(boy, dt, posing && boySpeed < 30 ? boySpeed : 0);
  girl.userData.rig.ring.visible = state.proposalDone || state.proposalDialogStep === 5;

  // Sun and its shadow window travel with the action
  sun.target.position.set(gx, 0, gz - 4);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 2);
  wind.value = t;
  playerPos.value.set(gx, girl.position.y + 0.8, gz);
  for (const c of sky.clouds) {
    c.position.x += c.userData.v * dt;
    if (c.position.x > 115) c.position.x = -115;
  }
  here.refs.update(t, dt);

  if (state.currentArea === 'meadow') {
    // The ladybug waits by the oak once she carries the net
    const ladybug = here.refs.ladybug;
    ladybug.visible = director.directing ? state.mode === MODE.ENDING : inventory.hasItem('Net') && !state.ladybug.found;
    ladybug.userData.bug.visible = !director.directing;
    ladybug.userData.bug.userData.fly(false, t);
  }

  for (const [id, npc] of Object.entries(state.npcs)) {
    const m = npcMeshes[id];
    if (npc.area !== state.currentArea || !m) continue;
    const spot = npcSpot(id, here.land), talking = state.currentDialog === npc;
    const stopped = state.birdStopped;
    if (id === 'bird') {
      const y = stopped ? spot.y : spot.y + 1.9 + Math.sin(t * 2.5) * 0.2;
      m.position.set(spot.x, m.position.y + (y - m.position.y) * Math.min(1, dt * 5), spot.z);
      if (!stopped) turn(m, Math.cos(t * 1.2) > 0 ? Math.PI / 2 : -Math.PI / 2, dt * 8);
    } else {
      // runners (squirrel to the acorns, kid to you) cover ground at a set pace
      const dx = spot.x - m.position.x, dz = spot.z - m.position.z, d = Math.hypot(dx, dz), step = Math.min(d, (id === 'kid' ? 5.5 : 4.5) * dt);
      if (d > 0.01) { m.position.x += dx / d * step; m.position.z += dz / d * step; }
      m.position.y = id === 'coffeeCart' ? spot.y : here.land.walk(m.position.x, m.position.z);
      seen[id] = d > 0.05 ? (id === 'kid' ? 5.5 : 4.5) : 0;
      if (seen[id]) turn(m, Math.atan2(dx, dz), dt * 12);
    }
    // look up when she comes close, otherwise carry on with their day
    const px = gx - m.position.x, pz = gz - m.position.z, near = Math.hypot(px, pz) < 3.4;
    if (!seen[id] && (id !== 'bird' || stopped)) {
      let to = near || talking ? Math.atan2(px, pz) : REST[id] ?? 0;
      if (id === 'coffeeCart') to = Math.max(-0.5, Math.min(0.5, to));
      if ((id === 'hippie' || id === 'fisherman') && !talking) to = REST[id]; // busy sketching, busy fishing
      turn(m, to, dt * 7);
    }
    updateNPC(id, m, dt, { t, speed: seen[id] ?? 0, talking, happy: npc.completed, stopped });
    if (id === 'fisherman') updateLine(m, here.land, talking);
  }
}

// Fishing line: hangs from the rod tip to a bobber on the lake
let line = null;
function updateLine(m, land, talking) {
  if (!line) {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff8e4, transparent: true, opacity: 0.75 }));
    line.frustumCulled = false;
    line.userData.bob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 7), new THREE.MeshLambertMaterial({ color: 0xe0452e }));
    area('boathouse').group.add(line, line.userData.bob);
  }
  const tip = m.userData.rig.rodTip.getWorldPosition(new THREE.Vector3()), bob = line.userData.bob, p = line.geometry.attributes.position;
  bob.position.set(toX(446) + 0.6, -0.17 + Math.sin(state.elapsed * 2.1) * 0.02, toZ(318));
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    p.setXYZ(i, tip.x + (bob.position.x - tip.x) * k, tip.y + (bob.position.y - tip.y) * k - Math.sin(k * Math.PI) * (talking ? 0.5 : 0.25), tip.z + (bob.position.z - tip.z) * k);
  }
  p.needsUpdate = true;
}

// --- Cutscenes (intro / ending / credits) --------------------------------

let cutscene = { script: INTRO_CUTSCENE, index: -1 };

function startCutscene(script, onDone) {
  cutscene = { script, index: -1, onDone };
  setActiveArea(state.currentArea);
  director.begin(script === INTRO_CUTSCENE ? 'intro' : 'ending');
  showCutsceneOverlay(true, true);
  advanceCutscene();
}

function advanceCutscene() {
  cutscene.index++;
  if (cutscene.index >= cutscene.script.length) {
    showCutsceneOverlay(false);
    setCutsceneText('', false);
    if (cutscene.script === INTRO_CUTSCENE) {
      director.end();
      setPose(boy, 'sit');
    }
    cutscene.onDone?.();
    return;
  }
  setCutsceneText('', false);
  const beat = cutscene.script[cutscene.index];
  director.beat(cutscene.index);
  setTimeout(() => setCutsceneText(beat.text, true), 60);
}

// Finishing the game unlocks the first 3D version (/3d/v1/). The link then
// stays on the opening and "welcome back" screens too.
const FINISHED_KEY = 'ladybug-quest-3d-finished';
const firstVersionEl = document.getElementById('firstVersion');
firstVersionEl.addEventListener('click', (e) => e.stopPropagation());

function hasFinished() {
  try { return localStorage.getItem(FINISHED_KEY) === '1'; } catch (e) { return false; }
}
function showFirstVersionLink(visible, lead = 'Bonus') {
  document.getElementById('firstVersionLead').textContent = lead;
  firstVersionEl.classList.toggle('visible', visible);
}

function showCredits() {
  try { localStorage.setItem(FINISHED_KEY, '1'); } catch (e) { /* private window: unlocked for this visit only */ }
  showFirstVersionLink(true, 'Unlocked');
  state.mode = MODE.CREDITS;
  state.ladybug.found = true;
  deleteSave(); // the story is over: "play again" starts from the beginning
  showCutsceneOverlay(true, true, true);
  setCutsceneText(
    'The Ladybug Quest 3D\n\nA story of infinite beginnings,\nnow with one more dimension.\n\n— Press SPACE to play again —',
    true
  );
}

function restart() {
  window.location.reload();
}

// --- Input wiring ---------------------------------------------------------

initInput();
initHUD();

function handleAction() {
  resumeAudioOnInteraction();
  if (showingSavePrompt) return; // must pick Continue / New Game

  // Proposal: the Yes/No prompt only answers via its buttons; the ring
  // dialog closes into finishProposal
  if (state.proposalDialogStep === 4) return;
  if (state.proposalDialogStep === 5 && isDialogOpen()) {
    closeDialog();
    finishProposal();
    return;
  }

  switch (state.mode) {
    case MODE.INTRO:
    case MODE.ENDING:
      advanceCutscene();
      break;
    case MODE.CREDITS:
      restart();
      break;
    case MODE.DIALOG:
      advanceDialog();
      break;
    case MODE.PLAYING:
      if (isDialogOpen()) {
        advanceDialog(); // static dialogs keep mode = PLAYING
        break;
      }
      if (state.proposalPhase >= 0 && !state.proposalDone) break;
      triggerInteraction();
      break;
  }
}

function triggerInteraction() {
  if (checkInteraction() === 'ending') {
    state.mode = MODE.ENDING;
    startCutscene(ENDING_CUTSCENE, showCredits);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.target === firstVersionEl && e.code === 'Enter') return; // follow the link
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    handleAction();
  } else if (e.code === 'KeyI' && state.mode === MODE.PLAYING) {
    toggleInventory();
  } else if (e.code === 'KeyM') {
    showItemNotification(toggleMute() ? 'Muted' : 'Sound On', 'action');
  } else if (e.code === 'KeyP' && state.mode === MODE.PLAYING) {
    saveGame();
    showItemNotification('Game Saved', 'action');
  }
});

document.getElementById('cutscene').addEventListener('click', () => {
  if (showingSavePrompt) return; // buttons handle this screen
  if (state.mode === MODE.INTRO || state.mode === MODE.ENDING) advanceCutscene();
  else if (state.mode === MODE.CREDITS) restart();
});
document.getElementById('tradeYes').addEventListener('click', () => {
  if (state.proposalDialogStep === 4) acceptProposal();
  else acceptTrade();
});
document.getElementById('tradeNo').addEventListener('click', () => {
  if (state.proposalDialogStep === 4) declineProposal();
  else declineTrade();
});

// Touch: tap-to-move / tap-to-interact
initTouch(camera, renderer.domElement, handleAction);
if (isTouchDevice()) {
  document.getElementById('controlsHint').textContent = 'Tap ground — walk · Tap characters — talk';
  document.getElementById('interactPrompt').innerHTML = 'Tap to interact';
  document.getElementById('dialogPromptHint').textContent = '▼ Tap to continue';
  document.getElementById('cutsceneHint').textContent = 'Tap to continue';
}

// --- Boot: audio + Continue/New Game prompt --------------------------------

initAudio('../'); // shared public/audio/ folder is one level up from /3d/

const savePromptEl = document.getElementById('savePrompt');
const cutsceneHintEl = document.getElementById('cutsceneHint');
let showingSavePrompt = false;

function startNewGame() {
  playMusic('cutscene');
  showFirstVersionLink(hasFinished());
  startCutscene(INTRO_CUTSCENE, () => {
    showFirstVersionLink(false);
    state.mode = MODE.PLAYING;
    showAreaLabel(state.currentArea);
    playMusic(state.currentArea);
  });
}

document.getElementById('saveContinueBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!showingSavePrompt) return;
  resumeAudioOnInteraction();
  applySaveData(loadSaveData());
  setPose(boy, state.boy.x === 290 && state.boy.y === 270 ? 'sit' : 'stand');
  updateInventoryDisplay();
  setActiveArea(state.currentArea);
  showingSavePrompt = false;
  savePromptEl.classList.remove('active');
  cutsceneHintEl.style.display = '';
  showCutsceneOverlay(false);
  showFirstVersionLink(false);
  state.mode = MODE.PLAYING;
  showAreaLabel(state.currentArea);
  playMusic(state.currentArea);
});

document.getElementById('saveNewBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!showingSavePrompt) return;
  resumeAudioOnInteraction();
  deleteSave();
  showingSavePrompt = false;
  savePromptEl.classList.remove('active');
  cutsceneHintEl.style.display = '';
  startNewGame();
});

// --- Main loop -------------------------------------------------------------

if (hasSave()) {
  showingSavePrompt = true;
  showCutsceneOverlay(true);
  showFirstVersionLink(hasFinished());
  setCutsceneText('Welcome back.', true);
  savePromptEl.classList.add('active');
  cutsceneHintEl.style.display = 'none';
} else {
  startNewGame();
}

// Dev/debug hook (also handy in the browser console)
window.__LBQ3D = {
  state, player, setActiveArea, director, renderer, area,
  // logical position -> screen pixels (used by the touch tests)
  project(x, y) {
    const v = new THREE.Vector3(toX(x), groundAt(toX(x), toZ(y)) + 0.3, toZ(y)).project(camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  }
};

const clock = new THREE.Clock();

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  state.elapsed += dt;

  const inTransition = updateTransition(dt, (newArea, oldArea) => {
    setActiveArea(newArea);
    state.kidAt = null;
    for (const id in seen) seen[id] = 0;
    if (oldArea === 'meadow') {
      // Boy returns to his resting spot by the oak
      state.boy.x = 290;
      state.boy.y = 270;
      setPose(boy, 'sit');
    }
  });

  let showPrompt = false;
  if (state.mode === MODE.PLAYING && !inTransition) {
    const proposalActive = updateProposal(dt);
    if (director.glimpsing) player.moving = false;
    else if (!proposalActive && !isDialogOpen()) {
      const moved = updatePlayer(dt, area());
      if (moved === 'arrived-interact') triggerInteraction();

      // The boy stops her before she can first leave the meadow
      if (state.currentArea === 'meadow' && !state.proposalDone &&
          state.proposalPhase === -1 && player.x >= 578) {
        state.proposalPhase = 0;
        state.proposalDialogStep = 0;
        clearTouchTarget();
      } else {
        checkAreaTransition();
      }
      showPrompt = checkNearInteractable();
    }
  }
  setInteractPrompt(showPrompt);

  updateHearts(dt);
  updateWorldVisuals(dt);
  // Pull in close for a chat
  if (!director.directing && !director.glimpsing && state.proposalPhase < 0) {
    const d = state.currentDialog, id = d?.id, m = npcMeshes[id], land = area().land;
    if (d?.speaker === 'boy') director.talk(boy.position.x, boy.position.z, land);
    else if (m) {
      const [eye, dist] = { dog: [0.6, 4.5], squirrel: [0.55, 3.4], bird: [0.6, 3.6], hippie: [0.62, 3.9], kid: [0.62, 4.1], parent: [0.72, 4.4], fisherman: [0.74, 4.6] }[id] ?? [0.72, 4.3];
      // three-quarter view into the coffee window
      if (id === 'coffeeCart') director.talk(m.position.x, m.position.z, land, { eye: 0.95, dist: 3.9, side: [0.62, 0.78] });
      else director.talk(m.position.x, m.position.z, land, { eye, dist });
      // the kid comes tearing over when the parent's line is interrupted
      if (id === 'parent' && state.dialogIndex >= 2 && state.dialogPhase === 'main' && !d.completed && !state.kidAt) {
        const side = player.x > state.npcs.parent.x ? 1 : -1;
        state.kidAt = { x: (player.x + state.npcs.parent.x) / 2 - side * 2, y: Math.max(player.y, state.npcs.parent.y) + 18 };
      }
    } else director.endTalk();
  }
  if (state.currentArea === 'woods' && !state.woodsSeen && !inTransition && state.mode === MODE.PLAYING) {
    state.woodsSeen = true;
    director.glimpse(area().land);
    saveGame();
  }
  director.update(dt);
  document.body.classList.toggle('in-scene', !!director.shot);
  if (state.proposalDialogStep === 1 && !isDialogOpen() && state.proposalPhase > 0) {
    // track him as he runs up
    const g = girl.position, b = boy.position;
    director.follow({
      pos: new THREE.Vector3(g.x + 1.1, g.y + 1.55, g.z + 2.2),
      look: new THREE.Vector3(b.x + (g.x - b.x) * 0.25, b.y + 0.9, b.z), fov: 42, ease: 5
    });
  }
  updateCamera(camera, dt, state.currentArea, area().land, director.shot);
  drawPortrait(portraits, dt);
  renderer.render(scene, camera);
}

loop();
