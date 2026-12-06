// Boot: world clock + simulation state + 3D scene + controls, in one loop.
//
// Query params drive the demo world until the worlds menu lands:
//   ?seed=<int>  city seed (default 12345)
//   ?sex=male|female
//   ?race=<name from character.js RACES>
//
// The loop ticks the World Clock with real elapsed time (glossary: literal
// real time), decays Needs over the same delta, fires Life Events due inside
// each crossed interval (halting Autopilot on Major Events), and renders.
// Key P toggles Autopilot.

import * as THREE from "three";

import { createClock, start as startClock, tick as tickClock, setAutopilot, haltAutopilot, gameDate } from "./clock.js";
import { createCharacter, ageYearsOf, RACE_SKIN } from "./character.js";
import { createNeeds, updateNeeds } from "./needs.js";
import { createSchedule, seedLifeEvents, dueEvents, isMajorEvent, defaultSettings } from "./events.js";
import { generateCity } from "./city.js";
import { createRenderer, createScene, buildCityGroup } from "./scene.js";
import { loadCharacterAssets, createRigFromAssets, createThirdPersonControls } from "./controls.js";
import { generateNpcs, npcPositionAt } from "./npcs.js";

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get("seed") ?? "12345", 10) || 12345;
const sex = params.get("sex") === "male" ? "male" : "female";
const race = params.get("race") ?? "white";

const canvas = document.getElementById("game");
const debug = document.getElementById("debug");

const renderer = createRenderer(canvas);
const scene = createScene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);

const city = generateCity({ seed });
scene.add(buildCityGroup(city));

const character = createCharacter({ sex, race });
const clock = createClock({ epochMs: Date.UTC(2000, 0, 1) });
startClock(clock);
const needs = createNeeds();
const schedule = createSchedule();
seedLifeEvents(schedule, character);
const settings = defaultSettings();

const modelUrl = `./assets/characters/Superhero_${sex === "male" ? "Male" : "Female"}_FullBody.gltf`;
const assets = await loadCharacterAssets(modelUrl);
const rig = createRigFromAssets({ scene, assets, tone: RACE_SKIN[race] ?? "light" });

// Start on a road intersection near the city centre.

const start = Math.floor(city.blocks / 2) * city.pitch - city.road / 2;
const controls = createThirdPersonControls({ camera, rig, city });
controls.position.set(start, 0, start);

// NPC residents: cloned rigs placed by their schedule each frame.
const npcs = generateNpcs({ seed, city });
const npcRigs = npcs.map((npc) => ({
  npc,
  ...createRigFromAssets({ scene, assets, tone: RACE_SKIN[npc.race] ?? "light" }),
  lastX: NaN,
  lastZ: NaN,
  yaw: 0,
}));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// QA/dev hook: live simulation handles for browser checks and debugging.
window.__fr = { clock, character, needs, schedule, rig, controls, city, npcs, npcRigs };

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP") setAutopilot(clock, !clock.autopilot);
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();


// Place each NPC by their schedule; animate and draw only near the player.
function updateNpcs(dt) {
  const date = gameDate(clock);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
  const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
  for (const n of npcRigs) {
    const p = npcPositionAt(n.npc, hour, weekend);
    n.group.position.set(p.x, 0, p.z);
    const dx = p.x - n.lastX;
    const dz = p.z - n.lastZ;
    n.lastX = p.x;
    n.lastZ = p.z;
    const near =
      Math.hypot(p.x - controls.position.x, p.z - controls.position.z) < 140;
    n.group.visible = near;
    if (!near) continue;
    if (p.moving && dx * dx + dz * dz > 1e-8) {
      n.yaw += wrapAngle(Math.atan2(dx, dz) - n.yaw) * (1 - Math.exp(-10 * dt));
      n.group.rotation.y = n.yaw;
    }
    n.setLocomotion(p.moving ? "walk" : "idle");
    n.mixer.update(dt);
  }
}
let last = performance.now();
function frame(now) {
  const dtMs = now - last;
  last = now;
  const dt = Math.min(dtMs, 100) / 1000;

  const interval = tickClock(clock, dtMs);
  updateNeeds(needs, dtMs);
  if (interval) {
    for (const event of dueEvents(schedule, interval.from, interval.to)) {
      console.log("life event:", event.kind, "at", gameDate(clock).toISOString());
      if (isMajorEvent(event, settings)) haltAutopilot(clock);
    }
  }

  updateNpcs(dt);
  controls.update(dt);
  renderer.render(scene, camera);

  debug.textContent = [
    `date  ${gameDate(clock).toISOString().slice(0, 10)}`,
    `age   ${ageYearsOf(character, clock).toFixed(2)}`,
    `autopilot ${clock.autopilot ? "ON" : "off"} (P to toggle)`,
    `pos   ${controls.position.x.toFixed(1)}, ${controls.position.z.toFixed(1)}`,
  ].join("\n");

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);