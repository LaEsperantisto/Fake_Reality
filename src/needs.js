// Needs — semantics fixed by GLOSSARY.md ("Need"): hunger, thirst, hygiene,
// energy, bladder. Each decays on the World Clock and, neglected, causes
// effects from social penalties to health crises (a Major Event).
//
// Unified model: every Need is satisfaction 0-100 (100 = fully satisfied)
// decaying toward 0. Actions relieve a Need (eat -> hunger, toilet ->
// bladder, ...). This module owns decay, relief, and DETECTION
// (neglected()/crisis()); applying consequences — stat hits, social
// penalties, health-crisis Major Events — belongs to the systems that read
// these queries (social, events), keeping consequence rules in one place.
//
// Rates are expressed as hours-to-empty from full, the tunable knob.
// Pure module: no DOM, no clock import (callers pass elapsed game-ms).

export const NEED_KEYS = ["hunger", "thirst", "hygiene", "energy", "bladder"];

const HOUR_MS = 3_600_000;

// Hours from full (100) to empty (0) at constant decay. Bladder is the
// fastest drive; hygiene the slowest. Tuned for a real-time day: asleep
// hours still decay (a full bladder wakes the Character).
export const HOURS_TO_EMPTY = {
  hunger: 12,
  thirst: 8,
  hygiene: 48,
  energy: 16,
  bladder: 6,
};

// Below this satisfaction a Need counts as neglected (social-penalty hook).
export const NEGLECT_THRESHOLD = 25;

export function createNeeds() {
  return { hunger: 100, thirst: 100, hygiene: 100, energy: 100, bladder: 100 };
}

// Decay every Need by `gameMs` of World Clock time, clamped at 0.
export function updateNeeds(needs, gameMs) {
  if (!(gameMs >= 0)) return;
  const hours = gameMs / HOUR_MS;
  for (const key of NEED_KEYS) {
    needs[key] = Math.max(0, needs[key] - (100 / HOURS_TO_EMPTY[key]) * hours);
  }
}

// Relieve a Need by amount, clamped to [0, 100]. Returns the new value.
export function satisfy(needs, key, amount) {
  if (!NEED_KEYS.includes(key)) throw new Error(`unknown need: ${key}`);
  const v = Math.max(0, Math.min(100, needs[key] + amount));
  needs[key] = v;
  return v;
}

// Needs below NEGLECT_THRESHOLD — the social-penalty hook
// (odor, irritability, accidents-in-progress, ...).
export function neglected(needs) {
  return NEED_KEYS.filter((k) => needs[k] < NEGLECT_THRESHOLD);
}

// Needs at 0 — health-crisis candidates. The event system turns these into
// Major Events ("neglecting a Need can trigger a health crisis").
export function crisis(needs) {
  return NEED_KEYS.filter((k) => needs[k] <= 0);
}

export function serialize(needs) {
  return { ...needs };
}

export function deserialize(saved) {
  const n = createNeeds();
  for (const k of NEED_KEYS) n[k] = saved[k];
  return n;
}