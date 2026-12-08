// Character rigs + third-person controls.
//
// The Character model is a vendored Quaternius glTF (Superhero pack). Its
// rig shares 66/67 bone names with the Universal Animation Library, so the
// UAL1 clips (Idle_Loop, Walk_Loop, Sprint_Loop) bind to it directly via an
// AnimationMixer — no retargeting needed. NPC rigs are SkeletonUtils clones
// of the same loaded glTF (see createRigFromAssets).
//
// Movement is GTA-style: WASD/arrows relative to the camera, Shift to run,
// the character turns to face travel, the camera follows from behind with
// smoothing, and building footprints (city.js AABBs, expanded by the
// character radius) block movement with axis-separated sliding.
//
// Skin tone: the pack ships Light/Dark base-color textures per sex; the
// Character's race maps to a tone (character.js RACE_SKIN) and the base-color
// map is swapped accordingly. Hair and clothing arrive with the wardrobe
// phase.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const WALK_SPEED = 2.2; // m/s
const RUN_SPEED = 4.5;
const RADIUS = 0.5; // character collision radius
const CAM_DIST = 6;
const CAM_HEIGHT = 3.2;
const CAM_LOOK_HEIGHT = 1.4;
const BLEND = 0.25; // seconds, animation crossfade
const CLIPS = { idle: "Idle_Loop", walk: "Walk_Loop", run: "Sprint_Loop" };
const ANIM_URL = "./assets/characters/animations/UAL1_Standard.glb";

const toneTextureCache = new Map();

function loadToneTexture(loader, url) {
  if (!toneTextureCache.has(url)) {
    toneTextureCache.set(url, loader.load(url));
  }
  return toneTextureCache.get(url);
}

// Swap each base-color map for the requested skin-tone variant of this sex.
export function applySkinTone(root, sexPart, tone, loader) {
  root.traverse((obj) => {
    const mat = obj.material;
    if (!mat || !mat.map) return;
    const src = mat.map.image?.src ?? "";
    if (!/_(Light|Dark)/.test(src)) return;
    const url = `./assets/characters/textures/T_Superhero_${sexPart}_${
      tone === "dark" ? "Dark" : "Light"
    }.png`;
    mat.map = loadToneTexture(loader, url);
    mat.needsUpdate = true;
  });
}

// Loads the character glTF and the UAL clip library once; shared by the
// player rig and every NPC clone.
export async function loadCharacterAssets(modelUrl) {
  const loader = new GLTFLoader();
  const sexPart = /male/i.test(modelUrl) ? "Male" : "Female";
  const [charGltf, animGltf] = await Promise.all([
    loader.loadAsync(modelUrl),
    loader.loadAsync(ANIM_URL),
  ]);
  return { loader, sexPart, charGltf, animGltf };
}

function makeMixer(group, animGltf) {
  const mixer = new THREE.AnimationMixer(group);
  const actions = {};
  for (const [state, clipName] of Object.entries(CLIPS)) {
    const clip = animGltf.animations.find((c) => c.name === clipName);
    if (!clip) throw new Error(`UAL1 missing clip ${clipName}`);
    actions[state] = mixer.clipAction(clip);
  }
  actions.idle.play();
  let current = actions.idle;
  function setLocomotion(state) {
    const next = actions[state];
    if (!next || next === current) return;
    current.fadeOut(BLEND);
    next.reset().fadeIn(BLEND).play();
    current = next;
  }
  return { mixer, setLocomotion };
}

// A rig from already-loaded assets: a skinned clone positioned in the scene.
export function createRigFromAssets({ scene, assets, tone = "light", position }) {
  const group = cloneSkinned(assets.charGltf.scene);
  applySkinTone(group, assets.sexPart, tone, assets.loader);
  if (position) group.position.copy(position);
  scene.add(group);
  const { mixer, setLocomotion } = makeMixer(group, assets.animGltf);
  return { group, mixer, setLocomotion };
}

// The player's rig.
export async function createCharacterRig({ scene, modelUrl, tone = "light" }) {
  const assets = await loadCharacterAssets(modelUrl);
  return createRigFromAssets({ scene, assets, tone });
}

function blocked(city, x, z) {
  for (const b of city.buildings) {
    if (
      x > b.x - RADIUS &&
      x < b.x + b.w + RADIUS &&
      z > b.z - RADIUS &&
      z < b.z + b.d + RADIUS
    ) {
      return true;
    }
  }
  return false;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Keyboard-driven third-person rig: movement, collision, facing, camera.
export function createThirdPersonControls({ camera, rig, city }) {
  const keys = new Set();
  const onKeyDown = (e) => {
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    keys.add(e.code);
  };
  const onKeyUp = (e) => keys.delete(e.code);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  const pos = new THREE.Vector3();
  let yaw = 0;
  let camYaw = 0;
  const look = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const desired = new THREE.Vector3();
  let autoTarget = null;

  function update(dt) {
    const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    const s = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");

    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    right.crossVectors(fwd, UP);

    const move = new THREE.Vector3()
      .addScaledVector(fwd, f)
      .addScaledVector(right, s);
    // Autopilot: walk toward the assigned target when no keys are held.
    if (autoTarget && move.lengthSq() === 0) {
      const dx = autoTarget.x - pos.x;
      const dz = autoTarget.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6) autoTarget = null;
      else move.set(dx / d, 0, dz / d);
    }
    const moving = move.lengthSq() > 0;
    if (moving) {
      move.normalize();
      const speed = running ? RUN_SPEED : WALK_SPEED;
      const nx = pos.x + move.x * speed * dt;
      const nz = pos.z + move.z * speed * dt;
      // Axis-separated: slide along walls instead of sticking.
      if (!blocked(city, nx, pos.z)) pos.x = nx;
      if (!blocked(city, pos.x, nz)) pos.z = nz;
      pos.x = Math.max(1, Math.min(city.worldSize - 1, pos.x));
      pos.z = Math.max(1, Math.min(city.worldSize - 1, pos.z));
      yaw += wrapAngle(Math.atan2(move.x, move.z) - yaw) * (1 - Math.exp(-12 * dt));
      rig.setLocomotion(running ? "run" : "walk");
    } else {
      rig.setLocomotion("idle");
    }

    rig.group.position.set(pos.x, 0, pos.z);
    rig.group.rotation.y = yaw;
    rig.mixer.update(dt);

    // Follow camera: behind the character, smoothed.
    camYaw += wrapAngle(yaw - camYaw) * (1 - Math.exp(-5 * dt));
    desired.set(
      pos.x - Math.sin(camYaw) * CAM_DIST,
      CAM_HEIGHT,
      pos.z - Math.cos(camYaw) * CAM_DIST
    );
    const k = 1 - Math.exp(-6 * dt);
    camera.position.lerp(desired, k);
    look.lerp(new THREE.Vector3(pos.x, CAM_LOOK_HEIGHT, pos.z), k);
    camera.lookAt(look);
  }

  function dispose() {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  }

  return {
    update,
    dispose,
    position: pos,
    setAutoTarget(x, z) {
      autoTarget = { x, z };
    },
    clearAutoTarget() {
      autoTarget = null;
    },
  };
}