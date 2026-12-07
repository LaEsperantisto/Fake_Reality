// World persistence: one versioned save blob per world lineage, kept in a
// localStorage library. The city and NPCs are procedural from `worldSeed`,
// so the blob carries only state: character, clock, schedule, needs,
// wardrobe and social relations.
//
// A world lineage keeps one slot (`w<seed>`): a New World on the same seed
// overwrites, and an heir continues the same slot.

import { serialize as serChar, deserialize as desChar } from "./character.js";
import { serialize as serClock, deserialize as desClock } from "./clock.js";
import { serialize as serSched, deserialize as desSched } from "./events.js";
import { serialize as serNeeds, deserialize as desNeeds } from "./needs.js";
import { serializeWardrobe, deserializeWardrobe } from "./wardrobe.js";
import { serializeSocial, deserializeSocial } from "./social.js";

export const SAVE_VERSION = 1;
const KEY = "fr.worlds.v1";

export function serializeWorld({ worldSeed, character, clock, schedule, needs, wardrobe, social }) {
  return {
    version: SAVE_VERSION,
    worldSeed,
    character: serChar(character),
    clock: serClock(clock),
    schedule: serSched(schedule),
    needs: serNeeds(needs),
    wardrobe: serializeWardrobe(wardrobe),
    social: serializeSocial(social),
  };
}

export function deserializeWorld(blob) {
  if (!blob || blob.version !== SAVE_VERSION) {
    throw new Error(`unsupported world save version: ${blob?.version}`);
  }
  return {
    worldSeed: blob.worldSeed,
    character: desChar(blob.character),
    clock: desClock(blob.clock),
    schedule: desSched(blob.schedule),
    needs: desNeeds(blob.needs),
    wardrobe: deserializeWardrobe(blob.wardrobe),
    social: deserializeSocial(blob.social),
  };
}

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function listWorlds() {
  return readAll();
}

export function saveWorld(id, label, blob) {
  const all = readAll().filter((w) => w.id !== id);
  all.unshift({ id, label, savedAt: Date.now(), blob });
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function loadWorld(id) {
  return readAll().find((w) => w.id === id)?.blob ?? null;
}

export function deleteWorld(id) {
  localStorage.setItem(KEY, JSON.stringify(readAll().filter((w) => w.id !== id)));
}