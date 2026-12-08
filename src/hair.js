// Hair — hairstyles, colors, and the barber shop.
//
// The rig in src/controls.js (vendored Quaternius Superhero glTF) stands with
// its feet at the group origin and is ~1.81 m tall; the skull centre sits at
// HEAD_ANCHOR_Y. buildHair() returns a group already positioned at that
// anchor, so applyHair() can add it straight to the rig group. Hair is built
// from Lambert primitives (scene.js convention), assuming the rig faces +Z.
//
// The salon overlay follows the minigame.js pattern: DOM built here, appended
// to document.body, scoped styles injected once. Customer cuts go through
// onPay (the parent deducts and applies the hair via barber.lastRequest);
// the barber WORK mode is a timing game per customer paying onWage, once per
// game day via getDay().

import * as THREE from "three";
import { createTimingGame } from "./minigame.js";

// Y offset (metres) where hair attaches: the skull centre of the rig in
// src/controls.js. Rig origin is at the feet; top of head ≈ 1.81.
export const HEAD_ANCHOR_Y = 1.68;

export const HAIRSTYLES = [
  { id: "bald", name: "Bald", priceCents: 500, colorable: false },
  { id: "buzz", name: "Buzz cut", priceCents: 800, colorable: true },
  { id: "short", name: "Short", priceCents: 1200, colorable: true },
  { id: "afro", name: "Afro", priceCents: 2000, colorable: true },
  { id: "bob", name: "Bob", priceCents: 1800, colorable: true },
  { id: "ponytail", name: "Ponytail", priceCents: 1500, colorable: true },
  { id: "braids", name: "Braids", priceCents: 2200, colorable: true },
  { id: "mohawk", name: "Mohawk", priceCents: 1600, colorable: true },
  { id: "bun", name: "Top bun", priceCents: 1400, colorable: true },
];

export const HAIR_COLORS = [
  { id: "black", name: "Black", hex: 0x14120f },
  { id: "brown", name: "Brown", hex: 0x4a2f1b },
  { id: "blonde", name: "Blonde", hex: 0xd8b25e },
  { id: "red", name: "Red", hex: 0x8a2f1d },
  { id: "gray", name: "Gray", hex: 0x8f8f8f },
  { id: "white", name: "White", hex: 0xe8e4dc },
  { id: "pink", name: "Pink", hex: 0xd66a9e },
  { id: "blue", name: "Blue", hex: 0x3f6fb5 },
];

// Job entry for the parent to merge into the JOBS array in src/jobs.js.
export const BARBER_JOB = {
  id: "barber",
  name: "Barber",
  minAge: 18,
  wageCentsPerCustomer: 1200,
  // Hourly/shift fields so jobs.js shiftPay (autopilot, work minigame) works.
  wageCentsPerHour: 1200,
  shiftHours: 6,
};

const styleById = (id) => HAIRSTYLES.find((s) => s.id === id);
const colorById = (id) => HAIR_COLORS.find((c) => c.id === id);

const R = 0.115; // skull radius of the Superhero rig, metres
const NON_COLORABLE = 0x2a2118; // stubble tone for styles that ignore color

function hairMaterial(style, colorId) {
  const hex = style.colorable ? colorById(colorId)?.hex ?? HAIR_COLORS[1].hex : NON_COLORABLE;
  return new THREE.MeshLambertMaterial({ color: hex });
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

// Top-of-skull cap: a sphere segment from the crown down to thetaLength.
function cap(mat, radius = R * 1.04, thetaLength = Math.PI * 0.55) {
  const geo = new THREE.SphereGeometry(radius, 20, 10, 0, Math.PI * 2, 0, thetaLength);
  return mesh(geo, mat, 0, 0.012, 0);
}

const BUILDERS = {
  // A thin scalp sheen so even "bald" has geometry to render.
  bald: (mat) => [cap(mat, R * 1.01, Math.PI * 0.5)],
  buzz: (mat) => [cap(mat, R * 1.03, Math.PI * 0.58)],
  short: (mat) => [
    cap(mat, R * 1.07, Math.PI * 0.62),
    mesh(new THREE.BoxGeometry(0.02, 0.05, 0.03), mat, R * 0.95, -0.02, 0.02),
    mesh(new THREE.BoxGeometry(0.02, 0.05, 0.03), mat, -R * 0.95, -0.02, 0.02),
  ],
  afro: (mat) => [
    cap(mat, R * 1.05, Math.PI * 0.55),
    mesh(new THREE.SphereGeometry(R * 1.85, 18, 14), mat, 0, 0.05, -0.02),
  ],
  bob: (mat) => [
    cap(mat, R * 1.06, Math.PI * 0.6),
    mesh(new THREE.CylinderGeometry(R * 1.12, R * 1.22, 0.16, 18, 1, true), mat, 0, -0.08, 0),
  ],
  ponytail: (mat) => [
    cap(mat, R * 1.05, Math.PI * 0.58),
    mesh(new THREE.SphereGeometry(0.045, 12, 10), mat, 0, 0.02, -R * 1.15),
    mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.3, 10), mat, 0, -0.14, -R * 1.3),
  ],
  braids: (mat) => {
    const parts = [cap(mat, R * 1.05, Math.PI * 0.58)];
    for (let i = 0; i < 4; i += 1) {
      const x = (i - 1.5) * 0.05;
      parts.push(mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.34, 8), mat, x, -0.16, -R * 0.9));
    }
    return parts;
  },
  mohawk: (mat) => [
    mesh(new THREE.BoxGeometry(0.015, 0.02, R * 2.1), mat, 0, R * 0.95, 0),
    mesh(new THREE.BoxGeometry(0.03, 0.1, R * 1.9), mat, 0, R * 1.05, -0.01),
  ],
  bun: (mat) => [
    cap(mat, R * 1.05, Math.PI * 0.58),
    mesh(new THREE.SphereGeometry(0.055, 12, 10), mat, 0, R * 1.15, -0.02),
  ],
};

