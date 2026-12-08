// Clothing — garment meshes worn by the Character rig.
//
// The rig is the vendored Quaternius Superhero glTF (see src/controls.js):
// ~1.8 m tall, origin at the feet, +Y up, facing +Z (verified from the
// model's bind pose: eyes/toes sit at +Z). Garments are static child groups
// fitted to the idle pose (legs straight, arms at the sides) — they are NOT
// skinned, they simply ride along with the rig group.
//
// Pure Three module: no DOM, no clock. Body landmarks in BODY were measured
// from the posed rig mesh (skin-weighted bind-pose vertices).

import * as THREE from "three";
import { itemById } from "./wardrobe.js";

// Body landmarks (metres, rig-local space, origin at the feet).
export const BODY = {
  hipRadius: 0.19, // half-width of the hip cross-section (skirt waistband)
  hipY: 0.92, // widest point of the hips
  waistY: 1.08,
  chestY: 1.28,
  shoulderY: 1.44,
  neckY: 1.5,
  headY: 1.68, // head centre
  headRadius: 0.105,
  kneeY: 0.48,
  ankleY: 0.06,
  legOffsetX: 0.09, // each leg's centreline, ±X
};

// Base garment colours per shape id. `tone` (see buildGarment) may override
// or tint them; the catalog itself carries no colours.
const COLORS = {
  tee: 0xd9d9d9,
  shirt: 0x7d9cbe,
  jeans: 0x3e5c8a,
  trousers: 0x4a4a52,
  jacket: 0x6b4f3a,
  sneakers: 0xe8e8e4,
  boots: 0x54402e,
  cap: 0x8a3b2e,
  skirt: 0xa84f63,
  dress: 0x5a7d5a,
  sole: 0x2e2e30,
};

const TONE_SCALE = { light: 1.0, medium: 0.85, dark: 0.7 };

// Resolve the material colour for a garment part: an explicit hex number
// wins; a tone hint ("light"/"medium"/"dark", as used for skin) scales the
// base colour's brightness; undefined keeps the base colour.
function garmentColor(baseHex, tone) {
  if (typeof tone === "number") return tone;
  const color = new THREE.Color(baseHex);
  const scale = TONE_SCALE[tone];
  if (scale !== undefined) color.multiplyScalar(scale);
  return color;
}

function lambert(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

// A cylinder stretched in Z to hug the body's elliptical cross-section.
function torsoTube(rTop, rBottom, yBottom, yTop, color, depthRatio = 0.72) {
  const h = yTop - yBottom;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, 20, 1, false),
    lambert(color),
  );
  mesh.scale.z = depthRatio;
  mesh.position.y = (yBottom + yTop) / 2;
  return mesh;
}

// A tapered tube between two points (used for sleeves and trouser legs).
function tube(from, to, rFrom, rTo, color) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTo, rFrom, len, 14, 1, false),
    lambert(color),
  );
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.position.copy(a).addScaledVector(dir, len / 2);
  return mesh;
}

function box(w, h, d, color) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
}

// Skirt: a flared surface of revolution from the hip waistband down to the
// hem, with vertical fold ridges — radial sinusoidal displacement that ramps
// in below the waistband, so the waistband stays exactly at the hip radius
// and the hem ring oscillates around the flare radius. Built as a custom
// BufferGeometry grid (rows of rings), double-sided so the inside shows.
export const SKIRT_FOLDS = 12; // fold ridges around the skirt
export const SKIRT_FOLD_AMP = 0.014; // metres, fold amplitude at the hem

function skirtSurface(color, { waistY, hemY, waistRadius, hemRadius, folds, foldAmp }) {
  const ROWS = 14;
  const SEGMENTS = 48;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS; // 0 at waistband, 1 at hem
    const y = waistY + (hemY - waistY) * t;
    const base = waistRadius + (hemRadius - waistRadius) * t;
    const amp = foldAmp * t; // folds ramp in from the waistband
    for (let s = 0; s <= SEGMENTS; s++) {
      const theta = (s / SEGMENTS) * Math.PI * 2;
      const r = base + amp * Math.sin(folds * theta);
      positions.push(r * Math.cos(theta), y, r * Math.sin(theta));
    }
  }
  for (let i = 0; i < ROWS; i++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const a = i * (SEGMENTS + 1) + s;
      const b = a + SEGMENTS + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, lambert(color, { side: THREE.DoubleSide }));
  return mesh;
}

// The full skirt garment: flared fold surface + a waistband ring.
function buildSkirt(color, { waistY = BODY.hipY, hemY = 0.58, hemRadius = 0.3 } = {}) {
  const group = new THREE.Group();
  group.name = "skirt";
  group.add(
    skirtSurface(color, {
      waistY,
      hemY,
      waistRadius: BODY.hipRadius,
      hemRadius,
      folds: SKIRT_FOLDS,
      foldAmp: SKIRT_FOLD_AMP,
    }),
  );
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(BODY.hipRadius + 0.006, BODY.hipRadius + 0.006, 0.035, 24, 1, true),
    lambert(color),
  );
  band.position.y = waistY - 0.012;
  group.add(band);
  return group;
}

// One shoe: foot block + darker sole. `shaftY` raises a boot shaft.
function buildShoe(color, soleColor, { shaftTop = 0 } = {}) {
  const foot = new THREE.Group();
  const body = box(0.1, 0.075, 0.32, color);
  body.position.set(0, 0.045 + 0.01, 0.02);
  foot.add(body);
  const sole = box(0.11, 0.028, 0.34, soleColor);
  sole.position.set(0, 0.014, 0.02);
  foot.add(sole);
  if (shaftTop > 0) {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.078, shaftTop, 14, 1, false),
      lambert(color),
    );
    shaft.position.set(0, shaftTop / 2 + 0.05, -0.02);
    foot.add(shaft);
  }
  return foot;
}

