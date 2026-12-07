// Clothing store UI: buy catalog items with the Character's money, and
// equip or remove what they own. DOM only; the money and wardrobe objects
// are live handles owned by main.js, so a purchase spends immediately.

import { CATALOG, buyItem, equipItem, unequipSlot } from "./wardrobe.js";
import { trySpend } from "./character.js";
import { satisfy } from "./needs.js";

const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;


// Consumables bought and used at the counter: relief for the Needs the home
// and the shower do not cover.
export const CONSUMABLES = [
  { id: "meal", name: "Meal", priceCents: 900, need: "hunger", amount: 60 },
  { id: "snack", name: "Snack", priceCents: 400, need: "hunger", amount: 30 },
  { id: "water", name: "Water", priceCents: 300, need: "thirst", amount: 45 },
  {
    id: "coffee",
    name: "Coffee",
    priceCents: 500,
    need: "thirst",
    amount: 20,
    extraNeed: "energy",
    extraAmount: 20,
  },
];
export function createStore({ character, wardrobe, nudityAllowed, needs }) {
  const root = document.getElementById("store");
  const moneyEl = document.getElementById("store-money");
  const listEl = document.getElementById("store-list");
  document.getElementById("store-close").addEventListener("click", close);

  function open() {
    root.hidden = false;
    refresh();
  }
  function close() {
    root.hidden = true;
  }

  function refresh() {
    moneyEl.textContent = `Money ${dollars(character.moneyCents)}`;
    listEl.replaceChildren();
    for (const item of CATALOG) {
      const row = document.createElement("div");
      row.className = "row";
      const name = document.createElement("span");
      name.textContent = `${item.name} (${item.slot})`;
      const btn = document.createElement("button");
      if (!wardrobe.owned.includes(item.id)) {
        btn.textContent = `Buy ${dollars(item.priceCents)}`;
        btn.disabled = character.moneyCents < item.priceCents;
        btn.addEventListener("click", () => {
          if (trySpend(character, item.priceCents)) {
            buyItem(wardrobe, item.id);
            refresh();
          }
        });
      } else if (wardrobe.equipped[item.slot] === item.id) {
        const blocked =
          (item.slot === "top" || item.slot === "bottom") && !nudityAllowed();
        btn.textContent = blocked ? "Remove (nudity off)" : "Worn — remove";
        btn.disabled = blocked;
        if (!blocked) {
          btn.addEventListener("click", () => {
            unequipSlot(wardrobe, item.slot);
            refresh();
          });
        }
      } else {
        btn.textContent = "Equip";
        btn.addEventListener("click", () => {
          equipItem(wardrobe, item.id);
          refresh();
        });
      }
      row.append(name, btn);
      listEl.append(row);
    }
    for (const item of CONSUMABLES) {
      const row = document.createElement("div");
      row.className = "row";
      const name = document.createElement("span");
      name.textContent = `${item.name} — ${item.need} +${item.amount}`;
      const btn = document.createElement("button");
      btn.textContent = `Buy & use ${dollars(item.priceCents)}`;
      btn.disabled = character.moneyCents < item.priceCents;
      btn.addEventListener("click", () => {
        if (!trySpend(character, item.priceCents)) return;
        satisfy(needs, item.need, item.amount);
        if (item.extraNeed) satisfy(needs, item.extraNeed, item.extraAmount);
        refresh();
      });
      row.append(name, btn);
      listEl.append(row);
    }
  }

  return { open, close, refresh, isOpen: () => !root.hidden };
}