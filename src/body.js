// Body detail meshes: age/sex-dependent chest shape and groin detail, fitted
// to the posed rig (landmarks measured in src/clothing.js BODY). Detail only
// appears while the Character is nude — clothed slots cover the body.
//
// Pure Three module: no DOM, no clock.

import * as THREE from "three";
import { BODY } from "./clothing.js";

const SKIN = { light: 0xe8b89a, medium: 0xc68d5e, dark: 0x8a5a3a };

// Chest development 0..1: nothing before 10, full by ~18 (glossary: Body).
export function chestSize(sex, ageYears) {
  if (sex !== "female" || ageYears < 10) return 0;
  return Math.min(1, (ageYears - 10) / 8);
}

export function updateBodyDetails(rigGroup, { sex, ageYears, nude, tone = "light" }) {
  const state = (rigGroup.userData.bodyDetails ??= {});
  const size = nude ? chestSize(sex, ageYears) : 0;

  if (size > 0) {
    if (!state.chest) {
      const mat = new THREE.MeshLambertMaterial({ color: SKIN[tone] ?? SKIN.light });
      const g = new THREE.Group();
      for (const sx of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), mat);
        m.position.set(sx * 0.085, BODY.chestY - 0.06, 0.09);
        m.scale.set(1, 0.85, 0.8);
        g.add(m);
      }
      g.name = "body:chest";
      rigGroup.add(g);
      state.chest = g;
    }
    const s = 0.7 + 0.6 * size;
    state.chest.scale.set(s, s, s);
  } else if (state.chest) {
    rigGroup.remove(state.chest);
    state.chest = null;
  }

  if (nude) {
    if (!state.groin) {
      const mat = new THREE.MeshLambertMaterial({ color: SKIN[tone] ?? SKIN.light });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat);
      m.position.set(0, BODY.hipY - 0.12, 0.06);
      m.scale.set(1, 0.7, 0.7);
      m.name = "body:groin";
      rigGroup.add(m);
      state.groin = m;
    }
  } else if (state.groin) {
    rigGroup.remove(state.groin);
    state.groin = null;
  }
}