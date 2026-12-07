// Work: the job board at the workplace and the compressed shift minigame.
// With autopilot on, shifts resolve without the minigame (main.js rollDaily
// pays them); the board and minigame are the manual path. DOM only.

import { JOBS, jobById, canApply, applyJob, shiftPay } from "./jobs.js";
import { createTimingGame } from "./minigame.js";

export function createWork({ character, getAge, getDay }) {
  const board = document.getElementById("work");
  const statusEl = document.getElementById("work-status");
  const listEl = document.getElementById("work-list");
  const startBtn = document.getElementById("work-start");
  document.getElementById("work-close").addEventListener("click", close);

  const game = createTimingGame({
    getSpec: () => ({ rounds: 4, zoneWidth: 20, title: "SHIFT" }),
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
        btn.disabled = !canApply(character, job, getAge());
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
    startBtn.hidden = character.job.lastWorkedDay === getDay();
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