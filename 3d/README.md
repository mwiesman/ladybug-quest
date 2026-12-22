# The Ladybug Quest 3D

A 3D reimagining of The Ladybug Quest, built with [three.js](https://threejs.org/).
Runs in the browser alongside the 8-bit original — same repo, fully isolated folder,
separate JS bundle (the original game does not load any of this code).

![status](https://img.shields.io/badge/status-prototype-orange)

## What's shared with the 8-bit game

The 3D version imports the original game's **data layer directly** — there is one
source of truth for the story:

| Shared file | What it provides |
|---|---|
| `src/data/npcs.js` | All NPC dialog, trades, and positions |
| `src/data/items.js` | World items and starting inventory |
| `src/data/areas.js` | The area graph (names, exits, NPC placement) |
| `src/data/cutscenes.js` | Intro and ending cutscene text |

The fetch-quest mechanics (dialog phase machine, trade prompts, before/complete
dialog selection, gate/logs progression, ladybug ending) are ports of
`src/systems/dialog.js`, `src/systems/interaction.js`, and `src/game/world.js`.
The player's *logical* position lives in the original 640×480 coordinate space,
so every NPC position, interaction range, and area-exit rule from the 2D game
works verbatim — it's just projected onto a 3D ground plane at render time
(`toX`/`toZ` in `src/state.js`).

Editing dialog in `src/data/npcs.js` updates **both** games.

## Running it

```bash
npm install
npm run dev       # then open http://localhost:5173/3d/
npm run build     # builds BOTH games into dist/ (8-bit at /, 3D at /3d/)
```

## Controls

Desktop:
- **WASD / Arrow keys** — move
- **SPACE / Enter** — interact, advance dialog
- **I** — toggle inventory
- **P** — manual save · **M** — mute
- Click **Yes / No** on trade prompts

Mobile / touch:
- **Tap ground** — walk to that spot (tap past an area edge to exit)
- **Tap NPC / object** — walk over and auto-interact
- **Tap dialog** — advance (Yes/No buttons for trades and the proposal)
- **Tap cutscene** — next beat

## The full quest chain works

Gum → Hippie → Flower → Kid → Axe · Coffee cart → birdseed hint →
Birdseed → Bird → Key → Gate → Squirrel → Ball → Dog → Leash →
Fisherman → Net → the ladybug by the old oak tree → ending.

Easter eggs made the jump too: the Gold Doubloons in the woods, the
Camperdown Elm plaque, and the faithful-to-real-life engagement horse poop.

The **proposal sequence** is in as well: the boy stops the girl before she
first leaves the meadow — "Wait!", the walk over, the Snoopy line, the
Yes/No prompt (declining re-asks with only Yes, as is right and proper),
the ring, floating hearts, and every NPC congratulating you once afterward.

## Architecture

```
3d/
  index.html          HTML shell + overlay UI (dialog box, inventory, cutscenes)
  src/
    main.js           bootstrap, render loop, mode state machine
    state.js          runtime state; imports shared data; 2D→3D coord mapping
    player.js         movement, collision, camera follow, area transitions
    quest.js          interaction checks (port of systems/interaction.js)
    dialog.js         dialog phase machine (port of systems/dialog.js)
    touch.js          tap-to-move / tap-to-interact (ground-plane raycast)
    areas3d.js        area registry; each area is built on first visit
    kit.js            shared landscape kit: ground, grass, trees, water, props, sky, light
    meadow.js  park.js  playground.js  boathouse.js  gate.js  woods.js
                      one file per area: terrain, paths, props, collision
    couple.js         the girl and boy; shared skeleton, faces, masks, poses, walk cycle
    cast.js           everyone else: hippie, kid, parent, fisherman, barista, animals
    director.js       staged scenes (intro, proposal, ending) and conversation framing
    camera.js         follow camera + directed shots
    lineup.js         cast viewer (/3d/lineup.html) — turntable of all models
    portrait.js       dialog portraits, painted live from the 3D models (review at /3d/portraits.html)
    save.js           localStorage save/load (own key, never collides with 2D)
    hud.js            HTML overlay helpers
```

Everything is procedural geometry — no models, textures, or other assets to load.
Character colors and outfits are taken from each sprite in
`src/rendering/sprites.js` (the bird is a robin, the dog a golden retriever,
the fisherman wears slate waders, and so on) — including the masks: the story
takes place during covid, so every human wears one, matching their sprite
(the girl's crimson with white dots, the boy's tie-dye, the fisherman's gray).
The coffee vendor works from a little shack; his masked, capped face peeks
out of the service window. To iterate on the models, open
**`/3d/lineup.html`** — a slow-turntable lineup of the whole cast
(add `?focus=Name` for a close-up of one model).

## The first version (`/3d/v1/`)

`v1/` is the first complete 3D version, frozen and still playable, to show how
the game developed. Finishing the current game unlocks a link to it; the address
also works directly. It has its own save, and reads the same `src/data/` story
files, so keep the shape of those files stable. Otherwise leave it alone.

## The look

Chunky nearest-filtered pixel textures, late-afternoon light, wind-blown grass
and jointed characters, in the lane of the 8-bit original and RuneScape-era 3D.
The intro, proposal and ending play out in the scene, and talking to anyone
pulls the camera in close.

- `/3d/studio.html?pose=kneel&turn=0.9&zoom=4` (dev server only) views models
  in any pose from `P` in `couple.js`; add `&who=dog,squirrel`, `&walk=3.4` or `&mood=happy`
- `/3d/?grass=5000` overrides the grass count (17000 on desktop, 7000 on touch)

## Audio & saves

- **Audio** reuses the 8-bit game's `src/systems/audio.js` directly — the same
  drop-in MP3s in `public/audio/` play in both games (music per area + SFX for
  dialog, trades, pickups, gate, logs, transitions). Missing files stay silent.
  **M** toggles mute.
- **Saves** auto-write at every trade, pickup, area change, and after the
  proposal (**P** saves manually). Relaunching shows a Continue / New Game
  prompt. The 3D game uses its own localStorage key, so 2D and 3D saves
  coexist.

## Not (yet) in the 3D version

- World map overlay (Tab in the 8-bit game)

## Standalone desktop app?

Since it's a self-contained static web build, wrapping it with
[Tauri](https://tauri.app/) or Electron later is straightforward — no code
changes needed, just point the wrapper at `dist/3d/`.
