// HUD — the player-facing status strip: World Clock date and time, the
// Character's age and money, and the five Needs as bars. DOM only; the
// frame loop feeds it a few times a second.
//
// Bar colors follow satisfaction: calm blue while healthy, warning amber
// below 40, error red below 15 — the same thresholds the Needs module
// treats as neglected pressure.

import { gameDate } from "./clock.js";

const NEED_LABELS = {
  hunger: "hunger",
  thirst: "thirst",
  hygiene: "hygiene",
  energy: "energy",
  bladder: "bladder",
};

const money = (cents) =>
  `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toFixed(2)}`;

const barColor = (v) => (v < 15 ? "#d95757" : v < 40 ? "#d9a441" : "#7fb4ff");

export function createHud(needKeys) {
  const root = document.getElementById("hud");

  const clockLine = document.createElement("div");
  clockLine.className = "line";
  const lifeLine = document.createElement("div");
  lifeLine.className = "line";
  root.append(clockLine, lifeLine);
  const objLine = document.createElement("div");
  objLine.className = "line obj";
  root.append(objLine);

  const bars = {};
  for (const key of needKeys) {
    const row = document.createElement("div");
    row.className = "need";
    const lbl = document.createElement("span");
    lbl.className = "lbl";
    lbl.textContent = NEED_LABELS[key];
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("div");
    fill.className = "fill";
    bar.append(fill);
    const val = document.createElement("span");
    val.className = "val";
    row.append(lbl, bar, val);
    root.append(row);
    bars[key] = { fill, val };
  }

  function update({ clock, character, needs, age, objective }) {
    const date = gameDate(clock);
    const iso = date.toISOString();
    clockLine.textContent = `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC` +
      (clock.autopilot ? "  [autopilot]" : clock.running ? "" : "  [paused]");
    lifeLine.textContent = `Age ${age.toFixed(1)}  ${money(character.moneyCents)}`;
    objLine.textContent = objective ?? "";
    for (const key of needKeys) {
      const v = needs[key];
      bars[key].fill.style.width = `${v}%`;
      bars[key].fill.style.background = barColor(v);
      bars[key].val.textContent = v.toFixed(0);
    }
  }

  return { update };
}