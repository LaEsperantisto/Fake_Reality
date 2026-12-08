// Walkable building interiors. Rooms are laid out in a chain along +X, each
// a walled rectangle with a doorway gap in the shared wall; walking through a
// gap transitions to the next room (rig snaps to the doorway). While open the
// parent hides the city group and skips its own controls — this module
// listens for WASD itself, gated on isOpen(). Interactive fixtures expose
// actions via actionAt() (parent polls on its E key) and via the onAction
// callback fired from this module's own E-key handler. Pure layout data is
// exported as ROOM_LAYOUTS for headless testing.

import * as THREE from "three";

const WALL_H = 3;
const WALL_T = 0.3;
const DOOR_W = 1.6; // doorway gap width
const DOOR_H = 2.2; // lintel above the gap
const DOOR_REACH = 0.9; // how close to a wall counts as "at the doorway"
const RIG_R = 0.45; // rig collision radius against walls
const SPEED = 3.2; // m/s inside a room
const ACTIVATE_R = 1.3; // stand-within distance for a fixture action
const CAM_DIST = 5.5;
const CAM_HEIGHT = 3.4;

// Fixture kinds: a tinted box (plus a pillow for beds) with an optional
// action the parent can trigger when the player stands in front of it.
const FURNITURE = {
  bed:          { color: 0x7a8fb5, w: 1.6, d: 2.1, h: 0.55, action: "nap",      label: "Nap" },
  sofa:         { color: 0x9a6a4f, w: 2.2, d: 0.9, h: 0.7 },
  toilet:       { color: 0xf2f2f0, w: 0.5, d: 0.7, h: 0.7,  action: "bathroom", label: "Use the bathroom" },
  sink:         { color: 0xe8e8e6, w: 0.6, d: 0.5, h: 0.85 },
  shower:       { color: 0xbfe0e8, w: 0.9, d: 0.9, h: 2.1,  action: "shower",   label: "Shower" },
  desk:         { color: 0x8a6b4f, w: 1.6, d: 0.8, h: 0.75, action: "work",     label: "Work" },
  classDesk:    { color: 0xb08a5a, w: 1.1, d: 0.6, h: 0.72, action: "class",    label: "Attend class" },
  chair:        { color: 0x6b6f76, w: 0.5, d: 0.5, h: 0.5 },
  stylingChair: { color: 0x333338, w: 0.7, d: 0.7, h: 1.0,  action: "cut",      label: "Get a haircut" },
  reception:    { color: 0x7c6248, w: 2.6, d: 0.8, h: 1.05 },
  bench:        { color: 0x8a6b4f, w: 1.8, d: 0.5, h: 0.45 },
  board:        { color: 0x2f4a3a, w: 3.0, d: 0.1, h: 1.2 },
  counter:      { color: 0x5a4632, w: 2.4, d: 0.7, h: 1.0 },
  locker:       { color: 0x3e5c8a, w: 0.6, d: 0.5, h: 1.8 },
  divider:      { color: 0xaab4bd, w: 1.7, d: 0.08, h: 1.4 },
  mirror:       { color: 0xcfe4ee, w: 1.0, d: 0.08, h: 1.4 },
  tv:           { color: 0x22242a, w: 1.4, d: 0.15, h: 0.9 },
};

