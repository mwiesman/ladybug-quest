// Area registry. Each area is built the first time she walks in (while the
// screen is black), so starting the game only pays for the meadow.

import * as THREE from 'three';
import { state, toX, toZ } from './state.js';
import { buildMeadow, meadowHeight } from './meadow.js';
import { buildPark } from './park.js';
import { buildPlayground } from './playground.js';
import { buildBoathouse } from './boathouse.js';
import { buildGate } from './gate.js';
import { buildWoods } from './woods.js';
import { buildBug } from './couple.js';

// The ladybug's leaf near the oak (shown once she carries the net)
function meadow() {
  const area = buildMeadow();
  const x = toX(state.ladybug.x), z = toZ(state.ladybug.y);
  const ladybug = new THREE.Group();
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x6fae3c, side: THREE.DoubleSide });
  for (const [ry, s] of [[0, 1], [2.2, 0.8], [4.1, 0.75]]) {
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.2, 7).scale(0.55, 1, 1).translate(0, 0.14, 0).rotateX(Math.PI / 2 - 0.12), leafMat);
    leaf.position.y = 0.17; leaf.rotation.y = ry; leaf.scale.setScalar(s);
    leaf.castShadow = true;
    ladybug.add(leaf);
  }
  const bug = buildBug();
  bug.position.set(0, 0.2, 0.08);
  bug.scale.setScalar(1.5); // findable from the game camera
  ladybug.add(bug);
  ladybug.userData.bug = bug;
  ladybug.position.set(x, meadowHeight(x, z), z);
  ladybug.visible = false;
  area.group.add(ladybug);
  area.refs.ladybug = ladybug;
  return area;
}

const BUILD = { meadow, park: buildPark, playground: buildPlayground, boathouse: buildBoathouse, gate_area: buildGate, woods: buildWoods };
const built = {};

export function getArea(id, onBuild) {
  if (!built[id]) {
    built[id] = BUILD[id]();
    built[id].group.visible = false;
    onBuild?.(built[id], id);
  }
  return built[id];
}
export const builtAreas = () => Object.entries(built);
export const AREA_IDS = Object.keys(BUILD);
