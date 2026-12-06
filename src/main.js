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

import { createClock, start as startClock, stop as stopClock, tick as tickClock, setAutopilot, haltAutopilot, gameDate } from "./clock.js";
import { createCharacter, ageYearsOf, RACE_SKIN, addMoney, adjustStat } from "./character.js";
import { createNeeds, updateNeeds } from "./needs.js";
import { createSchedule, seedLifeEvents, scheduleEvent, dueEvents, isMajorEvent, defaultSettings } from "./events.js";
import { generateCity } from "./city.js";
import { createRenderer, createScene, buildCityGroup } from "./scene.js";
import { loadCharacterAssets, createRigFromAssets, createThirdPersonControls } from "./controls.js";
import { generateNpcs, npcPositionAt } from "./npcs.js";
import { createSocial, relation, talk, bondStage } from "./social.js";
import { dailyStopRoll } from "./society.js";
import { createMenu } from "./menu.js";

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
const needs = createNeeds();
const schedule = createSchedule();
seedLifeEvents(schedule, character);
const social = createSocial();
const hintEl = document.getElementById("hint");
const dialogEl = document.getElementById("dialog");
const dlg = {
  name: document.getElementById("dlg-name"),
  stage: document.getElementById("dlg-stage"),
  trustN: document.getElementById("dlg-trust-n"),
  trust: document.getElementById("dlg-trust"),
  bondN: document.getElementById("dlg-bond-n"),
  bond: document.getElementById("dlg-bond"),
};
const settings = defaultSettings();
const menu = createMenu({
  settings,
  onNewWorld: () => startClock(clock),
  onResume: () => resume(),
});
function resume() {
  startClock(clock);
  menu.hide();
}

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

// Proximity dialogue: the nearest NPC within TALK_RADIUS gets an E prompt;
// the menu shows Trust/Bond and the Talk action. The World Clock keeps
// running while the menu is open (real time), the Character stands still.
const TALK_RADIUS = 2.5;
let nearNpc = null;
let dialogNpc = null;
let proxTimer = 0;

function dayIndex() {
  return Math.floor(clock.gameTime / 86400000);
}

// One police-encounter roll per game day, deterministic per (seed, day).
let lastDay = -1;
function rollDaily(day) {
  const roll = dailyStopRoll({
    seed,
    day,
    character,
    age: ageYearsOf(character, clock),
  });
  if (!roll) return;
  scheduleEvent(schedule, {
    kind: "police_stop",
    atGameTime: clock.gameTime + 1000,
    data: { fineCents: roll.fineCents },
  });
}

function refreshDialog() {
  if (!dialogNpc) return;
  const rel = relation(social, dialogNpc.id);
  dlg.name.textContent = dialogNpc.name;
  dlg.stage.textContent = bondStage(rel.bond);
  dlg.trustN.textContent = rel.trust.toFixed(0);
  dlg.trust.style.width = `${rel.trust}%`;
  dlg.bondN.textContent = rel.bond.toFixed(0);
  dlg.bond.style.width = `${rel.bond}%`;
}

function openDialog(npc) {
  dialogNpc = npc;
  dialogEl.hidden = false;
  refreshDialog();
}

function closeDialog() {
  dialogNpc = null;
  dialogEl.hidden = true;
}

function scanProximity() {
  let best = null;
  let bestD = TALK_RADIUS;
  for (const n of npcRigs) {
    const d = Math.hypot(
      n.group.position.x - controls.position.x,
      n.group.position.z - controls.position.z
    );
    if (d < bestD) {
      bestD = d;
      best = n.npc;
    }
  }
  nearNpc = best;
  if (dialogNpc) return;
  if (nearNpc) {
    hintEl.textContent = `E — talk to ${nearNpc.name}`;
    hintEl.style.display = "block";
  } else {
    hintEl.style.display = "none";
  }
}

document.getElementById("dlg-talk").addEventListener("click", () => {
  if (!dialogNpc) return;
  const result = talk(social, dialogNpc.id, dayIndex());
  refreshDialog();
  console.log(
    "talk:", dialogNpc.name, JSON.stringify(result),
    JSON.stringify(relation(social, dialogNpc.id))
  );
});
document.getElementById("dlg-close").addEventListener("click", closeDialog);
// QA/dev hook: live simulation handles for browser checks and debugging.
window.__fr = { clock, character, needs, schedule, rig, controls, city, npcs, npcRigs, social, menu, settings };

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (menu.isOpen()) {
      if (menu.mode() === "pause") resume();
    } else if (dialogNpc) {
      closeDialog();
    } else {
      stopClock(clock);
      menu.showPause();
    }
    return;
  }
  if (menu.isOpen()) return;
  if (e.code === "KeyP") setAutopilot(clock, !clock.autopilot);
  if (e.code === "KeyE") {
    if (dialogNpc) closeDialog();
    else if (nearNpc) openDialog(nearNpc);
  }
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

  const uiOpen = menu.isOpen();
  if (!uiOpen) {
    const interval = tickClock(clock, dtMs);
    const day = dayIndex();
    if (day !== lastDay) {
      lastDay = day;
      rollDaily(day);
    }
    updateNeeds(needs, dtMs);
    if (interval) {
      for (const event of dueEvents(schedule, interval.from, interval.to)) {
        console.log("life event:", event.kind, "at", gameDate(clock).toISOString());
        if (event.kind === "police_stop") {
          addMoney(character, -event.data.fineCents);
          adjustStat(character, "happiness", -6);
          console.log("police stop: fined", (event.data.fineCents / 100).toFixed(2));
        }
        if (isMajorEvent(event, settings)) haltAutopilot(clock);
      }
    }

    updateNpcs(dt);
    proxTimer += dt;
    if (proxTimer > 0.25) {
      proxTimer = 0;
      scanProximity();
    }
  }
  if (!dialogNpc && !uiOpen) controls.update(dt);
  renderer.render(scene, camera);

  debug.textContent = [
    `date  ${gameDate(clock).toISOString().slice(0, 10)}`,
    `age   ${ageYearsOf(character, clock).toFixed(2)}`,
    `autopilot ${clock.autopilot ? "ON" : "off"} (P to toggle)`,
    `pos   ${controls.position.x.toFixed(1)}, ${controls.position.z.toFixed(1)}`,
  ].join("\n");

  requestAnimationFrame(frame);
}
menu.showMain();
requestAnimationFrame(frame);