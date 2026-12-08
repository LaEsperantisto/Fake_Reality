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
import { createNeeds, updateNeeds, satisfy, NEED_KEYS } from "./needs.js";
import { createSchedule, seedLifeEvents, scheduleEvent, dueEvents, isMajorEvent, defaultSettings } from "./events.js";
import { generateCity } from "./city.js";
import { createRenderer, createScene, buildCityGroup } from "./scene.js";
import { loadCharacterAssets, createRigFromAssets, createThirdPersonControls } from "./controls.js";
import { generateNpcs, npcPositionAt } from "./npcs.js";
import { createSocial, relation, talk, bondStage, adjustBond, interact } from "./social.js";
import { dailyStopRoll, dailyIndecencyRoll } from "./society.js";
import { createMenu } from "./menu.js";
import { createHud } from "./hud.js";
import { createWardrobe, equipItem, unequipSlot, isNude, itemById } from "./wardrobe.js";
import { createStore } from "./store.js";
import { createShower } from "./shower.js";
import { createWork } from "./work.js";
import { JOBS, shiftPay } from "./jobs.js";
import { createSchool, recordGrade, isExamDay, schoolOpen } from "./school.js";
import { chargeRent } from "./money.js";
import { deathRoll } from "./death.js";
import { serializeWorld, deserializeWorld, listWorlds, saveWorld, loadWorld, deleteWorld } from "./world.js";
import { canDate, canPropose, marry, divorce, conceptionRoll, childName, childSex, PREGNANCY_DAYS } from "./family.js";
import { createVehicles } from "./vehicles.js";
import { createBarber, BARBER_JOB, applyHair } from "./hair.js";
import { createPhone } from "./phone.js";
import { applyWardrobe } from "./clothing.js";
import { updateBodyDetails } from "./body.js";
import { createInteriors } from "./interiors.js";

