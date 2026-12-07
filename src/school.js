// School: lessons on school days and an exam each Friday, at the school
// zone. The quality of each becomes a grade; the running grade point
// average gates the office-clerk job (jobs.js). DOM only.

import { createTimingGame } from "./minigame.js";

export const SCHOOL_MIN_AGE = 6;
export const SCHOOL_MAX_AGE = 18;

// The world epoch (2000-01-01) is a Saturday; school runs Mon–Fri and the
// exam falls on Friday.
export const isSchoolDay = (day) => {
  const dow = (6 + day) % 7;
  return dow >= 1 && dow <= 5;
};
export const isExamDay = (day) => (6 + day) % 7 === 5;
export const schoolOpen = (age, day) =>
  age >= SCHOOL_MIN_AGE && age <= SCHOOL_MAX_AGE && isSchoolDay(day);

const emptySchool = () => ({ gpa: null, lessons: 0, exams: 0, lastDay: -1, recent: [] });

// Fold one grade into the running average; keeps only the last 10 entries.
export function recordGrade(character, kind, quality, day) {
  const s = (character.school ??= emptySchool());
  const count = s.lessons + s.exams;
  s.gpa = s.gpa === null ? quality : (s.gpa * count + quality) / (count + 1);
  if (kind === "exam") s.exams += 1;
  else s.lessons += 1;
  s.lastDay = day;
  s.recent.push({ day, kind, quality });
  if (s.recent.length > 10) s.recent.shift();
}

export function createSchool({ character, getAge, getDay }) {
  const board = document.getElementById("school");
  const statusEl = document.getElementById("school-status");
  const listEl = document.getElementById("school-list");
  const attendBtn = document.getElementById("school-attend");
  document.getElementById("school-close").addEventListener("click", close);

  const game = createTimingGame({
    getSpec: () =>
      isExamDay(getDay())
        ? { rounds: 6, zoneWidth: 14, title: "EXAM" }
        : { rounds: 4, zoneWidth: 20, title: "LESSON" },
    onDone: (quality) => {
      const kind = isExamDay(getDay()) ? "exam" : "lesson";
      recordGrade(character, kind, quality, getDay());
      console.log("school:", kind, "quality", quality.toFixed(2));
    },
  });

  attendBtn.addEventListener("click", () => {
    board.hidden = true;
    game.open();
  });

  function refresh() {
    const age = getAge();
    listEl.replaceChildren();
    if (age < SCHOOL_MIN_AGE || age > SCHOOL_MAX_AGE) {
      statusEl.textContent = `School runs from age ${SCHOOL_MIN_AGE} to ${SCHOOL_MAX_AGE}; the Character is ${Math.floor(age)}.`;
      attendBtn.hidden = true;
      return;
    }
    const s = character.school;
    statusEl.textContent = s
      ? `GPA ${s.gpa.toFixed(2)} — ${s.lessons} ${s.lessons === 1 ? "lesson" : "lessons"}, ${s.exams} ${s.exams === 1 ? "exam" : "exams"}`
      : "No grades yet.";
    const today = getDay();
    attendBtn.hidden = !isSchoolDay(today) || character.school?.lastDay === today;
    attendBtn.textContent = isExamDay(today) ? "Sit exam" : "Attend lesson";
    for (const g of s?.recent ?? []) {
      const row = document.createElement("div");
      row.className = "row";
      const name = document.createElement("span");
      name.textContent = `Day ${g.day} — ${g.kind} ${g.quality.toFixed(2)}`;
      row.append(name);
      listEl.append(row);
    }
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
    isLessonOpen: () => game.isOpen(),
  };
}