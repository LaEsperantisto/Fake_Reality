// Money management: weekly rent for adult Characters. Rent falls on every
// seventh day from the world epoch and is owed even into debt — a refused
// payment would not make the debt disappear. Debt blocks store purchases
// (store.js checks the balance before buying).

export const RENT_CENTS = 45000;

// Charge one week's rent when due; returns the cents charged (0 if not due).
export function chargeRent(character, age, day) {
  if (age < 18 || day % 7 !== 0 || character.lastRentDay === day) return 0;
  character.lastRentDay = day;
  character.moneyCents -= RENT_CENTS;
  return RENT_CENTS;
}