function buildCap(color) {
  const group = new THREE.Group();
  group.name = "cap";
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    lambert(color),
  );
  dome.position.y = BODY.headY + 0.045;
  group.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 20), lambert(color));
  brim.position.set(0, BODY.headY + 0.05, 0.115);
  brim.rotation.x = -0.18; // tip the front edge down a little
  group.add(brim);
  return group;
}

// Garment builders keyed by the catalog `shape` field. Each returns a
// THREE.Group in rig-local space (origin at the feet, facing +Z).
const BUILDERS = {
  tee(color) {
    const g = new THREE.Group();
    g.add(torsoTube(0.16, 0.175, 0.95, 1.47, color));
    for (const side of [-1, 1]) {
      g.add(tube([side * 0.15, 1.42, 0], [side * 0.21, 1.18, 0], 0.06, 0.055, color));
    }
    return g;
  },
  shirt(color) {
    const g = new THREE.Group();
    g.add(torsoTube(0.165, 0.185, 0.9, 1.48, color));
    for (const side of [-1, 1]) {
      g.add(tube([side * 0.16, 1.42, 0], [side * 0.2, 0.84, 0], 0.06, 0.05, color));
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 20), lambert(color));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = BODY.neckY + 0.01;
    g.add(collar);
    return g;
  },
  jeans(color) {
    const g = new THREE.Group();
    g.add(torsoTube(0.17, 0.185, 0.82, 1.06, color, 0.75));
    for (const side of [-1, 1]) {
      g.add(
        tube(
          [side * BODY.legOffsetX, 0.88, 0],
          [side * (BODY.legOffsetX + 0.005), BODY.ankleY + 0.01, 0],
          0.085,
          0.065,
          color,
        ),
      );
    }
    return g;
  },
  trousers(color) {
    const g = new THREE.Group();
    g.add(torsoTube(0.168, 0.18, 0.84, 1.08, color, 0.75));
    for (const side of [-1, 1]) {
      g.add(
        tube(
          [side * BODY.legOffsetX, 0.9, 0],
          [side * BODY.legOffsetX, BODY.ankleY + 0.01, 0],
          0.088,
          0.075,
          color,
        ),
      );
    }
    return g;
  },
  jacket(color) {
    const g = new THREE.Group();
    g.add(torsoTube(0.175, 0.2, 0.85, 1.5, color, 0.75));
    for (const side of [-1, 1]) {
      g.add(tube([side * 0.17, 1.44, 0], [side * 0.22, 0.86, 0], 0.065, 0.055, color));
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 10, 20), lambert(color));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = BODY.neckY + 0.02;
    g.add(collar);
    return g;
  },
  sneakers(color) {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const shoe = buildShoe(color, COLORS.sole);
      shoe.position.x = side * BODY.legOffsetX;
      g.add(shoe);
    }
    return g;
  },
  boots(color) {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const shoe = buildShoe(color, COLORS.sole, { shaftTop: 0.24 });
      shoe.position.x = side * BODY.legOffsetX;
      g.add(shoe);
    }
    return g;
  },
  cap(color) {
    return buildCap(color);
  },
  skirt(color) {
    return buildSkirt(color);
  },
  dress(color) {
    const g = new THREE.Group();
    g.name = "dress";
    // Fitted bodice from the hips to the shoulders…
    g.add(torsoTube(0.15, BODY.hipRadius, 0.9, 1.46, color));
    // …over the same flared, fold-ridged skirt as the standalone skirt,
    // hung a little longer.
    g.add(buildSkirt(color, { hemY: 0.42, hemRadius: 0.36 }));
    return g;
  },
};

// Build the garment mesh group for a catalog item. `tone` optionally tints:
// a hex number replaces the garment colour entirely, or a tone hint string
// ("light"/"medium"/"dark") scales the base colour's brightness.
export function buildGarment(item, tone) {
  const shape = item.shape ?? item.id;
  const builder = BUILDERS[shape];
  if (!builder) throw new Error(`clothing: no garment builder for shape "${shape}"`);
  const color = garmentColor(COLORS[shape] ?? 0xcccccc, tone);
  const group = builder(color);
  group.name = `garment:${item.id}`;
  return group;
}

// Attach/update the garments for the equipped map ({slot: itemId|null}) on a
// rig group. Existing garment children are tracked on
// rigGroup.userData.wardrobeGroups; only changed slots are rebuilt.
export function applyWardrobe(rigGroup, equipped, tone) {
  const state = (rigGroup.userData.wardrobeGroups ??= new Map());
  for (const [slot, itemId] of Object.entries(equipped)) {
    const current = state.get(slot);
    if (current && current.itemId === itemId) continue;
    if (current) {
      rigGroup.remove(current.group);
      state.delete(slot);
    }
    if (!itemId) continue;
    const item = itemById(itemId);
    if (!item) continue;
    const group = buildGarment(item, tone);
    rigGroup.add(group);
    state.set(slot, { itemId, group });
  }
}

// Remove every garment group from a rig group.
export function clearWardrobe(rigGroup) {
  const state = rigGroup.userData.wardrobeGroups;
  if (!state) return;
  for (const { group } of state.values()) rigGroup.remove(group);
  state.clear();
}