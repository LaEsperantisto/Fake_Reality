// Main/pause menu, character creation, and settings panel. DOM only: it
// never touches the clock or the simulation — main.js decides what a click
// means.
//
// - Main mode: shown at boot over the idle world; "New World" opens creation.
// - Create mode: sex, race and world seed; "Begin" builds the World.
// - Pause mode: shown on Escape; "Resume" restarts the World Clock.
// - Settings: the halt-on categories Autopilot stops for. UNSKIPPABLE
//   categories are always Major (glossary: "Major Event"), so their boxes
//   are checked and locked.

import { CATEGORIES, UNSKIPPABLE } from "./events.js";
import { RACES, SEXES } from "./character.js";
import { HAIRSTYLES } from "./hair.js";

export function createMenu({ settings, defaults, onBegin, onResume, onNudity, onSave, getWorlds, onLoadWorld, onDeleteWorld, onEditCharacter, hasWorld }) {
  const root = document.getElementById("menu");
  const title = document.getElementById("menu-title");
  const startBtn = document.getElementById("menu-start");
  const settingsBtn = document.getElementById("menu-settings");
  const panel = document.getElementById("settings-panel");
  const haltList = document.getElementById("halt-list");
  const createForm = document.getElementById("create-form");
  const raceSel = document.getElementById("create-race");
  const seedInput = document.getElementById("create-seed");
  const ageInput = document.getElementById("create-age");
  const hairSel = document.getElementById("create-hair");
  const saveBtn = document.getElementById("menu-save");
  const worldsEl = document.getElementById("worlds");
  const editBtn = document.getElementById("menu-edit");
  const exportBtn = document.getElementById("menu-export");
  const importBtn = document.getElementById("menu-import");
  let mode = null;

  for (const race of RACES) {
    const opt = document.createElement("option");
    opt.value = race;
    opt.textContent = race.replaceAll("_", " ");
    raceSel.append(opt);
  }
  for (const h of HAIRSTYLES) {
    const opt = document.createElement("option");
    opt.value = h.id;
    opt.textContent = `${h.name} (${(h.priceCents / 100).toFixed(0)})`;
    hairSel.append(opt);
  }
  const sexBox = document.getElementById("create-sex");
  for (const sex of SEXES) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "create-sex";
    radio.value = sex;
    radio.checked = sex === (defaults?.sex ?? "female");
    label.append(radio, document.createTextNode(" " + sex));
    sexBox.append(label);
  }
  if (defaults?.race) raceSel.value = defaults.race;
  if (defaults?.seed) seedInput.value = String(defaults.seed);

  for (const kind of CATEGORIES) {
    const locked = UNSKIPPABLE.includes(kind);
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = locked || settings.haltOn.includes(kind);
    cb.disabled = locked;
    cb.addEventListener("change", () => {
      const i = settings.haltOn.indexOf(kind);
      if (cb.checked && i === -1) settings.haltOn.push(kind);
      if (!cb.checked && i !== -1) settings.haltOn.splice(i, 1);
    });
    const text = document.createTextNode(" " + kind.replaceAll("_", " "));
    label.append(cb, text);
    haltList.append(label);
  }

  const nudityCb = document.getElementById("settings-nudity");
  function refreshNudity() {
    nudityCb.checked = settings.nudity;
  }
  nudityCb.addEventListener("change", () => {
    settings.nudity = nudityCb.checked;
    if (onNudity) onNudity(nudityCb.checked);
  });

  settingsBtn.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) refreshNudity();
  });

  startBtn.addEventListener("click", () => {
    if (mode === "main") {
      show("create");
      return;
    }
    if (mode === "create") {
      const choice = {
        sex: createForm.querySelector('input[name="create-sex"]:checked').value,
        race: raceSel.value,
        seed: Number.parseInt(seedInput.value, 10) || 12345,
        age: Number.parseInt(ageInput.value, 10) || 0,
        hair: hairSel.value,
      };
      hide();
      onBegin(choice);
      return;
    }
    onResume();
  });

  saveBtn.addEventListener("click", () => onSave());
  editBtn.addEventListener("click", () => {
    hide();
    onEditCharacter();
  });

  let renderSeq = 0;
  async function renderWorlds() {
    const seq = ++renderSeq;
    const worlds = (await getWorlds?.()) ?? [];
    if (seq !== renderSeq) return; // a newer render won the race
    worldsEl.replaceChildren();
    for (const w of worlds) {
      const row = document.createElement("div");
      const load = document.createElement("button");
      load.textContent = `Continue: ${w.label}`;
      load.addEventListener("click", () => {
        hide();
        onLoadWorld(w.id);
      });
      const del = document.createElement("button");
      del.textContent = "Delete";
      del.addEventListener("click", async () => {
        await onDeleteWorld(w.id);
        renderWorlds();
      });
      row.append(load, del);
      worldsEl.append(row);
    }
  }

  function show(next) {
    mode = next;
    title.textContent =
      next === "main" ? "FAKE REALITY" : next === "create" ? "NEW WORLD" : "PAUSED";
    startBtn.textContent = next === "create" ? "Begin" : next === "main" ? "New World" : "Resume";
    saveBtn.hidden = next !== "pause";
    editBtn.hidden = next !== "pause";
    exportBtn.hidden = next !== "pause" || !hasWorld?.();
    importBtn.hidden = next !== "main";
    worldsEl.hidden = next !== "main";
    renderWorlds();
    createForm.hidden = next !== "create";
    root.hidden = false;
  }
  function hide() {
    mode = null;
    root.hidden = true;
  }

  return {
    showMain: () => show("main"),
    showPause: () => show("pause"),
    hide,
    isOpen: () => mode !== null,
    mode: () => mode,
  };
}