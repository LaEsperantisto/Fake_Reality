// Main/pause menu and settings panel. DOM only: it never touches the clock
// or the simulation — main.js decides what a click means.
//
// - Main mode: shown at boot over the idle world; "New World" starts it.
// - Pause mode: shown on Escape; "Resume" restarts the World Clock.
// - Settings: the halt-on categories Autopilot stops for. UNSKIPPABLE
//   categories are always Major (glossary: "Major Event"), so their boxes
//   are checked and locked.

import { CATEGORIES, UNSKIPPABLE } from "./events.js";

export function createMenu({ settings, onNewWorld, onResume }) {
  const root = document.getElementById("menu");
  const title = document.getElementById("menu-title");
  const startBtn = document.getElementById("menu-start");
  const settingsBtn = document.getElementById("menu-settings");
  const panel = document.getElementById("settings-panel");
  const haltList = document.getElementById("halt-list");
  let mode = null;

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

  settingsBtn.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
  });
  startBtn.addEventListener("click", () => {
    if (mode === "main") onNewWorld();
    else onResume();
    hide();
  });

  function show(next) {
    mode = next;
    title.textContent = next === "main" ? "FAKE REALITY" : "PAUSED";
    startBtn.textContent = next === "main" ? "New World" : "Resume";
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