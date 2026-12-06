// Procedural city — one deterministic city per World seed.
//
// The city is a PURE FUNCTION of its seed (and grid params): the same seed
// always regenerates the same layout, so a saved World stores only the seed
// and the grid params, and export/import reproduces the city exactly. Dynamic
// state (who owns a shop, renovations) lives elsewhere; this module is
// layout only.
//
// Layout: an N x N grid of city blocks separated by roads. Each block holds
// at most one building (or a park, which has none). Guaranteed points of
// interest (school, hospital, police, two shops) are placed first so every
// city is playable; the rest is weighted-random from the seed.
//
// Coordinates: world-plane metres. Block (i, j) starts at
// (i * pitch, j * pitch) where pitch = block + road; roads fill the gaps.
// Buildings are axis-aligned boxes { x, z, w, d, h } with (x, z) the min
// corner — the AABBs movement collision and the renderer both consume.
//
// Pure module: no DOM, no Three.js.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULTS = { blocks: 8, block: 32, road: 10 };

// Weighted kinds for unguaranteed blocks. "park" occupies a block with no
// building. Heights below are metres.
const KIND_TABLE = [
  ["house", 30, [4, 8]],
  ["apartment", 18, [10, 30]],
  ["shop", 14, [4, 8]],
  ["office", 12, [10, 40]],
  ["park", 12, null],
];

// Guaranteed points of interest, placed on the first shuffled blocks.
const GUARANTEED = [
  ["school", [8, 12]],
  ["hospital", [10, 16]],
  ["police", [6, 10]],
  ["shop", [4, 8]],
  ["shop", [4, 8]],
];

const KIND_HEIGHT = {
  school: [8, 12],
  hospital: [10, 16],
  police: [6, 10],
};

const MARGIN = 3; // metres between block edge and building edge

export function generateCity(params = {}) {
  const {
    seed,
    blocks = DEFAULTS.blocks,
    block = DEFAULTS.block,
    road = DEFAULTS.road,
  } = params;
  if (!Number.isInteger(seed)) throw new Error("seed must be an integer");
  if (!(blocks >= 4 && block > 4 * MARGIN && road > 0)) {
    throw new Error("invalid grid params");
  }

  const rng = mulberry32(seed);
  const pitch = block + road;
  const coords = [];
  for (let i = 0; i < blocks; i++) {
    for (let j = 0; j < blocks; j++) coords.push([i, j]);
  }
  shuffle(coords, rng);

  const buildings = [];
  let slot = 0;
  const place = ([i, j], kind) => {
    const heightRange = KIND_HEIGHT[kind] ?? heightRangeFor(kind, rng);
    const h = heightRange
      ? round1(heightRange[0] + rng() * (heightRange[1] - heightRange[0]))
      : 0;
    if (!heightRange) return; // park: block stays open
    const w = block - 2 * MARGIN - Math.floor(rng() * 6);
    const d = block - 2 * MARGIN - Math.floor(rng() * 6);
    const x = i * pitch + MARGIN + Math.floor(rng() * (block - w - 2 * MARGIN + 1));
    const z = j * pitch + MARGIN + Math.floor(rng() * (block - d - 2 * MARGIN + 1));
    buildings.push({
      id: `b${slot++}`,
      kind,
      x: round1(x),
      z: round1(z),
      w: round1(w),
      d: round1(d),
      h,
    });
  };

  for (let k = 0; k < GUARANTEED.length; k++) place(coords[k], GUARANTEED[k][0]);
  for (let k = GUARANTEED.length; k < coords.length; k++) {
    place(coords[k], pickKind(rng));
  }

  return {
    seed,
    blocks,
    block,
    road,
    pitch: block + road,
    worldSize: blocks * (block + road),
    buildings,
  };
}

function heightRangeFor(kind, rng) {
  for (const [k, , heights] of KIND_TABLE) {
    if (k === kind) return heights;
  }
  return null;
}

function pickKind(rng) {
  const total = KIND_TABLE.reduce((s, row) => s + row[1], 0);
  let roll = rng() * total;
  for (const row of KIND_TABLE) {
    roll -= row[1];
    if (roll <= 0) return row[0];
  }
  return KIND_TABLE[0][0];
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

// The building whose footprint contains the point, or null. Movement uses
// this (expanded by the character radius) for collision.
export function buildingAt(city, x, z) {
  for (const b of city.buildings) {
    if (x >= b.x && x <= b.x + b.w && z >= b.z && z <= b.z + b.d) return b;
  }
  return null;
}

// Points of interest of a kind, nearest first — navigation and UI.
export function poisOfKind(city, kind, x = 0, z = 0) {
  return city.buildings
    .filter((b) => b.kind === kind)
    .map((b) => ({ b, dist: Math.hypot(b.x + b.w / 2 - x, b.z + b.d / 2 - z) }))
    .sort((a, c) => a.dist - c.dist)
    .map((e) => e.b);
}

// Only layout travels in saves: the city regenerates from these fields.
export function serialize(city) {
  return { seed: city.seed, blocks: city.blocks, block: city.block, road: city.road };
}

export function deserialize(saved) {
  return generateCity(saved);
}