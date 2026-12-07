// Family: dating, marriage, divorce, pregnancy and birth. Pure module: the
// day roll in main.js calls conceptionRoll and records births; the dialogue
// menu gates its actions through the can* predicates here.

import { FIRST_NAMES, LAST_NAMES } from "./npcs.js";

export const DATE_BOND = 70;
export const PREGNANCY_DAYS = 270;
export const FERTILE = [18, 45];

// Deterministic 0..1 per (seed, day, salt) so a world replays identically.
export function hash01(seed, day, salt) {
  let h = seed * 373 + day * 91 + salt * 17;
  h = (h ^ (h >> 13)) * 127;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function canDate(character, rel, age) {
  return age >= 18 && !character.spouse && !character.partner && rel.bond >= DATE_BOND;
}

export function canPropose(character, age) {
  return age >= 18 && character.partner && !character.spouse;
}

export function marry(character, npcId, day) {
  character.spouse = { npcId, marriedDay: day };
  character.partner = npcId;
}

export function divorce(character) {
  character.spouse = null;
  character.partner = null;
}

// One conception roll per game day; bond raises the odds.
export function conceptionRoll({ seed, day, bond, age }) {
  if (age < FERTILE[0] || age > FERTILE[1]) return false;
  const chance = 0.01 + 0.02 * (bond / 100);
  return hash01(seed, day, 7) < chance;
}

export function childName(seed, day) {
  const first = FIRST_NAMES[Math.floor(hash01(seed, day, 11) * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(hash01(seed, day, 13) * LAST_NAMES.length)];
  return `${first} ${last}`;
}

export function childSex(seed, day) {
  return hash01(seed, day, 19) < 0.5 ? "male" : "female";
}