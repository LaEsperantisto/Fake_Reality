// Trust and Bond: the two independent axes of an NPC's relationship with the
// Character (glossary: Trust = how much they believe and rely on the
// Character; Bond = how close they feel — a close Bond can coexist with low
// Trust). Both are 0-100; Trust starts neutral at 50, Bond starts at 0.
//
// Talking together deepens Bond and nudges Trust, with diminishing returns
// inside a game day. The adjust* hooks are how later systems (betrayals,
// favors, consequences) move Trust without time spent together.
//
// Pure module: no DOM, no Three.js.

export const TRUST_START = 50;
export const BOND_STAGES = [
  [0, "Stranger"],
  [15, "Acquaintance"],
  [40, "Friend"],
  [70, "Close friend"],
  [90, "Intimate"],
];

const clamp = (v) => Math.max(0, Math.min(100, v));

export function createSocial() {
  return { relations: {} };
}

export function relation(social, npcId) {
  let rel = social.relations[npcId];
  if (!rel) {
    rel = social.relations[npcId] = {
      trust: TRUST_START,
      bond: 0,
      talksToday: 0,
      day: -1,
    };
  }
  return rel;
}

export function bondStage(bond) {
  let name = BOND_STAGES[0][1];
  for (const [threshold, stage] of BOND_STAGES) {
    if (bond >= threshold) name = stage;
  }
  return name;
}

// Diminishing returns inside a game day: two full talks, then half, then quarter.
function dayFactor(talksToday) {
  if (talksToday < 2) return 1;
  if (talksToday < 4) return 0.5;
  return 0.25;
}

export function talk(social, npcId, dayIndex) {
  const rel = relation(social, npcId);
  if (rel.day !== dayIndex) {
    rel.day = dayIndex;
    rel.talksToday = 0;
  }
  const f = dayFactor(rel.talksToday);
  const bondGain = 2 * f;
  const trustGain = 1 * f;
  rel.bond = clamp(rel.bond + bondGain);
  rel.trust = clamp(rel.trust + trustGain);
  rel.talksToday += 1;
  return { bondGain, trustGain, talksToday: rel.talksToday };
}


// Social actions beyond talking: flirt, compliment, fight. Flirt and
// compliment spend a talk slot like talk(); fight always stings fully.
export function interact(social, npcId, actionId, dayIndex) {
  const rel = relation(social, npcId);
  if (rel.day !== dayIndex) {
    rel.day = dayIndex;
    rel.talksToday = 0;
  }
  const f = dayFactor(rel.talksToday);
  let trust = 0;
  let bond = 0;
  if (actionId === "flirt") {
    bond = 3 * f;
    trust = 1 * f;
  } else if (actionId === "compliment") {
    trust = 3 * f;
    bond = 1 * f;
  } else if (actionId === "fight") {
    trust = -8;
    bond = -5;
  } else {
    throw new Error(`unknown social action: ${actionId}`);
  }
  rel.trust = clamp(rel.trust + trust);
  rel.bond = clamp(rel.bond + bond);
  rel.talksToday += 1;
  return { trust, bond, talksToday: rel.talksToday };
}
// Consequence hooks: move an axis without time spent together.
export function adjustTrust(social, npcId, delta) {
  const rel = relation(social, npcId);
  rel.trust = clamp(rel.trust + delta);
  return rel.trust;
}

export function adjustBond(social, npcId, delta) {
  const rel = relation(social, npcId);
  rel.bond = clamp(rel.bond + delta);
  return rel.bond;
}

export function serializeSocial(social) {
  return JSON.parse(JSON.stringify(social));
}

export function deserializeSocial(saved) {
  const social = createSocial();
  for (const [id, rel] of Object.entries(saved?.relations ?? {})) {
    social.relations[id] = {
      trust: clamp(rel.trust ?? TRUST_START),
      bond: clamp(rel.bond ?? 0),
      talksToday: rel.talksToday ?? 0,
      day: rel.day ?? -1,
    };
  }
  return social;
}