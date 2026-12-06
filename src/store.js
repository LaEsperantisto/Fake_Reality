// Clothing store UI: buy catalog items with the Character's money, and
// equip or remove what they own. DOM only; the money and wardrobe objects
// are live handles owned by main.js, so a purchase spends immediately.

import { CATALOG, buyItem, equipItem, unequipSlot } from "./wardrobe.js";
import { trySpend } from "./character.js";

const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;

export function createStore({ character, wardrobe, nudityAllowed }) {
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
  }

  return { open, close, refresh, isOpen: () => !root.hidden };
}