// Room layouts: a chain of rooms, each `width` wide and `depth` deep (z from
// 0 at the front wall to depth at the back). Furniture x/z are room-local.
// Doorway gaps are always centred on the shared wall at z = depth/2.
export const ROOM_LAYOUTS = {
  house: {
    depth: 7, wall: 0xd8cbb8,
    rooms: [
      { name: "Living Room", width: 8, tint: 0xb99a72, furniture: [
        { kind: "sofa", x: 2.4, z: 1.4 }, { kind: "chair", x: 5.6, z: 1.3 },
        { kind: "tv", x: 4.0, z: 6.4 } ] },
      { name: "Bedroom", width: 6, tint: 0x9a7a5c, furniture: [
        { kind: "bed", x: 1.7, z: 1.5 }, { kind: "chair", x: 4.6, z: 5.6 } ] },
      { name: "Bathroom", width: 5, tint: 0xcfd6d4, furniture: [
        { kind: "toilet", x: 1.1, z: 1.1 }, { kind: "sink", x: 3.0, z: 0.9 },
        { kind: "shower", x: 4.1, z: 5.7 } ] },
    ],
  },
  apartment: {
    depth: 7, wall: 0xcabfae,
    rooms: [
      { name: "Living Room", width: 7, tint: 0xad8f6d, furniture: [
        { kind: "sofa", x: 2.2, z: 1.4 }, { kind: "chair", x: 5.0, z: 1.3 },
        { kind: "tv", x: 3.5, z: 6.4 } ] },
      { name: "Bedroom", width: 5.5, tint: 0x8f7256, furniture: [
        { kind: "bed", x: 1.6, z: 1.5 }, { kind: "chair", x: 4.2, z: 5.5 } ] },
      { name: "Bathroom", width: 4.5, tint: 0xc6cdcb, furniture: [
        { kind: "toilet", x: 1.0, z: 1.1 }, { kind: "sink", x: 2.8, z: 0.9 },
        { kind: "shower", x: 3.7, z: 5.6 } ] },
    ],
  },
  office: {
    depth: 7, wall: 0xb8c2c9,
    rooms: [
      { name: "Reception", width: 7, tint: 0x8f9aa3, furniture: [
        { kind: "reception", x: 3.5, z: 1.6 },
        { kind: "chair", x: 1.8, z: 5.6 }, { kind: "chair", x: 2.8, z: 5.6 },
        { kind: "chair", x: 3.8, z: 5.6 } ] },
      { name: "Open Cubicle Floor", width: 10, tint: 0x9aa5ad, furniture: [
        { kind: "desk", x: 2, z: 1.6 }, { kind: "desk", x: 5, z: 1.6 }, { kind: "desk", x: 8, z: 1.6 },
        { kind: "desk", x: 2, z: 5.4 }, { kind: "desk", x: 5, z: 5.4 }, { kind: "desk", x: 8, z: 5.4 },
        { kind: "divider", x: 3.5, z: 3.5 }, { kind: "divider", x: 6.5, z: 3.5 } ] },
    ],
  },
  school: {
    depth: 7, wall: 0xd9c9b8,
    rooms: [
      { name: "Classroom", width: 10, tint: 0xb99a72, furniture: [
        { kind: "board", x: 5, z: 0.4 },
        { kind: "classDesk", x: 2, z: 2.6 }, { kind: "classDesk", x: 4, z: 2.6 },
        { kind: "classDesk", x: 6, z: 2.6 }, { kind: "classDesk", x: 8, z: 2.6 },
        { kind: "classDesk", x: 2, z: 5.0 }, { kind: "classDesk", x: 4, z: 5.0 },
        { kind: "classDesk", x: 6, z: 5.0 }, { kind: "classDesk", x: 8, z: 5.0 } ] },
      { name: "Corridor", width: 8, tint: 0xa8a294, furniture: [
        { kind: "bench", x: 2, z: 1.1 }, { kind: "bench", x: 5.6, z: 1.1 },
        { kind: "bench", x: 2, z: 5.9 }, { kind: "bench", x: 5.6, z: 5.9 },
        { kind: "locker", x: 6.6, z: 0.6 }, { kind: "locker", x: 7.2, z: 0.6 } ] },
    ],
  },
  hospital: {
    depth: 7, wall: 0xe4e8e6,
    rooms: [
      { name: "Ward", width: 8, tint: 0xdfe4e2, furniture: [
        { kind: "bed", x: 1.8, z: 1.6 }, { kind: "bed", x: 5.6, z: 1.6 },
        { kind: "sink", x: 0.9, z: 5.8 }, { kind: "chair", x: 7.0, z: 5.6 } ] },
      { name: "Clinic Office", width: 6, tint: 0xd2d8d6, furniture: [
        { kind: "desk", x: 3.0, z: 1.5 }, { kind: "chair", x: 1.2, z: 5.5 },
        { kind: "sink", x: 5.2, z: 0.9 } ] },
    ],
  },
  salon: {
    depth: 7, wall: 0xe3d3dc,
    rooms: [
      { name: "Shop Floor", width: 8, tint: 0xc9a8b8, furniture: [
        { kind: "stylingChair", x: 2.0, z: 1.8 }, { kind: "stylingChair", x: 5.0, z: 1.8 },
        { kind: "mirror", x: 2.0, z: 0.35 }, { kind: "mirror", x: 5.0, z: 0.35 },
        { kind: "counter", x: 4.0, z: 6.0 } ] },
      { name: "Private Styling Room", width: 5, tint: 0xd8bcc8, furniture: [
        { kind: "stylingChair", x: 2.5, z: 2.6 }, { kind: "sink", x: 4.3, z: 0.9 } ] },
    ],
  },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color })
  );
  m.position.set(x, y, z);
  return m;
}

