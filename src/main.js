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

import { createClock, start as startClock, stop as stopClock, tick as tickClock, setAutopilot, haltAutopilot, gameDate, DAY_MS } from "./clock.js";
import { createCharacter, ageYearsOf, RACE_SKIN, addMoney, adjustStat } from "./character.js";
import { createNeeds, updateNeeds, NEED_KEYS } from "./needs.js";
import { createSchedule, seedLifeEvents, scheduleEvent, dueEvents, isMajorEvent, defaultSettings } from "./events.js";
import { generateCity } from "./city.js";
import { createRenderer, createScene, buildCityGroup } from "./scene.js";
import { loadCharacterAssets, createRigFromAssets, createThirdPersonControls } from "./controls.js";
import { generateNpcs, npcPositionAt } from "./npcs.js";
import { createSocial, relation, talk, bondStage, adjustBond } from "./social.js";
import { dailyStopRoll, dailyIndecencyRoll } from "./society.js";
import { createMenu } from "./menu.js";
import { createHud } from "./hud.js";
import { createWardrobe, equipItem, isNude } from "./wardrobe.js";
import { createStore } from "./store.js";
import { createShower } from "./shower.js";
import { createWork } from "./work.js";
import { shiftPay } from "./jobs.js";
import { createSchool, recordGrade, isExamDay, schoolOpen } from "./school.js";
import { chargeRent } from "./money.js";
import { deathRoll } from "./death.js";
import { canDate, canPropose, marry, divorce, conceptionRoll, childName, childSex, PREGNANCY_DAYS } from "./family.js";

const params = new URLSearchParams(location.search);

const canvas = document.getElementById("game");
const hud = createHud(NEED_KEYS);

const renderer = createRenderer(canvas);
const scene = createScene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);

const clock = createClock({ epochMs: Date.UTC(2000, 0, 1) });
const needs = createNeeds();
const schedule = createSchedule();
const social = createSocial();
const wardrobe = createWardrobe();

// World contents are built when the player finishes character creation.
let city = null;
let character = null;
let rig = null;
let controls = null;
let npcs = [];
let npcRigs = [];
let booted = false;
let dead = false;
let worldSeed = 12345;
let store = null;
let storePos = null;
let inStoreZone = false;
let shower = null;
let showerPos = null;
let inShowerZone = false;
let work = null;
let workPos = null;
let inWorkZone = false;
let school = null;
let schoolPos = null;
let inSchoolZone = false;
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
const dateBtn = document.getElementById("dlg-date");
const proposeBtn = document.getElementById("dlg-propose");
const divorceBtn = document.getElementById("dlg-divorce");
const statusEl = document.getElementById("dlg-status");
const obituaryEl = document.getElementById("obituary");
const obitBody = document.getElementById("obit-body");
const obitMenu = document.getElementById("obit-menu");
const settings = defaultSettings();
const menu = createMenu({
  settings,
  defaults: {
    sex: params.get("sex") === "male" ? "male" : "female",
    race: params.get("race") ?? "white",
    seed: params.get("seed") ?? "12345",
  },
  onBegin: async (choice) => {
    await bootWorld(choice);
    dead = false;
    obituaryEl.hidden = true;
    startClock(clock);
    menu.hide();
  },
  onResume: () => resume(),
  onNudity: (on) => {
    if (!on && isNude(wardrobe)) {
      equipItem(wardrobe, "tee");
      equipItem(wardrobe, "jeans");
      store?.refresh();
    }
  },
});
function resume() {
  startClock(clock);
  menu.hide();
}

