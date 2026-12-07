// One compressed timing minigame: a marker sweeps a track and the player
// locks it inside the green zone; quality is the share of rounds that hit.
// Shared by the work shift and the school lesson/exam. The overlay DOM is
// built here so several games can coexist without id collisions.

export function createTimingGame({ onDone, getSpec }) {
  const root = document.createElement("div");
  root.className = "overlay";
  root.hidden = true;
  const panel = document.createElement("div");
  panel.className = "panel";
  const titleEl = document.createElement("h1");
  const info = document.createElement("p");
  info.className = "text";
  const track = document.createElement("div");
  track.className = "track";
  const zone = document.createElement("div");
  zone.className = "zone";
  const marker = document.createElement("div");
  marker.className = "marker";
  track.append(zone, marker);
  panel.append(titleEl, info, track);
  root.append(panel);
  document.body.append(root);

  let pos = 0;
  let dir = 1;
  let zoneStart = 40;
  let zoneWidth = 20;
  let rounds = 4;
  let title = "";
  let round = 0;
  let hits = 0;
  let timer = null;

  function open() {
    const spec = getSpec();
    rounds = spec.rounds;
    zoneWidth = spec.zoneWidth;
    title = spec.title;
    titleEl.textContent = title;
    pos = 0;
    dir = 1;
    round = 0;
    hits = 0;
    moveZone();
    info.textContent = `Lock the marker in the green zone (1/${rounds})`;
    root.hidden = false;
    timer = setInterval(() => {
      pos += dir * 1.6;
      if (pos >= 100) {
        pos = 100;
        dir = -1;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      marker.style.left = `${pos}%`;
    }, 16);
  }

  function moveZone() {
    zoneStart = 5 + Math.floor(Math.random() * (100 - zoneWidth - 10));
    zone.style.left = `${zoneStart}%`;
    zone.style.width = `${zoneWidth}%`;
  }

  function lock() {
    if (root.hidden) return;
    if (pos >= zoneStart && pos <= zoneStart + zoneWidth) hits += 1;
    round += 1;
    if (round >= rounds) {
      finish();
      return;
    }
    moveZone();
    info.textContent = `Lock the marker in the green zone (${round + 1}/${rounds})`;
  }

  function finish() {
    clearInterval(timer);
    timer = null;
    root.hidden = true;
    onDone(hits / rounds);
  }

  function cancel() {
    clearInterval(timer);
    timer = null;
    root.hidden = true;
  }

  window.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.code === "KeyE" || e.code === "Space") lock();
  });

  return { open, cancel, isOpen: () => !root.hidden };
}