// Wall across the full depth at x = xb, with a doorway gap and lintel.
function wallWithGap(group, xb, depth, gap0, gap1, color) {
  const seg = (z0, z1) =>
    group.add(box(WALL_T, WALL_H, z1 - z0, color, xb, WALL_H / 2, (z0 + z1) / 2));
  seg(0, gap0);
  seg(gap1, depth);
  const lintelH = WALL_H - DOOR_H;
  group.add(box(WALL_T, lintelH, DOOR_W, color, xb, DOOR_H + lintelH / 2, (gap0 + gap1) / 2));
}

// Room-name label as a canvas-texture sprite.
function makeLabel(text) {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "rgba(20,20,26,0.72)";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#f2f2ee";
  ctx.font = "bold 54px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 66);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv) })
  );
  sprite.scale.set(3.2, 0.8, 1);
  return sprite;
}

// Build the whole interior group plus room/fixture records for movement.
function buildInterior(layout) {
  const group = new THREE.Group();
  const D = layout.depth;
  const gap0 = D / 2 - DOOR_W / 2;
  const gap1 = D / 2 + DOOR_W / 2;
  const total = layout.rooms.reduce((a, r) => a + r.width, 0);
  const rooms = [];
  const fixtures = [];
  let x = 0;

  layout.rooms.forEach((room, i) => {
    const x0 = x;
    const x1 = x + room.width;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(room.width, D),
      new THREE.MeshLambertMaterial({ color: room.tint })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((x0 + x1) / 2, 0.01, D / 2);
    group.add(floor);

    for (const f of room.furniture) {
      const spec = FURNITURE[f.kind];
      group.add(box(spec.w, spec.h, spec.d, spec.color, x0 + f.x, spec.h / 2, f.z));
      if (f.kind === "bed") {
        group.add(box(spec.w * 0.7, 0.12, 0.4, 0xf4f4f0, x0 + f.x, spec.h + 0.06, f.z - spec.d / 2 + 0.35));
      }
      if (spec.action) {
        // Action spot: just in front of the fixture (+z), clamped into the room.
        fixtures.push({
          action: spec.action,
          label: spec.label,
          room: i,
          x: clamp(x0 + f.x, x0 + RIG_R, x1 - RIG_R),
          z: clamp(f.z + spec.d / 2 + 0.55, RIG_R, D - RIG_R),
        });
      }
    }

    const label = makeLabel(room.name);
    label.position.set((x0 + x1) / 2, 2.4, D / 2);
    group.add(label);

    rooms.push({ name: room.name, x0, x1 });
    x = x1;
  });

  // Perimeter: solid outer left/right walls, gapped walls between rooms,
  // front/back walls.
  group.add(box(WALL_T, WALL_H, D, layout.wall, 0, WALL_H / 2, D / 2));
  group.add(box(WALL_T, WALL_H, D, layout.wall, total, WALL_H / 2, D / 2));
  for (let i = 1; i < rooms.length; i++) {
    wallWithGap(group, rooms[i].x0, D, gap0, gap1, layout.wall);
  }
  group.add(box(total + WALL_T, WALL_H, WALL_T, layout.wall, total / 2, WALL_H / 2, -WALL_T / 2));
  group.add(box(total + WALL_T, WALL_H, WALL_T, layout.wall, total / 2, WALL_H / 2, D + WALL_T / 2));

  return { group, rooms, fixtures };
}

function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.dispose();
      m.dispose();
    }
  });
}

// The interior currently open (at most one), so the top-level actionAt()
// export can resolve fixture actions without an instance handle.
let activeInteriors = null;

// The fixture action available at a world position in the open interior,
// or null. The parent polls this each frame (or uses the onAction callback).
export function actionAt(playerPos) {
  return activeInteriors ? activeInteriors.actionAt(playerPos) : null;
}

