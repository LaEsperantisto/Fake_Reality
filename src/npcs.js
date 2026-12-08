// NPC schedules and presence in the city.
//
// Every NPC is a resident with a home (house/apartment block), a workplace
// (office/shop/hospital/police) or a school for kids, and a day timeline on
// the World Clock: home, commute, work/school, commute home. Because the
// World Clock runs in literal real time, commute windows are sized to actual
// walking time (path length / NPC speed), so an NPC leaves home a few real
// minutes before the shift starts and lingers at work realistically instead
// of crawling across the city.
//
// Paths route door -> road -> road -> road -> door along the grid's road
// lines so NPCs do not clip through buildings. Everything is a pure function
// of (seed, city): NPCs regenerate from the seed on load and are not saved.
//
// Pure module: no DOM, no Three.js.

import { mulberry32 } from "./city.js";
import { SEXES, RACES } from "./character.js";

export const NPC_COUNT = 24;
export const NPC_SPEED = 1.4; // m/s, real time

const WORK_KINDS = ["office", "shop", "hospital", "police"];
const KID_CHANCE = 0.25;
const WORK_START = 9;
const WORK_END = 17;
const SCHOOL_START = 8;
const SCHOOL_END = 15;
const LEAVE_BUFFER_H = 0.05; // ≈3 min padding around the walk

export const FIRST_NAMES = [
  "Ada", "Bo", "Cleo", "Dev", "Eshe", "Farid", "Greta", "Hana", "Idris", "Juno",
  "Kofi", "Lena", "Marco", "Nia", "Omar", "Pilar", "Quinn", "Rosa", "Sam", "Tara",
];
export const LAST_NAMES = [
  "Abebe", "Bakker", "Costa", "Diallo", "Eriksen", "Fuentes", "Gallagher", "Haddad",
  "Ito", "Jansen", "Kowalski", "Lund", "Mbeki", "Novak", "Okafor", "Prieto",
  "Quist", "Rivera", "Sato", "Tanaka",
];

// Door on the south face of a building, on the sidewalk side.
function doorOf(b) {
  return { x: b.x + b.w / 2, z: b.z + b.d + 1.5 };
}

// Centre of the horizontal road strip south of the block row holding z.
function roadSouth(z, city) {
  return Math.floor(z / city.pitch) * city.pitch + city.pitch - city.road / 2;
}

// Centre of the vertical road strip of the block column holding x.
function roadEast(x, city) {
  return Math.floor(x / city.pitch) * city.pitch + city.pitch - city.road / 2;
}

// Door -> sidewalk -> road -> vertical road -> road -> sidewalk -> door:
// every leg runs along a road strip, so NPCs never cross a building.
function pathPoints(a, b, city) {
  const ra = roadSouth(a.z, city);
  const rb = roadSouth(b.z, city);
  const vx = roadEast(b.x, city);
  const pts = [a, { x: a.x, z: ra }, { x: vx, z: ra }, { x: vx, z: rb }, { x: b.x, z: rb }, b];
  const clean = [pts[0]];
  for (const p of pts.slice(1)) {
    const last = clean[clean.length - 1];
    if (last.x !== p.x || last.z !== p.z) clean.push(p);
  }
  return clean;
}

function pathLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return len;
}

function makeRoute(a, b, city) {
  const points = pathPoints(a, b, city);
  return { points, len: pathLength(points) };
}

export function generateNpcs({ seed, city }) {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const homes = city.buildings.filter(
    (b) => b.kind === "house" || b.kind === "apartment"
  );
  const works = city.buildings.filter((b) => WORK_KINDS.includes(b.kind));
  const schools = city.buildings.filter((b) => b.kind === "school");
  if (!homes.length || !schools.length) {
    throw new Error("city missing homes or schools");
  }

  const npcs = [];
  for (let i = 0; i < NPC_COUNT; i++) {
    const sex = SEXES[Math.floor(rng() * SEXES.length)];
    const race = RACES[Math.floor(rng() * RACES.length)];
    const kid = rng() < KID_CHANCE;
    const home = doorOf(homes[Math.floor(rng() * homes.length)]);
    const work = kid ? null : doorOf(works[Math.floor(rng() * works.length)] ?? homes[0]);
    const school = kid ? doorOf(schools[0]) : null;

    const routes = {};
    if (work) {
      routes.homeWork = makeRoute(home, work, city);
      routes.workHome = makeRoute(work, home, city);
    }
    if (school) {
      routes.homeSchool = makeRoute(home, school, city);
      routes.schoolHome = makeRoute(school, home, city);
    }

    npcs.push({
      id: `npc${i}`,
      name: `${FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)]} ${
        LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]
      }`,
      sex,
      race,
      kid,
      age: kid ? 6 + Math.floor(rng() * 7) : 18 + Math.floor(rng() * 43),
      home,
      work,
      school,
      routes,
    });
  }
  return npcs;
}

// One day's segments in hours: { kind, start, end, route? }.
function timelineFor(npc, weekend) {
  const t = [];
  const walkH = (route) => route.len / NPC_SPEED / 3600;
  if (weekend) {
    return [{ kind: "home", start: 0, end: 24 }];
  }
  const dest = npc.kid ? npc.school : npc.work;
  const out = npc.kid ? "homeSchool" : "homeWork";
  const back = npc.kid ? "schoolHome" : "workHome";
  const startH = npc.kid ? SCHOOL_START : WORK_START;
  const endH = npc.kid ? SCHOOL_END : WORK_END;
  const route = npc.routes[out];
  const leave = Math.max(0, startH - walkH(route) - LEAVE_BUFFER_H);
  const arriveHome = endH + walkH(npc.routes[back]) + LEAVE_BUFFER_H;

  t.push({ kind: "home", start: 0, end: leave });
  t.push({ kind: "move", start: leave, end: startH, route });
  t.push({ kind: npc.kid ? "school" : "work", start: startH, end: endH });
  t.push({ kind: "move", start: endH, end: Math.min(24, arriveHome), route: npc.routes[back] });
  if (arriveHome < 24) t.push({ kind: "home", start: arriveHome, end: 24 });
  return t;
}

// Where the NPC is at `hour` (float, 0-24) on a `weekend` day.
export function npcPositionAt(npc, hour, weekend) {
  const timeline = timelineFor(npc, weekend);
  let seg = timeline[timeline.length - 1];
  for (const s of timeline) {
    if (hour >= s.start && hour < s.end) {
      seg = s;
      break;
    }
  }
  if (seg.kind !== "move") {
    const at = seg.kind === "home" ? npc.home : seg.kind === "work" ? npc.work : npc.school;
    return { x: at.x, z: at.z, kind: seg.kind, moving: false };
  }
  const p = (hour - seg.start) / (seg.end - seg.start);
  const { x, z } = pointOnPath(seg.route.points, p * seg.route.len);
  return { x, z, kind: "move", moving: true };
}

function pointOnPath(points, dist) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (dist <= segLen || i === points.length - 1) {
      const t = segLen === 0 ? 0 : Math.min(1, dist / segLen);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
    dist -= segLen;
  }
  return { x: points[points.length - 1].x, z: points[points.length - 1].z };
}