// A THREE.Group of hair primitives positioned at the rig's skull anchor.
// Unknown style ids return an empty group.
export function buildHair(styleId, colorId) {
  const group = new THREE.Group();
  group.name = "hair";
  const style = styleById(styleId);
  if (!style) return group;
  const mat = hairMaterial(style, colorId);
  for (const part of BUILDERS[style.id](mat)) group.add(part);
  group.position.set(0, HEAD_ANCHOR_Y, 0);
  return group;
}

function disposeHair(group) {
  group.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
}

// Replace any existing hair on the rig with the requested style/color.
// Returns the new hair group.
export function applyHair(rigGroup, styleId, colorId) {
  clearHair(rigGroup);
  const hair = buildHair(styleId, colorId);
  rigGroup.add(hair);
  rigGroup.userData.hair = hair;
  return hair;
}

export function clearHair(rigGroup) {
  const hair = rigGroup.userData.hair;
  if (!hair) return;
  rigGroup.remove(hair);
  disposeHair(hair);
  rigGroup.userData.hair = null;
}

// ---------------------------------------------------------------------------
// Barber shop
// ---------------------------------------------------------------------------

const CUSTOMERS_PER_SHIFT = 4;
const SPAWN_GAP = 4; // seconds between customer arrivals
const PATIENCE = 12; // seconds a customer waits before leaving
const GOOD_CUT = 0.5; // timing-game quality that satisfies a customer
const CUSTOMER_NAMES = ["Ada", "Bo", "Cid", "Dee", "Eli", "Fay", "Gus", "Hana"];

const money = (cents) => `$${(cents / 100).toFixed(2)}`;

let stylesInjected = false;
function injectStyles() {
  if (stylesInjected) return;
  stylesInjected = true;
  const style = document.createElement("style");
  style.textContent = `
    .salon .row button { width: auto; margin: 0; }
    .salon select { font: 14px monospace; color: #fff; background: #222; border: 1px solid #555; border-radius: 4px; padding: 4px; }
  `;
  document.head.append(style);
}