if (!JOBS.some((j) => j.id === BARBER_JOB.id)) JOBS.push(BARBER_JOB);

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
let cityGroup = null;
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
let barberPos = null;
let barber = null;
let inBarberZone = false;
let vehicles = null;
let phone = null;
let autoDest = null;
let interiors = null;
let skinTone = "light";
let inHomeZone = false;
let homePos = null;
let editOpen = false;
let poiMarkers = null;
const orbit = { yaw: 0.8, pitch: 0.35, dist: 4 };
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
const flirtBtn = document.getElementById("dlg-flirt");
const complimentBtn = document.getElementById("dlg-compliment");
const fightBtn = document.getElementById("dlg-fight");
const breakupBtn = document.getElementById("dlg-breakup");
const statusEl = document.getElementById("dlg-status");
const obituaryEl = document.getElementById("obituary");
const obitBody = document.getElementById("obit-body");
const obitMenu = document.getElementById("obit-menu");
const obitHeir = document.getElementById("obit-heir");
const wardrobeEl = document.getElementById("wardrobe");
const wardrobeList = document.getElementById("wardrobe-list");
const helpEl = document.getElementById("help");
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
    saveCurrentWorld();
  },
  onEditCharacter: () => openEdit(),
  hasWorld: () => booted,
  onSave: () => saveCurrentWorld(),
  getWorlds: () => listWorlds(),
  onLoadWorld: (id) => loadFromWorld(id),
  onDeleteWorld: (id) => deleteWorld(id),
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
async function bootWorld({ sex, race, seed, age = 0, hair = "short" }, loaded = null) {
  city = generateCity({ seed });
  cityGroup = buildCityGroup(city);
  scene.add(cityGroup);
  character = loaded?.character ?? createCharacter({ sex, race });
  if (loaded) {
    Object.assign(clock, loaded.clock);
    Object.assign(schedule, loaded.schedule);
    Object.assign(needs, loaded.needs);
    Object.assign(wardrobe, loaded.wardrobe);
    Object.assign(social, loaded.social);
  } else {
    character.moneyCents = 5000; // starting cash so the store is reachable before work
    seedLifeEvents(schedule, character);
    if (age > 0) clock.gameTime = Math.round(age * 365.2425 * DAY_MS);
  }
  const modelUrl = `./assets/characters/Superhero_${sex === "male" ? "Male" : "Female"}_FullBody.gltf`;
  const assets = await loadCharacterAssets(modelUrl);
  rig = createRigFromAssets({ scene, assets, tone: RACE_SKIN[race] ?? "light" });
  character.hairStyle ??= hair;
  character.hairColor ??= "brown";
  applyHair(rig.group, character.hairStyle, character.hairColor);
  skinTone = RACE_SKIN[race] ?? "light";
  applyWardrobe(rig.group, wardrobe.equipped, skinTone);
  interiors = createInteriors({ scene, rig, camera, onAction: handleInteriorAction });
  // Start on a road intersection near the city centre.
  const start = Math.floor(city.blocks / 2) * city.pitch - city.road / 2;
  controls = createThirdPersonControls({ camera, rig, city });
  controls.position.set(start, 0, start);
  storePos = { x: start + city.pitch, z: start };
  store = createStore({
    character,
    wardrobe,
    needs,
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
  homePos = { x: start, z: start };
  barberPos = { x: start - city.pitch, z: start - city.pitch };
  barber = createBarber({
    character,
    city,
    getDay: dayIndex,
    onPay: (cents) => {
      if (character.moneyCents < cents) return false;
      character.moneyCents -= cents;
      applyHair(rig.group, barber.lastRequest.styleId, barber.lastRequest.colorId);
      character.hairStyle = barber.lastRequest.styleId;
      character.hairColor = barber.lastRequest.colorId;
      return true;
    },
    onWage: (cents) => addMoney(character, cents),
  });
  poiMarkers = new THREE.Group();
  for (const [x, z, color] of [
    [storePos.x, storePos.z, 0x7fb4ff],
    [showerPos.x, showerPos.z, 0x59d6d0],
    [workPos.x, workPos.z, 0x6fcf6f],
    [schoolPos.x, schoolPos.z, 0xb07fd6],
    [homePos.x, homePos.z, 0xf0f0f0],
    [barberPos.x, barberPos.z, 0xff7fb4],
  ]) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 2.2, 10),
      new THREE.MeshBasicMaterial({ color })
    );
    cone.position.set(x, 4, z);
    poiMarkers.add(cone);
  }
  scene.add(poiMarkers);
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
  phone = createPhone({
    character,
    city,
    dayIndex,
    getNpcs: () =>
      npcRigs.map((n) => ({
        id: n.npc.id,
        name: n.npc.name,
        sex: n.npc.sex,
        age: n.npc.age,
        bond: relation(social, n.npc.id).bond,
      })),
    getSalonPos: () => barberPos,
    onDate: (npcId) => {
      character.partner = npcId;
      adjustBond(social, npcId, 10);
    },
    onBeacon: (x, z) => controls.setAutoTarget(x, z),
    getPosition: () => controls.position,
  });
  vehicles = createVehicles({
    scene,
    city,
    onRunOver: (v) => {
      adjustStat(character, "health", -45);
      console.log("run-over by", v.kind, "health", character.stats.health);
      if (character.stats.health <= 0) die();
    },
  });
  window.__fr = { clock, character, needs, schedule, rig, controls, camera, city, npcs, npcRigs, social, menu, settings, wardrobe, store, shower, work, school, barber, phone, vehicles, interiors };
  booted = true;
}

function teardownWorld() {
  if (cityGroup) scene.remove(cityGroup);
  if (rig?.group) scene.remove(rig.group);
  for (const n of npcRigs) scene.remove(n.group);
  if (poiMarkers) scene.remove(poiMarkers);
  poiMarkers = null;
  barber?.close();
  barber = null;
  phone = null;
  vehicles?.dispose();
  vehicles = null;
  interiors?.dispose();
  interiors = null;
  autoDest = null;
  cityGroup = null;
  rig = null;
  npcRigs = [];
}

function saveCurrentWorld() {
  const blob = serializeWorld({ worldSeed, character, clock, schedule, needs, wardrobe, social });
  const label = `${character.name || "Unnamed"} · age ${Math.floor(ageYearsOf(character, clock))} · ${gameDate(clock).toISOString().slice(0, 10)}`;
  return saveWorld(`w${worldSeed}`, label, blob).catch((e) => console.error("world save failed", e));
}

