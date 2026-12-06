// Shower scene — washing that restores Hygiene. The description is explicit
// only while the Nudity setting is on; with the setting off the scene stays
// non-explicit. DOM only; the needs object is a live handle from main.js.

const EXPLICIT_TEXT = {
  female:
    "You strip off your clothes and step under the hot spray. Water runs down from your neck, over your breasts, through the hair between your legs. You work up a lather with your palm — your vulva, your inner thighs, your arse — and rinse it all clean from throat to ankles.",
  male:
    "You strip off your clothes and step under the hot spray. Water runs down from your neck, over your chest, your cock and balls. You work up a lather with your palm — your cock, your balls, your arse — and rinse it all clean from throat to ankles.",
};
const QUIET_TEXT =
  "You wash yourself under the hot spray with soap and a clean washcloth, and rinse clean. Your clothes stay on; the steam does the rest.";

export function createShower({ needs, getSex, isExplicit }) {
  const root = document.getElementById("shower");
  const textEl = document.getElementById("shower-text");
  document.getElementById("shower-close").addEventListener("click", close);

  function open() {
    textEl.textContent = isExplicit() ? EXPLICIT_TEXT[getSex()] ?? QUIET_TEXT : QUIET_TEXT;
    needs.hygiene = 100;
    root.hidden = false;
  }
  function close() {
    root.hidden = true;
  }
  return { open, close, isOpen: () => !root.hidden };
}