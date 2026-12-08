// Phone overlay — a pocket device with five tabs: Work, Dating, Services,
// License and Contacts. The overlay DOM is built here (same pattern as
// minigame.js) so it can coexist with the other panels without id
// collisions. Pure helpers (age, job eligibility, distance, quiz grading)
// are exported so the logic is testable without a DOM.
//
// The parent owns the world side: it binds the Tab key to toggle(), polls
// isOpen() to freeze its own input, and supplies the callbacks onDate /
// onBeacon plus the NPC and salon lookups.

import { JOBS, canApply, applyJob, jobById } from "./jobs.js";
import { canDate } from "./family.js";
import { poisOfKind } from "./city.js";

const DAY_MS = 86_400_000;
const YEAR_MS = 365.2425 * DAY_MS;

const TABS = ["Work", "Dating", "Services", "License", "Contacts"];

// Age at the start of `dayIndex`, derived the same way main.js derives
// dayIndex from the clock (dayIndex = floor(gameTime / DAY_MS)).
export function ageOf(character, dayIndex) {
  return (dayIndex * DAY_MS - character.birthGameTime) / YEAR_MS;
}

// Every job with its eligibility flag for the given age.
export function jobRows(character, age) {
  return JOBS.map((job) => ({ job, eligible: canApply(character, job, age) }));
}

// Straight-line distance in metres between two { x, z } points.
export function distanceMeters(from, to) {
  return Math.hypot(to.x - from.x, to.z - from.z);
}

// The driving-license test. All three answers must be correct.
export const LICENSE_QUIZ = [
  {
    question: "What does a red traffic light mean?",
    options: ["Stop", "Go", "Slow down and proceed"],
    answer: 0,
  },
  {
    question: "How many wheels does a standard car have?",
    options: ["Three", "Four", "Six"],
    answer: 1,
  },
  {
    question: "A solid white line along the road marks the…",
    options: ["Centre of the road", "Pedestrian crossing", "Edge of the roadway"],
    answer: 2,
  },
];

// true only when every answer matches the quiz key.
export function quizPassed(answers) {
  return (
    answers.length === LICENSE_QUIZ.length &&
    answers.every((pick, i) => pick === LICENSE_QUIZ[i].answer)
  );
}

const money = (cents) => `$${(cents / 100).toFixed(2)}`;