// Build the World for the chosen Character: city, model, controls, NPCs.
async function bootWorld({ sex, race, seed }) {
  city = generateCity({ seed });
  scene.add(buildCityGroup(city));
  character = createCharacter({ sex, race });
  character.moneyCents = 5000; // starting cash so the store is reachable before work
  seedLifeEvents(schedule, character);
  const modelUrl = `./assets/characters/Superhero_${sex === "male" ? "Male" : "Female"}_FullBody.gltf`;
  const assets = await loadCharacterAssets(modelUrl);
  rig = createRigFromAssets({ scene, assets, tone: RACE_SKIN[race] ?? "light" });
  // Start on a road intersection near the city centre.
  const start = Math.floor(city.blocks / 2) * city.pitch - city.road / 2;
  controls = createThirdPersonControls({ camera, rig, city });
  controls.position.set(start, 0, start);
  storePos = { x: start + city.pitch, z: start };
  store = createStore({
    character,
    wardrobe,
    nudityAllowed: () => settings.nudity,
  });
  showerPos = { x: start, z: start + city.pitch };
  shower = createShower({
    needs,
    getSex: () => character.sex,
    isExplicit: () => settings.nudity,
  });
  workPos = { x: start + city.pitch, z: start + city.pitch };
  work = createWork({
    character,
    getAge: () => ageYearsOf(character, clock),
    getDay: dayIndex,
  });
  schoolPos = { x: start - city.pitch, z: start };
  school = createSchool({
    character,
    getAge: () => ageYearsOf(character, clock),
    getDay: dayIndex,
  });
  // NPC residents: cloned rigs placed by their schedule each frame.
  npcs = generateNpcs({ seed, city });
  worldSeed = seed;
  npcRigs = npcs.map((npc) => ({
    npc,
    ...createRigFromAssets({ scene, assets, tone: RACE_SKIN[npc.race] ?? "light" }),
    lastX: NaN,
    lastZ: NaN,
    yaw: 0,
  }));
  window.__fr = { clock, character, needs, schedule, rig, controls, city, npcs, npcRigs, social, menu, settings, wardrobe, store, shower, work, school };
  booted = true;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Proximity dialogue: the nearest NPC within TALK_RADIUS gets an E prompt;
// the menu shows Trust/Bond and the Talk action. The World Clock keeps
// running while the menu is open (real time), the Character stands still.
const TALK_RADIUS = 2.5;
let nearNpc = null;
let dialogNpc = null;
let proxTimer = 0;
let hudTimer = 1; // force a first HUD paint on the opening frame

function dayIndex() {
  return Math.floor(clock.gameTime / 86400000);
}

// One police-encounter roll per game day, deterministic per (seed, day).
let lastDay = -1;
function rollDaily(day) {
  const age = ageYearsOf(character, clock);
  const roll = dailyStopRoll({ seed: worldSeed, day, character, age });
  if (roll) {
    scheduleEvent(schedule, {
      kind: "police_stop",
      atGameTime: clock.gameTime + 1000,
      data: { fineCents: roll.fineCents },
    });
  }
  if (isNude(wardrobe)) {
    const indecency = dailyIndecencyRoll({ seed: worldSeed, day, character });
    if (indecency) {
      scheduleEvent(schedule, {
        kind: "police_stop",
        atGameTime: clock.gameTime + 1000,
        data: indecency,
      });
    }
  }
  if (character.job && clock.autopilot && character.job.lastWorkedDay !== day) {
    const pay = shiftPay(character, 0.75, day);
    console.log("autopilot shift: paid $", (pay / 100).toFixed(2));
  }
  if (clock.autopilot && schoolOpen(age, day) && character.school?.lastDay !== day) {
    const kind = isExamDay(day) ? "exam" : "lesson";
    recordGrade(character, kind, 0.75, day);
    console.log("autopilot school:", kind);
  }
  const rent = chargeRent(character, age, day);
  if (rent)
    console.log("rent charged: $", (rent / 100).toFixed(2), "balance $", (character.moneyCents / 100).toFixed(2));
  const partnerId = character.spouse?.npcId ?? character.partner;
  if (character.sex === "female" && !character.pregnancy && partnerId) {
    const rel = relation(social, partnerId);
    if (conceptionRoll({ seed: worldSeed, day, bond: rel.bond, age })) {
      character.pregnancy = { dueDay: day + PREGNANCY_DAYS, partnerId };
      console.log("pregnancy: due day", character.pregnancy.dueDay);
    }
  }
  if (character.pregnancy && day >= character.pregnancy.dueDay) {
    character.pregnancy = null;
    (character.children ??= []).push({
      name: childName(worldSeed, day),
      sex: childSex(worldSeed, day),
      bornDay: day,
    });
    console.log("birth:", character.children.at(-1).name);
  }
  if (!dead && deathRoll({ seed: worldSeed, day, age })) die();
}

function applyPoliceStop(event) {
  addMoney(character, -event.data.fineCents);
  const jailDays = event.data.jailDays ?? 0;
  adjustStat(character, "happiness", jailDays ? -12 : -6);
  if (jailDays) {
    haltAutopilot(clock);
    const from = clock.gameTime;
    clock.gameTime += jailDays * DAY_MS;
    for (const skipped of dueEvents(schedule, from, clock.gameTime)) {
      if (skipped.kind === "police_stop") applyPoliceStop(skipped);
    }
    console.log(
      `arrested: ${jailDays} day(s) in jail, fined $${(event.data.fineCents / 100).toFixed(2)}`
    );
  } else {
    console.log(
      event.data.indecency ? "public indecency: fined" : "police stop: fined",
      (event.data.fineCents / 100).toFixed(2)
    );
  }
}

const npcName = (id) => npcs.find((n) => n.id === id)?.name ?? id;

function familyStatus() {
  const parts = [];
  if (character.spouse) parts.push(`Married to ${npcName(character.spouse.npcId)}`);
  else if (character.partner) parts.push(`Dating ${npcName(character.partner)}`);
  if (character.pregnancy) parts.push(`Pregnancy due day ${character.pregnancy.dueDay}`);
  if (character.children?.length) parts.push(`Children: ${character.children.length}`);
  return parts.join(" · ");
}

function die() {
  dead = true;
  stopClock(clock);
  if (dialogNpc) closeDialog();
  const age = Math.floor(ageYearsOf(character, clock));
  const lines = [
    `${character.name} — ${character.sex}, ${character.race}`,
    `Died at ${age} on ${gameDate(clock).toISOString().slice(0, 10)}`,
    `Money at death: $${(character.moneyCents / 100).toFixed(2)}`,
  ];
  if (character.spouse) lines.push(`Married to ${npcName(character.spouse.npcId)}`);
  else if (character.partner) lines.push(`Dating ${npcName(character.partner)}`);
  else lines.push("Never married");
  lines.push(
    character.children?.length ? `Children: ${character.children.length}` : "No children"
  );
  obitBody.replaceChildren(
    ...lines.map((t) => {
      const p = document.createElement("p");
      p.textContent = t;
      return p;
    })
  );
  obituaryEl.hidden = false;
  console.log("death: age", age);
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
  const age = ageYearsOf(character, clock);
  dateBtn.hidden = !canDate(character, rel, age);
  proposeBtn.hidden = !canPropose(character, age);
  divorceBtn.hidden = !character.spouse;
  statusEl.textContent = familyStatus();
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
  inStoreZone =
    storePos !== null &&
    Math.hypot(storePos.x - controls.position.x, storePos.z - controls.position.z) < 3;
  inShowerZone =
    showerPos !== null &&
    Math.hypot(showerPos.x - controls.position.x, showerPos.z - controls.position.z) < 3;
  inWorkZone =
    workPos !== null &&
    Math.hypot(workPos.x - controls.position.x, workPos.z - controls.position.z) < 3;
  inSchoolZone =
    schoolPos !== null &&
    Math.hypot(schoolPos.x - controls.position.x, schoolPos.z - controls.position.z) < 3;
  if (nearNpc) {
    hintEl.textContent = `E — talk to ${nearNpc.name}`;
    hintEl.style.display = "block";
  } else if (inStoreZone) {
    hintEl.textContent = "E — enter clothing store";
    hintEl.style.display = "block";
  } else if (inShowerZone) {
    hintEl.textContent = "E — shower";
    hintEl.style.display = "block";
  } else if (inWorkZone) {
    hintEl.textContent = "E — workplace";
    hintEl.style.display = "block";
  } else if (inSchoolZone) {
    hintEl.textContent = "E — school";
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
dateBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  character.partner = dialogNpc.id;
  adjustBond(social, dialogNpc.id, 10);
  console.log("dating:", dialogNpc.name);
  closeDialog();
});
proposeBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  marry(character, dialogNpc.id, dayIndex());
  adjustBond(social, dialogNpc.id, 10);
  console.log("married:", dialogNpc.name);
  closeDialog();
});
divorceBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  divorce(character);
  adjustBond(social, dialogNpc.id, -30);
  console.log("divorced:", dialogNpc.name);
  closeDialog();
});
obitMenu.addEventListener("click", () => {
  obituaryEl.hidden = true;
  menu.showMain();
});
document.getElementById("dlg-close").addEventListener("click", closeDialog);

