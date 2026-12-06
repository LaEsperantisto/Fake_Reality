// Systemic race/sex effects: the bias model of the simulated society.
//
// The same action lands differently depending on the Character's race and
// sex. Every multiplier below is a deviation around 1.0 modelling a
// documented real-world disparity pattern (policing, healthcare quality,
// school discipline, wage gaps, courtship pressure). They are simulation
// content — modelling a biased society so consequences bite unevenly — not
// endorsement, and they are the single source of truth: police, healthcare,
// school, jobs and romance consume these and nothing else decides those
// outcomes.
//
// Pure module: no DOM, no clock.

import { RACES, SEXES } from "./character.js";

// Police: relative stop/fine frequency per race of the Character.
export const POLICE_STOP_RACE = {
  white: 0.8,
  black: 1.9,
  asian: 0.7,
  south_asian: 1.1,
  hispanic: 1.5,
  middle_eastern: 1.3,
  mixed: 1.3,
};

// Police: readiness to use force per race, and per sex of the Character.
export const POLICE_FORCE_RACE = {
  white: 0.8,
  black: 2.2,
  asian: 0.6,
  south_asian: 1.0,
  hispanic: 1.7,
  middle_eastern: 1.4,
  mixed: 1.5,
};
export const POLICE_FORCE_SEX = { male: 1.4, female: 0.8 };

// Healthcare: quality of treatment and follow-through per race.
export const HEALTHCARE_QUALITY = {
  white: 1.0,
  black: 0.75,
  asian: 0.95,
  south_asian: 0.85,
  hispanic: 0.8,
  middle_eastern: 0.85,
  mixed: 0.85,
};

// School: discipline harshness per race.
export const SCHOOL_DISCIPLINE = {
  white: 0.8,
  black: 1.8,
  asian: 0.9,
  south_asian: 1.0,
  hispanic: 1.4,
  middle_eastern: 1.2,
  mixed: 1.3,
};

// Jobs: starting-wage multipliers — the sex pay gap and race penalty.
export const WAGE_SEX = { male: 1.0, female: 0.82 };
export const WAGE_RACE = {
  white: 1.0,
  black: 0.88,
  asian: 0.95,
  south_asian: 0.9,
  hispanic: 0.87,
  middle_eastern: 0.9,
  mixed: 0.92,
};

// Romance: harassment exposure of a same-sex pairing relative to a
// different-sex one.
export const SAME_SEX_PRESSURE = 1.6;

// Every table must cover the closed race/sex sets from character.js.
for (const race of RACES) {
  for (const table of [
    POLICE_STOP_RACE,
    POLICE_FORCE_RACE,
    HEALTHCARE_QUALITY,
    SCHOOL_DISCIPLINE,
    WAGE_RACE,
  ]) {
    if (!(race in table)) throw new Error(`bias table missing race ${race}`);
  }
}
for (const sex of SEXES) {
  for (const table of [POLICE_FORCE_SEX, WAGE_SEX]) {
    if (!(sex in table)) throw new Error(`bias table missing sex ${sex}`);
  }
}

export function policeStopPressure(character) {
  return POLICE_STOP_RACE[character.race];
}

export function policeForcePressure(character) {
  return POLICE_FORCE_RACE[character.race] * POLICE_FORCE_SEX[character.sex];
}

export function healthcareQuality(character) {
  return HEALTHCARE_QUALITY[character.race];
}

export function schoolDiscipline(character) {
  return SCHOOL_DISCIPLINE[character.race];
}

export function wageMultiplier(character) {
  return WAGE_SEX[character.sex] * WAGE_RACE[character.race];
}

// Harassment exposure of a pairing (two characters, e.g. the couple).
export function romancePressure(a, b) {
  return a.sex === b.sex ? SAME_SEX_PRESSURE : 1;
}

// One per-day police encounter roll, deterministic per (seed, day).
// Childhood is excluded; the fine is drawn from the same roll.
const STOP_BASE = 0.02;
const STOP_MIN_AGE = 14;

function makeRng(seed) {
  let state = seed || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function dailyStopRoll({ seed, day, character, age }) {
  if (age < STOP_MIN_AGE) return null;
  const next = makeRng((seed ^ Math.imul(day + 1, 2654435761)) >>> 0);
  next(); // warm-up
  if (next() >= STOP_BASE * policeStopPressure(character)) return null;
  return { fineCents: 5000 + Math.floor(next() * 15000) };
}

// Public indecency: nudity in public earns its own stop roll on top of the
// base harassment roll, with arrest (jail days) as the heavier consequence.
// Deterministic per (seed, day).
const INDECENCY_BASE = 0.15;

export function dailyIndecencyRoll({ seed, day, character }) {
  const next = makeRng((seed ^ Math.imul(day + 7919, 2654435761)) >>> 0);
  next(); // warm-up
  if (next() >= INDECENCY_BASE * policeStopPressure(character)) return null;
  const fineCents = 20000 + Math.floor(next() * 30000);
  if (next() < 0.3) {
    return { fineCents, jailDays: 1 + Math.floor(next() * 3), indecency: true };
  }
  return { fineCents, indecency: true };
}