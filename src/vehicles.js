// Road traffic and player driving.
//
// Traffic is a fixed pool of vehicles looping along the city's road lanes
// (city.js grid: roads fill the gaps between blocks, centered on
// i * pitch - road / 2). Each vehicle keeps one axis and direction and wraps
// at worldSize. The player can enter the nearest vehicle within ENTER_DIST;
// while driving, W/S throttle and A/D steer move it freely (it still wraps
// at the world edge). A moving vehicle within RUN_OVER_DIST of an on-foot
// player triggers onRunOver once per encounter.
//
// Pure simulation helpers (lane math, wrap, distances) are exported as plain
// functions so they can be tested without a browser; everything Three.js
// lives inside createVehicles.

import * as THREE from "three";
import { mulberry32 } from "./city.js";

export const ENTER_DIST = 2.5; // metres to enter a vehicle
export const RUN_OVER_DIST = 0.9; // metres: vehicle hits an on-foot player
export const MIN_RUN_SPEED = 1; // m/s: below this a vehicle cannot run anyone over

// Body sizes in metres (w = x, h = y, l = z), speed range for traffic, and
// the top speed when the player drives it.
export const VEHICLE_SPECS = {
  car: { w: 1.8, h: 1.1, l: 4.0, speed: [6, 9], max: 14, colors: [0xb0413e, 0x4e88c6, 0x8fa3b0, 0x556b2f] },
  van: { w: 2.0, h: 2.0, l: 4.6, speed: [5, 8], max: 12, colors: [0xb8c4cc, 0xd9d2c0] },
  bus: { w: 2.4, h: 2.6, l: 8.0, speed: [4.5, 7], max: 11, colors: [0x3f7fbf, 0xc9a13d] },
  truck: { w: 2.4, h: 2.6, l: 6.0, speed: [4, 6.5], max: 10, colors: [0x8a8f96, 0x6d7a8a] },
  police: { w: 1.9, h: 1.4, l: 4.3, speed: [8, 11], max: 18, emergency: true, colors: [0x1f2f52] },
  ambulance: { w: 2.1, h: 2.2, l: 5.0, speed: [9, 12], max: 18, emergency: true, colors: [0xe8e8e4] },
};

const SPAWN_KINDS = ["car", "van", "bus", "truck", "police", "ambulance"];
const SPAWN_COUNT = 12;

// ---- pure simulation helpers (no Three.js, no DOM) ----

// Wrap a coordinate into [0, size).
export function wrapCoord(v, size) {
  return ((v % size) + size) % size;
}

// Center of road grid line i (the gap before block i), metres.
export function laneCenter(city, i) {
  return i * city.pitch - city.road / 2;
}

// Fixed coordinate of a lane on road line i for a vehicle travelling along
// `axis` in direction `dir`. Opposite directions use opposite halves of the
// road (right-hand traffic).
export function laneFixed(city, i, axis, dir) {
  const c = laneCenter(city, i);
  return axis === "z" ? c - (dir * city.road) / 4 : c + (dir * city.road) / 4;
}

// Advance a lane coordinate by speed * dt along dir, wrapped.
export function stepPos(pos, dir, speed, dt, size) {
  return wrapCoord(pos + dir * speed * dt, size);
}

export function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

// Heading angle whose forward vector is (sin h, cos h): 0 = +z, PI/2 = +x.
export function headingFor(axis, dir) {
  if (axis === "z") return dir > 0 ? 0 : Math.PI;
  return dir > 0 ? Math.PI / 2 : -Math.PI / 2;
}

// Nearest vehicle with .x/.z within maxDist of (x, z), or null.
export function nearestVehicle(vehicles, x, z, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    const d = dist2D(v.x, v.z, x, z);
    if (d < bestD) {
      best = v;
      bestD = d;
    }
  }
  return best;
}

// ---- runtime ----