async function loadFromWorld(id) {
  const blob = await loadWorld(id);
  if (!blob) return;
  const w = deserializeWorld(blob);
  teardownWorld();
  await bootWorld({ sex: w.character.sex, race: w.character.race, seed: w.worldSeed }, w);
  dead = false;
  obituaryEl.hidden = true;
  startClock(clock);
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
  if (!dead && deathRoll({ seed: worldSeed, day, age, health: character.stats.health })) die();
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

function currentObjective() {
  const age = ageYearsOf(character, clock);
  const day = dayIndex();
  if (needs.hunger < 25) return "Hungry: buy a meal at the store (blue beacon, east).";
  if (needs.thirst < 25) return "Thirsty: buy water at the store (blue beacon, east).";
  if (needs.bladder < 25) return "Bathroom needed: go home (white beacon, where you began).";
  if (needs.energy < 25) return "Exhausted: nap at home (white beacon).";
  if (needs.hygiene < 25) return "Dirty: shower (cyan beacon, south).";
  if (character.moneyCents < 0) return "In debt: work shifts at the workplace (green beacon, east).";
  if (age < 6) return "Childhood: explore the city. School opens at 6.";
  if (age < 18) {
    return schoolOpen(age, day)
      ? "Studying: press E at the school (purple beacon, west) for lessons."
      : "School closed: explore, or return when it opens.";
  }
  if (!character.job) return "Jobless: press E at the workplace (green beacon, east) to work shifts.";
  return "Work pays: press E at the workplace (green beacon, east) to start a shift.";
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
  obitHeir.hidden = !(character.children?.length);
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
  flirtBtn.hidden = age < 18;
  breakupBtn.hidden = character.partner !== dialogNpc.id;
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
  inBarberZone =
    barberPos !== null &&
    Math.hypot(barberPos.x - controls.position.x, barberPos.z - controls.position.z) < 3;
  inHomeZone =
    homePos !== null &&
    Math.hypot(homePos.x - controls.position.x, homePos.z - controls.position.z) < 3;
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
  } else if (inBarberZone) {
    hintEl.textContent = "E — barber shop";
    hintEl.style.display = "block";
  } else if (inHomeZone) {
    hintEl.textContent = "E — enter house";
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
flirtBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  const result = interact(social, dialogNpc.id, "flirt", dayIndex());
  refreshDialog();
  console.log("flirt:", dialogNpc.name, JSON.stringify(result));
});
complimentBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  const result = interact(social, dialogNpc.id, "compliment", dayIndex());
  refreshDialog();
  console.log("compliment:", dialogNpc.name, JSON.stringify(result));
});
fightBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  const result = interact(social, dialogNpc.id, "fight", dayIndex());
  refreshDialog();
  console.log("fight:", dialogNpc.name, JSON.stringify(result));
});
breakupBtn.addEventListener("click", () => {
  if (!dialogNpc) return;
  character.partner = null;
  adjustBond(social, dialogNpc.id, -15);
  console.log("breakup:", dialogNpc.name);
  closeDialog();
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
obitHeir.addEventListener("click", async () => {
  const heir = [...character.children].sort((a, b) => a.bornDay - b.bornDay)[0];
  const estate = character.moneyCents;
  const heirBirth = clock.gameTime - (dayIndex() - heir.bornDay) * DAY_MS;
  character = createCharacter({
    sex: heir.sex,
    race: character.race,
    name: heir.name,
    birthGameTime: heirBirth,
  });
  character.moneyCents = estate;
  Object.assign(needs, createNeeds());
  Object.assign(wardrobe, createWardrobe());
  dead = false;
  await saveCurrentWorld();
  await loadFromWorld(`w${worldSeed}`);
});
// Autosave once per game day so a closed tab loses at most one day.
let lastAutoDay = -1;
function autosaveTick() {
  if (!booted || dead) return;
  const day = dayIndex();
  if (day !== lastAutoDay) {
    lastAutoDay = day;
    saveCurrentWorld();
  }
}

document.getElementById("menu-export").addEventListener("click", () => {
  const blob = serializeWorld({ worldSeed, character, clock, schedule, needs, wardrobe, social });
  const url = URL.createObjectURL(new Blob([JSON.stringify(blob, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `fake-reality-world-${worldSeed}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.getElementById("menu-import").addEventListener("click", () => {
  document.getElementById("import-file").click();
});
document.getElementById("import-file").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const blob = JSON.parse(await file.text());
    deserializeWorld(blob); // reject unsupported versions before storing
    await saveWorld(`w${blob.worldSeed}`, `Imported · seed ${blob.worldSeed}`, blob);
    menu.showMain();
  } catch (err) {
    console.error("import failed:", err);
  }
});

function refreshEditList() {
  wardrobeList.replaceChildren();
  for (const id of wardrobe.owned) {
    const item = itemById(id);
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("span");
    name.textContent = `${item.name} (${item.slot})`;
    const btn = document.createElement("button");
    if (wardrobe.equipped[item.slot] === id) {
      const blocked = (item.slot === "top" || item.slot === "bottom") && !settings.nudity;
      btn.textContent = blocked ? "Remove (nudity off)" : "Remove";
      btn.disabled = blocked;
      btn.addEventListener("click", () => {
        unequipSlot(wardrobe, item.slot);
        refreshEditList();
      });
    } else {
      btn.textContent = "Wear";
      btn.addEventListener("click", () => {
        equipItem(wardrobe, id);
        refreshEditList();
      });
    }
    row.append(name, btn);
    wardrobeList.append(row);
  }
}

function openEdit() {
  editOpen = true;
  wardrobeEl.hidden = false;
  refreshEditList();
}

function closeEdit() {
  editOpen = false;
  wardrobeEl.hidden = true;
  menu.showPause();
}

// Fixture actions inside a building interior (bed, toilet, desk, …).
function handleInteriorAction(id) {
  if (work.isOpen() || school.isOpen() || barber.isOpen() || shower.isOpen()) return;
  if (id === "nap") {
    needs.energy = Math.min(100, needs.energy + 70);
    console.log("nap: energy", needs.energy.toFixed(0));
  } else if (id === "bathroom") {
    needs.bladder = 100;
    console.log("bathroom: bladder emptied");
  } else if (id === "shower") shower.open();
  else if (id === "work") work.open();
  else if (id === "class") school.open();
  else if (id === "cut") barber.open();
}
document.getElementById("wardrobe-close").addEventListener("click", closeEdit);
document.getElementById("menu-help").addEventListener("click", () => {
  helpEl.hidden = !helpEl.hidden;
});

document.getElementById("dlg-close").addEventListener("click", closeDialog);

window.addEventListener("keydown", (e) => {
  if (dead) return;
  if (e.code === "Tab") {
    if (booted && !menu.isOpen()) {
      e.preventDefault();
      phone?.toggle();
    }
    return;
  }
  if (phone?.isOpen()) return;
  if (e.code === "Escape") {
    if (editOpen) {
      closeEdit();
      return;
    }
    if (barber?.isOpen()) {
      if (!barber.workShiftOpen()) barber.close();
      return;
    }
    if (work.isOpen()) {
      work.close();
    } else if (school.isOpen()) {
      school.close();
    } else if (interiors?.isOpen()) {
      interiors.close();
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
  if (e.code === "KeyP") {
    setAutopilot(clock, !clock.autopilot);
    if (!clock.autopilot) {
      autoDest = null;
      controls.clearAutoTarget();
    }
  }
  if (e.code === "KeyE") {
    if (interiors?.isOpen()) return;
    if (barber?.isOpen()) {
      if (!barber.workShiftOpen()) barber.close();
      return;
    }
    if (vehicles?.isDriving()) {
      vehicles.exitVehicle();
      return;
    }
    if (vehicles && !vehicles.isDriving() && !character.license) {
      console.log("no driving license: take the test in the phone (Tab → License)");
    } else if (vehicles?.enterNearest(controls.position)) return;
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
    else if (inWorkZone) {
      interiors.open(character.job?.id === BARBER_JOB.id ? "salon" : "office");
    }
    else if (inSchoolZone) interiors.open("school");
    else if (inBarberZone) interiors.open("salon");
    else if (inHomeZone) interiors.open("house");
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
let dragPrev = null;
window.addEventListener("pointerdown", (e) => {
  if (!editOpen) return;
  dragPrev = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointermove", (e) => {
  if (!editOpen || !dragPrev) return;
  orbit.yaw -= (e.clientX - dragPrev.x) * 0.005;
  orbit.pitch = Math.min(1.2, Math.max(0.05, orbit.pitch + (e.clientY - dragPrev.y) * 0.005));
  dragPrev = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointerup", () => {
  dragPrev = null;
});
window.addEventListener(
  "wheel",
  (e) => {
    if (!editOpen) return;
    e.preventDefault();
    orbit.dist = Math.min(8, Math.max(1.5, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
  },
  { passive: false }
);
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
// Where autopilot walks the Character: unpaid shift, then school, then home.
function autopilotDestination(day) {
  if (character.job && character.job.lastWorkedDay !== day) return workPos;
  const age = ageYearsOf(character, clock);
  if (schoolOpen(age, day) && character.school?.lastDay !== day) return schoolPos;
  return homePos;
}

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
    if (clock.autopilot) {
      const dest = autopilotDestination(day);
      if (autoDest !== dest) {
        autoDest = dest;
        controls.setAutoTarget(dest.x, dest.z);
      }
    } else if (autoDest) {
      autoDest = null;
      controls.clearAutoTarget();
    }

    updateNpcs(dt);
    proxTimer += dt;
    if (proxTimer > 0.25) {
      proxTimer = 0;
      scanProximity();
    }
  }
  if (editOpen && rig) {
    const t = rig.group.position;
    const cp = Math.cos(orbit.pitch);
    camera.position.set(
      t.x + Math.sin(orbit.yaw) * cp * orbit.dist,
      t.y + 1.2 + Math.sin(orbit.pitch) * orbit.dist,
      t.z + Math.cos(orbit.yaw) * cp * orbit.dist
    );
    camera.lookAt(t.x, t.y + 1.2, t.z);
    rig.setLocomotion("idle");
    rig.mixer.update(dt);
  }
  if (booted && rig && !dead) {
    applyWardrobe(rig.group, wardrobe.equipped, skinTone);
    updateBodyDetails(rig.group, {
      sex: character.sex,
      ageYears: ageYearsOf(character, clock),
      nude: isNude(wardrobe),
      tone: skinTone,
    });
  }
  if (booted && !dead) {
    if (interiors?.isOpen()) {
      if (cityGroup) cityGroup.visible = false;
      interiors.update(dt);
      const act = interiors.actionAt(controls.position);
      hintEl.textContent = `${interiors.roomLabel()} — ${act ? `E: ${act.label}` : "Esc: leave"} · WASD to move`;
      hintEl.style.display = "block";
    } else if (cityGroup) {
      cityGroup.visible = true;
    }
  }
  if (booted && !dead) {
    vehicles?.update(dt, {
      position: controls.position,
      onFoot: !vehicles.isDriving(),
    });
    barber?.update(dt);
    if (vehicles.isDriving()) {
      rig.group.visible = false;
      const v = vehicles.drivingVehicle();
      const fx = Math.sin(v.heading);
      const fz = Math.cos(v.heading);
      camera.position.set(v.x - fx * 9, 5.5, v.z - fz * 9);
      camera.lookAt(v.x, 1.6, v.z);
    } else if (rig) {
      rig.group.visible = true;
    }
  }
  if (booted && !dead && !dialogNpc && !uiOpen && !store.isOpen() && !shower.isOpen() && !work.isOpen() && !school.isOpen() && !editOpen && !interiors?.isOpen() && !vehicles.isDriving() && !phone?.isOpen() && !barber?.isOpen())
    controls.update(dt);
  renderer.render(scene, camera);

  if (booted) {
    hudTimer += dt;
    if (hudTimer > 0.2) {
      hudTimer = 0;
      hud.update({ clock, character, needs, age: ageYearsOf(character, clock), objective: currentObjective() });
      autosaveTick();
    }
  }

  requestAnimationFrame(frame);
}
menu.showMain();
requestAnimationFrame(frame);