export function createBarber({ character, city, getDay, onPay, onWage }) {
  injectStyles();

  const root = document.createElement("div");
  root.className = "overlay salon";
  root.hidden = true;
  const panel = document.createElement("div");
  panel.className = "panel";
  const title = document.createElement("h1");
  title.textContent = "BARBER SHOP";
  const status = document.createElement("p");
  status.className = "text";

  // Customer section: pick a color, then pay for a style.
  const colorRow = document.createElement("div");
  colorRow.className = "row";
  const colorLabel = document.createElement("span");
  colorLabel.textContent = "Color:";
  const colorSelect = document.createElement("select");
  for (const c of HAIR_COLORS) {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = c.name;
    colorSelect.append(opt);
  }
  colorSelect.value = HAIR_COLORS[0].id;
  colorRow.append(colorLabel, colorSelect);

  const styleList = document.createElement("div");
  for (const s of HAIRSTYLES) {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("span");
    label.textContent = `${s.name} — ${money(s.priceCents)}`;
    const btn = document.createElement("button");
    btn.textContent = "Cut";
    btn.addEventListener("click", () => cutHair(s.id));
    row.append(label, btn);
    styleList.append(row);
  }

  const workBtn = document.createElement("button");
  workBtn.textContent = "Work a shift";
  workBtn.addEventListener("click", startShift);

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Leave";
  closeBtn.addEventListener("click", close);

  const boardSec = document.createElement("div");
  boardSec.append(colorRow, styleList, workBtn);

  // Shift section: customers arrive; cut each before they lose patience.
  const shiftInfo = document.createElement("p");
  shiftInfo.className = "text";
  const queueEl = document.createElement("p");
  queueEl.className = "text";
  const cutBtn = document.createElement("button");
  cutBtn.textContent = "Cut next customer";
  cutBtn.addEventListener("click", cutNext);
  const quitBtn = document.createElement("button");
  quitBtn.textContent = "End shift";
  quitBtn.addEventListener("click", endShift);
  const shiftSec = document.createElement("div");
  shiftSec.hidden = true;
  shiftSec.append(shiftInfo, queueEl, cutBtn, quitBtn);

  panel.append(title, status, boardSec, shiftSec);
  root.append(panel);
  document.body.append(root);

  // What the parent should apply after onPay succeeds (see final notes).
  let lastRequest = null;

  let workedDay = -1; // the day a barber shift was last run
  let shift = null; // { resolved, served, lost, waiting: [], nextIn }
  let cutting = null; // customer currently in the timing game
  let gameSpec = { rounds: 1, zoneWidth: 16, title: "CUT" };

  const game = createTimingGame({
    getSpec: () => gameSpec,
    onDone: (quality) => {
      if (!cutting || !shift) return;
      if (quality >= GOOD_CUT) {
        shift.served += 1;
        onWage(Math.round(BARBER_JOB.wageCentsPerCustomer * quality));
      } else {
        shift.lost += 1;
      }
      shift.resolved += 1;
      cutting = null;
      afterCustomer();
    },
  });

  function setStatus(text) {
    status.textContent = text;
  }

  function cutHair(styleId) {
    const style = styleById(styleId);
    if (!style) return;
    lastRequest = { styleId: style.id, colorId: style.colorable ? colorSelect.value : null };
    if (!onPay(style.priceCents)) {
      setStatus(`Not enough money for a ${style.name.toLowerCase()} (${money(style.priceCents)}).`);
      return;
    }
    setStatus(`Fresh ${style.name.toLowerCase()} — looking sharp.`);
  }

  function startShift() {
    if (character.job?.id !== BARBER_JOB.id) {
      setStatus("You need the barber job first — apply at the workplace.");
      return;
    }
    if (workedDay === getDay()) {
      setStatus("You already worked a shift today.");
      return;
    }
    workedDay = getDay();
    shift = { resolved: 0, served: 0, lost: 0, waiting: [], nextIn: 1.5 };
    boardSec.hidden = true;
    shiftSec.hidden = false;
    setStatus("A shift at the chair. Cut each customer before they walk.");
    refreshShift();
  }

  function refreshShift() {
    if (!shift) return;
    shiftInfo.textContent = `Served ${shift.served} · lost ${shift.lost} · of ${CUSTOMERS_PER_SHIFT}`;
    queueEl.textContent = shift.waiting.length
      ? shift.waiting.map((c) => `${c.name} (${Math.ceil(c.patience)}s)`).join(", ")
      : "No customers waiting.";
    cutBtn.disabled = !shift.waiting.length || game.isOpen();
  }

  function cutNext() {
    if (!shift || game.isOpen() || !shift.waiting.length) return;
    cutting = shift.waiting.shift();
    gameSpec = { rounds: 1, zoneWidth: 16, title: `CUT: ${cutting.name.toUpperCase()}` };
    game.open();
  }

  function afterCustomer() {
    refreshShift();
    if (shift.resolved >= CUSTOMERS_PER_SHIFT) endShift();
  }

  function endShift() {
    const summary = shift
      ? `Shift over — served ${shift.served}, lost ${shift.lost}.`
      : "Shift ended.";
    shift = null;
    cutting = null;
    shiftSec.hidden = true;
    boardSec.hidden = false;
    setStatus(summary);
  }

  function open() {
    boardSec.hidden = false;
    shiftSec.hidden = true;
    setStatus(`Haircuts from ${money(HAIRSTYLES[0].priceCents)}. Barber shifts pay ${money(BARBER_JOB.wageCentsPerCustomer)} per customer.`);
    root.hidden = false;
  }

  function close() {
    game.cancel();
    shift = null;
    cutting = null;
    root.hidden = true;
  }

  // Frame-loop call: advances arrivals and patience while a shift runs.
  function update(dt) {
    if (!shift || game.isOpen()) return;
    const pending = CUSTOMERS_PER_SHIFT - shift.resolved;
    if (shift.waiting.length < pending) {
      shift.nextIn -= dt;
      if (shift.nextIn <= 0) {
        shift.waiting.push({
          name: CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)],
          patience: PATIENCE,
        });
        shift.nextIn = SPAWN_GAP;
      }
    }
    let lostNow = 0;
    shift.waiting = shift.waiting.filter((c) => {
      c.patience -= dt;
      if (c.patience > 0) return true;
      lostNow += 1;
      return false;
    });
    if (lostNow) {
      shift.lost += lostNow;
      shift.resolved += lostNow;
    }
    refreshShift();
    if (shift.resolved >= CUSTOMERS_PER_SHIFT) endShift();
  }

  return {
    open,
    close,
    isOpen: () => !root.hidden,
    update,
    // True while the barber timing game is open (Escape/E belong to it).
    workShiftOpen: () => game.isOpen(),
    // The style/color the parent should apply after onPay succeeds.
    get lastRequest() {
      return lastRequest;
    },
  };
}