window.addEventListener("keydown", (e) => {
  if (dead) return;
  if (e.code === "Escape") {
    if (work.isOpen()) {
      work.close();
    } else if (school.isOpen()) {
      school.close();
    } else if (shower.isOpen()) {
      shower.close();
    } else if (store.isOpen()) {
      store.close();
    } else if (menu.isOpen()) {
      if (menu.mode() === "pause") resume();
    } else if (dialogNpc) {
      closeDialog();
    } else {
      stopClock(clock);
      menu.showPause();
    }
    return;
  }
  if (menu.isOpen() || !booted) return;
  if (e.code === "KeyP") setAutopilot(clock, !clock.autopilot);
  if (e.code === "KeyE") {
    if (work.isOpen()) {
      if (!work.isShiftOpen()) work.close();
      return; // the shift minigame consumes E itself
    }
    if (school.isOpen()) {
      if (!school.isLessonOpen()) school.close();
      return; // the lesson minigame consumes E itself
    }
    if (shower.isOpen()) shower.close();
    else if (store.isOpen()) store.close();
    else if (dialogNpc) closeDialog();
    else if (nearNpc) openDialog(nearNpc);
    else if (inStoreZone) store.open();
    else if (inShowerZone) shower.open();
    else if (inWorkZone) work.open();
    else if (inSchoolZone) school.open();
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
  if (booted && !uiOpen && !dead) {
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
          applyPoliceStop(event);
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
  if (booted && !dead && !dialogNpc && !uiOpen && !store.isOpen() && !shower.isOpen() && !work.isOpen() && !school.isOpen())
    controls.update(dt);
  renderer.render(scene, camera);

  if (booted) {
    hudTimer += dt;
    if (hudTimer > 0.2) {
      hudTimer = 0;
      hud.update({ clock, character, needs, age: ageYearsOf(character, clock) });
    }
  }

  requestAnimationFrame(frame);
}
menu.showMain();
requestAnimationFrame(frame);