export function createInteriors({ scene, rig, onAction, camera }) {
  let kind = null;
  let group = null;
  let rooms = [];
  let fixtures = [];
  let depth = 7;
  let roomIndex = 0;

  const pos = new THREE.Vector3();
  let yaw = 0;
  let camYaw = 0;
  const keys = new Set();

  const onKeyDown = (e) => {
    if (!kind) return;
    if (e.code === "KeyE") {
      const a = actionAt(pos);
      if (a && onAction) onAction(a.id);
      return;
    }
    keys.add(e.code);
  };
  const onKeyUp = (e) => keys.delete(e.code);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function open(k) {
    const layout = ROOM_LAYOUTS[k];
    if (!layout) return;
    if (kind) close();
    kind = k;
    depth = layout.depth;
    const built = buildInterior(layout);
    group = built.group;
    rooms = built.rooms;
    fixtures = built.fixtures;
    scene.add(group);
    roomIndex = 0;
    pos.set((rooms[0].x0 + rooms[0].x1) / 2, 0, depth / 2);
    yaw = 0;
    camYaw = 0;
    keys.clear();
    rig.group.position.set(pos.x, 0, pos.z);
    rig.group.rotation.y = 0;
    rig.setLocomotion("idle");
    activeInteriors = api;
  }

  function close() {
    if (!kind) return;
    scene.remove(group);
    disposeGroup(group);
    group = null;
    kind = null;
    rooms = [];
    fixtures = [];
    if (activeInteriors === api) activeInteriors = null;
    rig.setLocomotion("idle");
  }

  // Movement inside the current room; doorway crossings transition rooms.
  // World axes: W = -Z, S = +Z, A = -X, D = +X.
  function update(dt) {
    if (!kind) return;
    const f =
      (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    const s =
      (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const moving = f !== 0 || s !== 0;
    if (moving) {
      let mx = s;
      let mz = -f;
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      const nx = pos.x + mx * SPEED * dt;
      const nz = pos.z + mz * SPEED * dt;
      const gap0 = depth / 2 - DOOR_W / 2;
      const gap1 = depth / 2 + DOOR_W / 2;
      const inGap = nz >= gap0 && nz <= gap1;
      const room = rooms[roomIndex];
      const goingRight = mx > 0.01;
      const goingLeft = mx < -0.01;
      if (roomIndex < rooms.length - 1 && inGap && goingRight && nx >= room.x1 - DOOR_REACH) {
        roomIndex += 1;
        pos.x = room.x1 + WALL_T / 2 + RIG_R; // snap through the doorway
        pos.z = nz;
      } else if (roomIndex > 0 && inGap && goingLeft && nx <= room.x0 + DOOR_REACH) {
        roomIndex -= 1;
        pos.x = room.x0 - WALL_T / 2 - RIG_R;
        pos.z = nz;
      } else {
        pos.x = clamp(nx, room.x0 + RIG_R, room.x1 - RIG_R);
        pos.z = clamp(nz, RIG_R, depth - RIG_R);
      }
      yaw += wrapAngle(Math.atan2(mx, mz) - yaw) * (1 - Math.exp(-12 * dt));
      rig.setLocomotion("walk");
    } else {
      rig.setLocomotion("idle");
    }

    rig.group.position.set(pos.x, 0, pos.z);
    rig.group.rotation.y = yaw;
    rig.mixer.update(dt);

    if (camera) {
      camYaw += wrapAngle(yaw - camYaw) * (1 - Math.exp(-5 * dt));
      camera.position.set(
        pos.x - Math.sin(camYaw) * CAM_DIST,
        CAM_HEIGHT,
        pos.z - Math.cos(camYaw) * CAM_DIST
      );
      camera.lookAt(pos.x, 1.4, pos.z);
    }
  }

  // The fixture action available at a world position, or null.
  function actionAt(playerPos) {
    if (!kind || !playerPos) return null;
    for (const f of fixtures) {
      if (Math.hypot(playerPos.x - f.x, playerPos.z - f.z) < ACTIVATE_R) {
        return { id: f.action, label: f.label, room: rooms[f.room].name };
      }
    }
    return null;
  }

  function roomLabel() {
    return kind ? rooms[roomIndex].name : "";
  }

  function dispose() {
    close();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  }

  const api = { open, close, isOpen: () => kind !== null, update, actionAt, roomLabel, dispose };
  return api;
}