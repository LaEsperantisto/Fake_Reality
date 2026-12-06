// Life Events and Major Events — semantics fixed by GLOSSARY.md
// ("Life Event", "Major Event", "Autopilot") and
// docs/adr/0002-world-clock-real-time-freeze-autopilot.md.
//
// A Life Event is a scheduled occurrence tied to the World Clock; it fires on
// its date no matter where the Character is. A Major Event is the set that
// halts Autopilot and returns control: the player-configurable categories
// (settings.haltOn) UNION the unskippable list (the Character's life cannot
// skip past them: death, health crises, arrests, menarche).
//
// The scheduler is one-shot and ordered: the game loop asks for events due
// inside each clock tick's crossed interval { from, to }. Recurring events
// (birthdays) and event CONTENT (which kinds exist, what they do) arrive with
// the life-course phases; this module is the mechanism plus the first real
// schedule: menarche, seeded at creation.
//
// Pure module: no DOM.

import { YEAR_MS } from "./clock.js";

// Always halt Autopilot; settings cannot remove them.
export const UNSKIPPABLE = ["death", "health_crisis", "arrest", "menarche"];

// Kinds a player can configure to halt Autopilot (settings.haltOn).
export const CATEGORIES = [
  "menarche",
  "menopause",
  "pregnancy",
  "birth",
  "graduation",
  "job_offer",
  "marriage",
  "divorce",
  "death",
  "health_crisis",
  "arrest",
  "police_stop",
];

// Menarche age window: medical range is roughly 10-15; the brief said
// "10-14 (or whatever the age range is)".
const MENARCHE_AGE_MIN = 10;
const MENARCHE_AGE_MAX = 15;

export function createSchedule() {
  return { events: [] };
}

// Add a one-shot event. Kinds outside CATEGORIES are rejected: the config UI
// and halt logic iterate the same closed set.
export function scheduleEvent(schedule, { kind, atGameTime, data = {} }) {
  if (!CATEGORIES.includes(kind)) throw new Error(`unknown event kind: ${kind}`);
  if (!(atGameTime >= 0)) throw new Error("atGameTime must be >= 0");
  schedule.events.push({ kind, atGameTime, data });
  schedule.events.sort((a, b) => a.atGameTime - b.atGameTime);
  return schedule.events[schedule.events.length - 1];
}

// Events due inside a clock interval, half-open: (from, to]. An event exactly
// at `from` already fired on the previous tick and is not repeated.
export function dueEvents(schedule, from, to) {
  return schedule.events.filter((e) => e.atGameTime > from && e.atGameTime <= to);
}

// A Major Event halts Autopilot: unskippable kinds always, other kinds only
// when the player's settings list them in haltOn.
export function isMajorEvent(event, settings) {
  return UNSKIPPABLE.includes(event.kind) || settings.haltOn.includes(event.kind);
}

export function defaultSettings() {
  return { haltOn: [...CATEGORIES], nudity: false };
}

// Seed the events every Character of a sex carries from birth. Called at
// character creation; the result is part of the saved World.
export function seedLifeEvents(schedule, character, rng = Math.random) {
  if (character.sex !== "female") return;
  const age = MENARCHE_AGE_MIN + rng() * (MENARCHE_AGE_MAX - MENARCHE_AGE_MIN);
  scheduleEvent(schedule, {
    kind: "menarche",
    atGameTime: character.birthGameTime + age * YEAR_MS,
  });
}

export function serialize(schedule) {
  return { events: schedule.events.map((e) => ({ ...e, data: { ...e.data } })) };
}

export function deserialize(saved) {
  const s = createSchedule();
  s.events = saved.events.map((e) => ({ ...e, data: { ...e.data } }));
  return s;
}