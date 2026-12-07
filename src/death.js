// Death: the daily mortality roll. Pure module: no DOM.
//
// Mortality only starts past 60 and follows a Gompertz shape: daily risk
// 2.7e-5 * e^((age - 60) / 12), which lands near real-world annual risks
// (~1% a year at 60, ~7% at 80). Past 105 the risk caps at 2% a day so a
// life always ends. Deterministic in (seed, day) like every other world roll.

import { hash01 } from "./family.js";

const AGE_START = 60;
const BASE_RISK = 2.7e-5;
const SCALE = 12;
const CAP_AGE = 105;
const CAP_RISK = 0.02;

export function dailyDeathRisk(age) {
  if (age < AGE_START) return 0;
  if (age >= CAP_AGE) return CAP_RISK;
  return BASE_RISK * Math.exp((age - AGE_START) / SCALE);
}

export function deathRoll({ seed, day, age }) {
  return hash01(seed, day, 29) < dailyDeathRisk(age);
}