// World Clock — semantics fixed by GLOSSARY.md ("World Clock", "Autopilot",
// "Major Event") and docs/adr/0002-world-clock-real-time-freeze-autopilot.md.
//
// - Advances in literal real time while running: rate 1 means 1 real ms = 1 game ms.
// - Stands still while the game is closed: a deserialized clock resumes at its saved
//   gameTime with rate 1, autopilot off, not running. There is no offline progression.
// - Autopilot: a player-enabled fast-forward (rate > 1) that runs until a Major Event
//   halts it (haltAutopilot) and control returns at rate 1.
//
// The clock is delta-driven: callers pass real elapsed milliseconds (e.g. from
// Date.now() differences in the game loop), so background-tab timer throttling
// loses no time — the next tick's delta covers the gap. Pure module: no DOM.

export const DAY_MS = 86_400_000;
export const YEAR_MS = 365.2425 * DAY_MS; // Gregorian mean year

// Game-ms per real-ms while autopilot is on. 720 = 1 real second is 12 game
// minutes (1 real hour ≈ 5 game days). Tune during playtesting.
export const AUTOPILOT_RATE = 720;

// epochMs is the World's start date on the real calendar (the moment the
// Character's life begins); game dates are epochMs + gameTime.
export function createClock({ epochMs = 0, rate = 1 } = {}) {
  return { epochMs, gameTime: 0, rate, running: false, autopilot: false };
}

export function start(clock) {
  clock.running = true;
}

export function stop(clock) {
  clock.running = false;
}

// Advance by realDeltaMs of real time. Returns the game-time interval crossed
// ({ from, to }) so schedulers can find Life Events that fell inside it, or
// null when the clock is frozen or the delta is not positive.
export function tick(clock, realDeltaMs) {
  if (!clock.running || !(realDeltaMs > 0)) return null;
  const from = clock.gameTime;
  clock.gameTime += realDeltaMs * clock.rate;
  return { from, to: clock.gameTime };
}

export function setAutopilot(clock, on) {
  clock.autopilot = Boolean(on);
  clock.rate = clock.autopilot ? AUTOPILOT_RATE : 1;
}

// A Major Event halts Autopilot and returns control. Returns true if it did.
export function haltAutopilot(clock) {
  if (!clock.autopilot) return false;
  setAutopilot(clock, false);
  return true;
}

export function serialize(clock) {
  return { epochMs: clock.epochMs, gameTime: clock.gameTime };
}

// Stands still while closed: resume from saved gameTime, always at rate 1,
// autopilot off, not running (the player re-enables it deliberately).
export function deserialize(saved) {
  return {
    epochMs: saved.epochMs,
    gameTime: saved.gameTime,
    rate: 1,
    running: false,
    autopilot: false,
  };
}

export function ageYears(clock) {
  return clock.gameTime / YEAR_MS;
}

export function ageDays(clock) {
  return clock.gameTime / DAY_MS;
}

// The in-game calendar date corresponding to the current gameTime.
export function gameDate(clock) {
  return new Date(clock.epochMs + clock.gameTime);
}