export function createPhone({
  character,
  city,
  dayIndex,
  getNpcs,
  getSalonPos,
  onDate,
  onBeacon,
  getPosition, // optional: () => { x, z } — the player's position for distance
}) {
  const root = document.createElement("div");
  root.className = "overlay";
  root.hidden = true;
  const panel = document.createElement("div");
  panel.className = "panel phone";
  const title = document.createElement("h1");
  title.textContent = "PHONE";
  const tabBar = document.createElement("div");
  tabBar.className = "ptabs";
  const content = document.createElement("div");
  content.className = "pbody";
  panel.append(title, tabBar, content);
  root.append(panel);
  document.body.append(root);

  const style = document.createElement("style");
  style.textContent = `
    .phone .ptabs { display: flex; gap: 4px; margin-bottom: 12px; }
    .phone .ptabs button { flex: 1; width: auto; margin: 0; padding: 6px 4px; }
    .phone .ptabs button.active { background: #2a4a66; border-color: #4a7aa6; }
    .phone .pbody { min-width: 320px; max-width: 420px; }
    .phone .subtle { color: #999; }
  `;
  document.head.append(style);

  let active = "Work";
  // License quiz state, rebuilt whenever the License tab is entered.
  let quiz = null;

  const tabButtons = {};
  for (const name of TABS) {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.addEventListener("click", () => {
      active = name;
      quiz = null;
      render();
    });
    tabBar.append(btn);
    tabButtons[name] = btn;
  }

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close (Esc)";
  closeBtn.addEventListener("click", close);

  function open() {
    root.hidden = false;
    render();
  }

  function close() {
    root.hidden = true;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function row(...children) {
    const div = el("div", "row");
    div.append(...children);
    return div;
  }

  function renderWork() {
    const age = ageOf(character, dayIndex);
    const current = character.job ? jobById(character.job.id) : null;
    content.append(
      el("p", "text", current ? `Current job: ${current.name}` : "Unemployed")
    );
    for (const { job, eligible } of jobRows(character, age)) {
      const applied = character.job?.id === job.id;
      const apply = el("button", null, applied ? "Hired" : "Apply");
      apply.disabled = applied || !eligible;
      apply.addEventListener("click", () => {
        applyJob(character, job.id, dayIndex);
        render();
      });
      content.append(
        row(
          el("span", null, `${job.name} — ${money(job.wageCentsPerHour)}/h`),
          eligible
            ? apply
            : el("span", "subtle", `needs age ${job.minAge}`)
        )
      );
    }
  }

  function renderDating() {
    const age = ageOf(character, dayIndex);
    const npcs = (getNpcs?.() ?? []).filter((npc) => canDate(character, npc, npc.age));
    if (!npcs.length) {
      content.append(el("p", "text", "No one you can date right now."));
      return;
    }
    for (const npc of npcs) {
      const date = el("button", null, "Date");
      date.addEventListener("click", () => {
        onDate?.(npc.id);
        close();
      });
      content.append(row(el("span", null, `${npc.name} (bond ${npc.bond})`), date));
    }
  }

  // The parent-injected salon takes priority; without it, fall back to the
  // nearest "salon" building in the city layout.
  function salonInfo() {
    if (getSalonPos) return getSalonPos() ?? null;
    if (!city) return null;
    const from = getPosition?.() ?? { x: 0, z: 0 };
    const b = poisOfKind(city, "salon", from.x, from.z)[0];
    if (!b) return null;
    return { x: b.x + b.w / 2, z: b.z + b.d / 2, name: "Salon" };
  }

  function renderServices() {
    const salon = salonInfo();
    if (!salon) {
      content.append(el("p", "text", "No salon in this city."));
      return;
    }
    let distanceText;
    if (typeof salon.dist === "number") {
      distanceText = `${Math.round(salon.dist)} m`;
    } else if (getPosition) {
      distanceText = `${Math.round(distanceMeters(getPosition(), salon))} m`;
    } else {
      distanceText = "distance unknown";
    }
    const beacon = el("button", null, "Set beacon");
    beacon.addEventListener("click", () => onBeacon?.(salon.x, salon.z));
    content.append(
      row(
        el("span", null, `${salon.name ?? "Salon"} — ${distanceText}`),
        beacon
      )
    );
  }

  function startQuiz() {
    quiz = { round: 0, answers: [] };
    renderLicense();
  }

  function answerQuiz(pick) {
    quiz.answers.push(pick);
    const done = quiz.answers.length;
    if (pick !== LICENSE_QUIZ[done - 1].answer) {
      quiz = null;
      renderLicense("Wrong answer — study up and try again.");
      return;
    }
    if (done < LICENSE_QUIZ.length) {
      quiz.round = done;
      renderLicense();
      return;
    }
    const answers = quiz.answers;
    quiz = null;
    if (quizPassed(answers)) {
      character.license = true;
      renderLicense("Passed — your license is ready.");
    } else {
      renderLicense("Wrong answer — study up and try again.");
    }
  }

  function renderLicense(message) {
    const licensed = Boolean(character.license);
    content.append(
      el("p", "text", licensed ? "License: held" : "License: none")
    );
    if (message) content.append(el("p", "text", message));
    if (licensed) return;
    if (!quiz) {
      const take = el("button", null, "Take test");
      take.addEventListener("click", startQuiz);
      content.append(take);
      return;
    }
    const item = LICENSE_QUIZ[quiz.round];
    content.append(el("p", "text", `Q${quiz.round + 1}/3: ${item.question}`));
    item.options.forEach((option, i) => {
      const btn = el("button", null, option);
      btn.addEventListener("click", () => answerQuiz(i));
      content.append(btn);
    });
  }

  function npcName(id, fallback) {
    const npc = (getNpcs?.() ?? []).find((n) => n.id === id);
    return npc?.name ?? fallback;
  }

  function renderContacts() {
    const spouse = character.spouse;
    const partner = character.partner;
    const children = character.children ?? [];
    if (!spouse && !partner && !children.length) {
      content.append(el("p", "text", "No family contacts."));
      return;
    }
    if (spouse) {
      content.append(
        row(el("span", null, `Spouse: ${npcName(spouse.npcId, "Unknown")}`))
      );
    }
    if (partner && partner !== spouse?.npcId) {
      content.append(row(el("span", null, `Partner: ${npcName(partner, "Unknown")}`)));
    }
    for (const child of children) {
      content.append(row(el("span", null, `Child: ${child.name ?? "Unknown"}`)));
    }
  }

  function render() {
    for (const [name, btn] of Object.entries(tabButtons)) {
      btn.classList.toggle("active", name === active);
    }
    content.textContent = "";
    if (active === "Work") renderWork();
    else if (active === "Dating") renderDating();
    else if (active === "Services") renderServices();
    else if (active === "License") renderLicense();
    else renderContacts();
    content.append(closeBtn);
  }

  window.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.code === "Escape") close();
  });

  return { open, close, isOpen: () => !root.hidden, toggle: () => (root.hidden ? open() : close()) };
}