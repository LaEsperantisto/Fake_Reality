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

const DB_NAME = "fr-worlds";
const STORE = "worlds";
const LEGACY_KEY = "fr.worlds.v1";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
      // One-time migration from the localStorage library.
      try {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "[]");
        for (const w of legacy) req.transaction.objectStore(STORE).put(w);
        localStorage.removeItem(LEGACY_KEY);
      } catch {
        /* no legacy library */
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const request = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(request?.result ?? null);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
  });
}

export async function listWorlds() {
  const all = (await store("readonly", (s) => s.getAll())) ?? [];
  return all.sort((a, b) => b.savedAt - a.savedAt);
}

export async function saveWorld(id, label, blob) {
  await store("readwrite", (s) => s.put({ id, label, savedAt: Date.now(), blob }));
}

export async function loadWorld(id) {
  return (await store("readonly", (s) => s.get(id)))?.blob ?? null;
}

export async function deleteWorld(id) {
  await store("readwrite", (s) => s.delete(id));
}