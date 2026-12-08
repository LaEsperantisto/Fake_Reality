// Wardrobe — the Character's clothing inventory and what they wear.
// Semantics fixed by GLOSSARY.md ("Wardrobe"): items are equipped or removed
// one by one, and nudity is one wardrobe state among others — the state of
// wearing nothing that covers the body. Pure module: no DOM, no clock.

export const SLOTS = ["top", "bottom", "outer", "feet", "head"];

// `shape` selects the garment mesh builder in src/clothing.js (usually the
// item id). Slot scheme for the two coverage-overlap items: a skirt occupies
// "bottom" and a dress occupies "top" (it replaces the shirt; the bottom
// slot stays free so a skirt can still be worn under it). This keeps the
// one-item-per-slot equip logic and SLOTS untouched.
export const CATALOG = [
  { id: "tee", name: "T-shirt", slot: "top", priceCents: 800, shape: "tee" },
  { id: "shirt", name: "Dress shirt", slot: "top", priceCents: 2000, shape: "shirt" },
  { id: "dress", name: "Dress", slot: "top", priceCents: 6000, shape: "dress" },
  { id: "jeans", name: "Jeans", slot: "bottom", priceCents: 2500, shape: "jeans" },
  { id: "trousers", name: "Trousers", slot: "bottom", priceCents: 3500, shape: "trousers" },
  { id: "skirt", name: "Skirt", slot: "bottom", priceCents: 2500, shape: "skirt" },
  { id: "jacket", name: "Jacket", slot: "outer", priceCents: 4500, shape: "jacket" },
  { id: "sneakers", name: "Sneakers", slot: "feet", priceCents: 3000, shape: "sneakers" },
  { id: "boots", name: "Boots", slot: "feet", priceCents: 6000, shape: "boots" },
  { id: "cap", name: "Cap", slot: "head", priceCents: 1200, shape: "cap" },
];

export const itemById = (id) => CATALOG.find((item) => item.id === id);

// A Character starts with the basics owned and worn.
export function createWardrobe() {
  return {
    owned: ["tee", "jeans"],
    equipped: { top: "tee", bottom: "jeans", outer: null, feet: null, head: null },
  };
}

export function buyItem(wardrobe, id) {
  if (!wardrobe.owned.includes(id)) wardrobe.owned.push(id);
}

export function equipItem(wardrobe, id) {
  const item = itemById(id);
  if (!item || !wardrobe.owned.includes(id)) return false;
  wardrobe.equipped[item.slot] = id;
  return true;
}

export function unequipSlot(wardrobe, slot) {
  wardrobe.equipped[slot] = null;
}

// Nudity is about covering the body: shoes or a hat alone leave the
// Character nude for the purposes of public-indecency rules.
export function isNude(wardrobe) {
  return !wardrobe.equipped.top && !wardrobe.equipped.bottom;
}

export function serializeWardrobe(wardrobe) {
  return { owned: [...wardrobe.owned], equipped: { ...wardrobe.equipped } };
}

export function deserializeWardrobe(saved) {
  return { owned: [...saved.owned], equipped: { ...saved.equipped } };
}