export function createVehicles({ scene, city, onRunOver }) {
  const rng = mulberry32(city.seed + 17);
  const root = new THREE.Group();
  scene.add(root);

  const vehicles = [];
  const keys = new Set();
  const hit = new Set(); // run-over debounce: one hit per encounter
  let driven = null;
  let time = 0;

  function buildMesh(kind) {
    const spec = VEHICLE_SPECS[kind];
    const g = new THREE.Group();
    const color = spec.colors[Math.floor(rng() * spec.colors.length)];
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w, spec.h, spec.l),
      new THREE.MeshLambertMaterial({ color })
    );
    body.position.y = spec.h / 2 + 0.3;
    g.add(body);

    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.25, 10);
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1c1c1e });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set((sx * spec.w) / 2, 0.35, sz * (spec.l / 2 - 0.6));
        g.add(wheel);
      }
    }

    // Emergency vehicles get pulsing light boxes on the roof.
    const lights = [];
    if (spec.emergency) {
      for (const sx of [-1, 1]) {
        const mat = new THREE.MeshLambertMaterial({
          color: 0x222222,
          emissive: sx < 0 ? 0xff2222 : 0x2244ff,
          emissiveIntensity: 1,
        });
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.5), mat);
        box.position.set((sx * spec.w) / 4, spec.h + 0.45, 0);
        g.add(box);
        lights.push(mat);
      }
    }
    return { group: g, lights };
  }

  function place(v) {
    if (v.axis === "z") {
      v.x = v.lane;
      v.z = v.pos;
    } else {
      v.z = v.lane;
      v.x = v.pos;
    }
    v.group.position.set(v.x, 0, v.z);
    v.group.rotation.y = headingFor(v.axis, v.dir);
  }

  // Spawn the traffic pool: every kind twice, random lane/dir/offset.
  for (let k = 0; k < SPAWN_COUNT; k++) {
    const kind = SPAWN_KINDS[k % SPAWN_KINDS.length];
    const spec = VEHICLE_SPECS[kind];
    const axis = rng() < 0.5 ? "z" : "x";
    const dir = rng() < 0.5 ? 1 : -1;
    const i = Math.floor(rng() * city.blocks);
    const { group, lights } = buildMesh(kind);
    root.add(group);
    const v = {
      id: `v${k}`,
      kind,
      axis,
      dir,
      lane: laneFixed(city, i, axis, dir),
      pos: rng() * city.worldSize,
      speed: spec.speed[0] + rng() * (spec.speed[1] - spec.speed[0]),
      spec,
      group,
      lights,
      phase: rng() * Math.PI * 2,
      heading: 0,
      x: 0,
      z: 0,
    };
    place(v);
    vehicles.push(v);
  }

  // Driving constants: acceleration, braking, coast friction, steering rate.
  const ACCEL = 9;
  const BRAKE = 16;
  const FRICTION = 7;
  const STEER = 2.4;
  const REVERSE_MAX = 5;

  function driveStep(dt, v) {
    const throttle =
      (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    const steer =
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) -
      (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0);

    if (throttle > 0) v.speed = Math.min(v.speed + ACCEL * dt, v.spec.max);
    else if (throttle < 0) v.speed = Math.max(v.speed - BRAKE * dt, -REVERSE_MAX);
    else {
      const s = Math.sign(v.speed);
      v.speed -= s * FRICTION * dt;
      if (Math.sign(v.speed) !== s) v.speed = 0;
    }
    // Steering scales with speed so the car cannot spin in place.
    if (Math.abs(v.speed) > 0.2) {
      const grip = Math.min(1, Math.abs(v.speed) / 4);
      v.heading += steer * STEER * grip * Math.sign(v.speed) * dt;
    }
    v.x = wrapCoord(v.x + Math.sin(v.heading) * v.speed * dt, city.worldSize);
    v.z = wrapCoord(v.z + Math.cos(v.heading) * v.speed * dt, city.worldSize);
    v.group.position.set(v.x, 0, v.z);
    v.group.rotation.y = v.heading;
  }

  // Put a freely-driven vehicle back onto the nearest lane so traffic keeps
  // looping when the player exits.
  function resumeOnLanes(v) {
    let bestAxis = "z";
    let bestI = 0;
    let bestD = Infinity;
    for (let i = 0; i < city.blocks; i++) {
      const c = laneCenter(city, i);
      const dz = Math.abs(v.x - c); // distance to a vertical road
      const dx = Math.abs(v.z - c); // distance to a horizontal road
      if (dz < bestD) {
        bestD = dz;
        bestAxis = "z";
        bestI = i;
      }
      if (dx < bestD) {
        bestD = dx;
        bestAxis = "x";
        bestI = i;
      }
    }
    v.axis = bestAxis;
    v.dir =
      bestAxis === "z"
        ? Math.cos(v.heading) >= 0
          ? 1
          : -1
        : Math.sin(v.heading) >= 0
          ? 1
          : -1;
    v.lane = laneFixed(city, bestI, bestAxis, v.dir);
    v.pos = wrapCoord(bestAxis === "z" ? v.z : v.x, city.worldSize);
    v.heading = headingFor(bestAxis, v.dir);
    v.speed = v.spec.speed[0];
    place(v);
  }

  function onKeyDown(e) {
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function update(dt, player) {
    time += dt;
    for (const v of vehicles) {
      if (v === driven) continue;
      v.pos = stepPos(v.pos, v.dir, v.speed, dt, city.worldSize);
      place(v);
      for (const m of v.lights) {
        m.emissiveIntensity = 0.4 + 0.6 * Math.abs(Math.sin(time * 6 + v.phase));
      }
    }

    if (driven) {
      driveStep(dt, driven);
      // Keep the player object on the vehicle so the camera/rig follow.
      if (player) {
        player.position.x = driven.x;
        player.position.z = driven.z;
      }
      return;
    }

    // Run-over: one callback per encounter; the debounce clears once the
    // vehicle is well clear again.
    if (player && player.onFoot) {
      for (const v of vehicles) {
        const d = dist2D(v.x, v.z, player.position.x, player.position.z);
        if (d < RUN_OVER_DIST && v.speed > MIN_RUN_SPEED) {
          if (!hit.has(v.id)) {
            hit.add(v.id);
            if (onRunOver) onRunOver(v);
          }
        } else if (d > RUN_OVER_DIST * 3) {
          hit.delete(v.id);
        }
      }
    }
  }

  function enterNearest(playerPos) {
    if (driven) return null;
    const v = nearestVehicle(vehicles, playerPos.x, playerPos.z, ENTER_DIST);
    if (!v) return null;
    driven = v;
    v.heading = headingFor(v.axis, v.dir);
    v.speed = 0;
    hit.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return v;
  }

  function exitVehicle() {
    if (!driven) return;
    resumeOnLanes(driven);
    driven = null;
    hit.clear();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  }

  function dispose() {
    exitVehicle();
    scene.remove(root);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  return {
    update,
    enterNearest,
    exitVehicle,
    isDriving: () => driven !== null,
    drivingVehicle: () => driven,
    dispose,
  };
}
