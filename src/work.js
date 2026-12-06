// Work: the job board at the workplace and the compressed shift minigame.
// With autopilot on, shifts resolve without the minigame (main.js rollDaily
// pays them); the board and minigame are the manual path. DOM only.

import { JOBS, jobById, applyJob, shiftPay } from "./jobs.js";
import { ageYearsOf } from "./character.js";

const ROUNDS = 4;
const ZONE_WIDTH = 20;

// One compressed shift: a marker sweeps a track and the player locks it in
// the green zone; quality is the share of locked rounds that hit.
function createShiftGame({ onDone }) {
  const root = document.getElementById("shift");
  const marker = document.getElementById("shift-marker");
  const zone = document.getElementById("shift-zone");
  const info = document.getElementById("shift-info");
  let pos = 0;
  let dir = 1;
  let zoneStart = 40;
  let round = 0;
  let hits = 0;
  let timer = null;

  function open() {
    pos = 0;
    dir = 1;
    round = 0;
    hits = 0;
    moveZone();
    info.textContent = `Lock the marker in the green zone (1/${ROUNDS})`;
    root.hidden = false;
    timer = setInterval(() => {
      pos += dir * 1.6;
      if (pos >= 100) {
        pos = 100;
        dir = -1;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      marker.style.left = `${pos}%`;
    }, 16);
  }

  function moveZone() {
    zoneStart = 5 + Math.floor(Math.random() * (100 - ZONE_WIDTH - 10));
    zone.style.left = `${zoneStart}%`;
    zone.style.width = `${ZONE_WIDTH}%`;
  }

  function lock() {
    if (root.hidden) return;
    if (pos >= zoneStart && pos <= zoneStart + ZONE_WIDTH) hits += 1;
    round += 1;
    if (round >= ROUNDS) {
      finish();
      return;
    }
    moveZone();
    info.textContent = `Lock the marker in the green zone (${round + 1}/${ROUNDS})`;
  }

  function finish() {
    clearInterval(timer);
    timer = null;
    root.hidden = true;
    onDone(hits / ROUNDS);
  }

  function cancel() {
    clearInterval(timer);
    timer = null;
    root.hidden = true;
  }

  window.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.code === "KeyE" || e.code === "Space") lock();
  });

  return { open, cancel, isOpen: () => !root.hidden };
}

export function createWork({ character, getAge, getDay }) {
  const board = document.getElementById("work");
  const statusEl = document.getElementById("work-status");
  const listEl = document.getElementById("work-list");
  const startBtn = document.getElementById("work-start");
  document.getElementById("work-close").addEventListener("click", close);

  const game = createShiftGame({
    onDone: (quality) => {
      const pay = shiftPay(character, quality, getDay());
      console.log("shift worked: quality", quality, "paid $", (pay / 100).toFixed(2));
    },
  });

  startBtn.addEventListener("click", () => {
    board.hidden = true;
    game.open();
  });

  function refresh() {
    listEl.replaceChildren();
    if (!character.job) {
      statusEl.textContent = "Unemployed";
      startBtn.hidden = true;
      for (const job of JOBS) {
        const row = document.createElement("div");
        row.className = "row";
        const name = document.createElement("span");
        name.textContent = `${job.name} — $${(job.wageCentsPerHour / 100).toFixed(2)}/h, ${job.shiftHours}h`;
        const btn = document.createElement("button");
        btn.textContent = "Apply";
        btn.disabled = getAge() < job.minAge;
        btn.addEventListener("click", () => {
          applyJob(character, job.id, getDay());
          refresh();
        });
        row.append(name, btn);
        listEl.append(row);
      }
      return;
    }
    const job = jobById(character.job.id);
    statusEl.textContent = `${job.name} — $${(job.wageCentsPerHour / 100).toFixed(2)}/h, ${job.shiftHours}h shift`;
    const worked = character.job.lastWorkedDay === getDay();
    startBtn.hidden = worked;
    startBtn.textContent = "Start shift";
  }

  function open() {
    refresh();
    board.hidden = false;
  }
  function close() {
    game.cancel();
    board.hidden = true;
  }

  return {
    open,
    close,
    isOpen: () => !board.hidden || game.isOpen(),
    isShiftOpen: () => game.isOpen(),
  };
}