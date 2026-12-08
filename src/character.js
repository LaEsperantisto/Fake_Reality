// Character state — semantics fixed by GLOSSARY.md ("Character", "Heir").
//
// A Character lives exactly one life. Age is NEVER stored: the World Clock runs
// continuously and each Character records when they were born on it
// (birthGameTime), so an Heir continues "from the age they have reached"
// without any special-casing. Sex and race are chosen at creation.
//
// Money is an integer number of cents to avoid float drift across wages,
// rent, and prices; rendering formats it as currency. It may go negative
// (debt is a consequence, not an error).
//
// Pure module: no DOM, no clock import (age arithmetic takes a clock-like).

export const SEXES = ["male", "female"];

// v1 race set. Race is a systemic factor (school, police, healthcare, jobs,
// romance — see the "Systemic race/sex effects" work); RACE_SKIN maps each
// race to a skin-tone hint for the renderer ("medium" = tint blend between
// the vendored Light/Dark base-color textures).
export const RACES = [
  "white",
  "black",
  "asian",
  "south_asian",
  "hispanic",
  "middle_eastern",
  "mixed",
];

export const RACE_SKIN = {
  white: "light",
  black: "dark",
  asian: "light",
  south_asian: "medium",
  hispanic: "medium",
  middle_eastern: "medium",
  mixed: "medium",
};

export const STAT_KEYS = ["health", "happiness", "smarts", "looks"];

const STAT_DEFAULTS = { health: 100, happiness: 70, smarts: 50, looks: 50 };

export function createCharacter({ sex, race, name = "", birthGameTime = 0 }) {
  if (!SEXES.includes(sex)) throw new Error(`unknown sex: ${sex}`);
  if (!RACES.includes(race)) throw new Error(`unknown race: ${race}`);
  if (!(birthGameTime >= 0)) throw new Error("birthGameTime must be >= 0");
  return {
    name,
    sex,
    race,
    birthGameTime,
    stats: { ...STAT_DEFAULTS },
    moneyCents: 0,
    partner: null,
    spouse: null,
    children: [],
    pregnancy: null,
    lastRentDay: -1,
  };
}

// Age in years (fractional) at the moment a clock reads `gameTime`.
export function ageYearsOf(character, clock) {
  return (clock.gameTime - character.birthGameTime) / (365.2425 * 86_400_000);
}

// Adjust a stat by delta, clamped to [0, 100]. Returns the new value.
export function adjustStat(character, key, delta) {
  if (!STAT_KEYS.includes(key)) throw new Error(`unknown stat: ${key}`);
  const v = Math.max(0, Math.min(100, character.stats[key] + delta));
  character.stats[key] = v;
  return v;
}

export function addMoney(character, cents) {
  if (!Number.isInteger(cents)) throw new Error("money must be whole cents");
  character.moneyCents += cents;
  return character.moneyCents;
}

// Spend if affordable; returns true on success, false otherwise (no partial spend).
export function trySpend(character, cents) {
  if (!Number.isInteger(cents)) throw new Error("money must be whole cents");
  if (cents > character.moneyCents) return false;
  character.moneyCents -= cents;
  return true;
}

export function serialize(character) {
  return {
    name: character.name,
    sex: character.sex,
    race: character.race,
    birthGameTime: character.birthGameTime,
    stats: { ...character.stats },
    moneyCents: character.moneyCents,
    partner: character.partner ?? null,
    spouse: character.spouse ?? null,
    children: character.children ?? [],
    pregnancy: character.pregnancy ?? null,
    lastRentDay: character.lastRentDay ?? -1,
    hairStyle: character.hairStyle ?? null,
    hairColor: character.hairColor ?? null,
  };
}

export function deserialize(saved) {
  const ch = createCharacter({
    sex: saved.sex,
    race: saved.race,
    name: saved.name,
    birthGameTime: saved.birthGameTime,
  });
  ch.stats = { ...saved.stats };
  ch.moneyCents = saved.moneyCents;
  ch.partner = saved.partner ?? null;
  ch.spouse = saved.spouse ?? null;
  ch.children = saved.children ?? [];
  ch.pregnancy = saved.pregnancy ?? null;
  ch.lastRentDay = saved.lastRentDay ?? -1;
  ch.hairStyle = saved.hairStyle ?? null;
  ch.hairColor = saved.hairColor ?? null;
  return ch;
}