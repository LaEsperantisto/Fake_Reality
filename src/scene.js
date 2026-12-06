// Three.js scene: renderer, sky/lighting, and the city mesh built from a
// generated city (see src/city.js). Buildings are boxes tinted by kind;
// parks are open grass; roads are strips in the grid gaps.
//
// Rendering choices for a browser game that must run anywhere: Lambert
// materials (no PBR cost), no shadow maps, fog for depth. Pure geometry —
// character rigs live in src/controls.js.

import * as THREE from "three";

export const KIND_COLORS = {
  house: 0xc8a87c,
  apartment: 0xa9603e,
  shop: 0x4e88c6,
  office: 0x8fa3b0,
  school: 0xb0553f,
  hospital: 0xe8e8e4,
  police: 0x3e5c8a,
};

const SKY = 0x87b5d9;
const GROUND = 0x6a7a52;
const ROAD = 0x3a3a3e;
const GRASS = 0x4f7a3a;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  return renderer;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 140, 420);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x666655, 0.9);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(80, 120, 40);
  scene.add(hemi, sun);
  return scene;
}

// Static city geometry. Roads fill the grid gaps; every block without a
// building becomes a park (the generator's "park" kind plus margins).
export function buildCityGroup(city) {
  const group = new THREE.Group();
  const size = city.worldSize;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size + 300, size + 300),
    new THREE.MeshLambertMaterial({ color: GROUND })
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  const roadMat = new THREE.MeshLambertMaterial({ color: ROAD });
  const roadGeoV = new THREE.PlaneGeometry(city.road, size);
  const roadGeoH = new THREE.PlaneGeometry(size, city.road);
  for (let i = 0; i < city.blocks; i++) {
    const c = i * city.pitch - city.road / 2;
    const v = new THREE.Mesh(roadGeoV, roadMat);
    v.rotation.x = -Math.PI / 2;
    v.position.set(c, 0.01, size / 2);
    group.add(v);
    const h = new THREE.Mesh(roadGeoH, roadMat);
    h.rotation.x = -Math.PI / 2;
    h.position.set(size / 2, 0.012, c);
    group.add(h);
  }

  const occupied = new Set();
  for (const b of city.buildings) {
    occupied.add(`${Math.floor(b.x / city.pitch)},${Math.floor(b.z / city.pitch)}`);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      new THREE.MeshLambertMaterial({ color: KIND_COLORS[b.kind] ?? 0x999999 })
    );
    mesh.position.set(b.x + b.w / 2, b.h / 2, b.z + b.d / 2);
    group.add(mesh);
  }

  const grassGeo = new THREE.PlaneGeometry(city.block, city.block);
  const grassMat = new THREE.MeshLambertMaterial({ color: GRASS });
  for (let i = 0; i < city.blocks; i++) {
    for (let j = 0; j < city.blocks; j++) {
      if (occupied.has(`${i},${j}`)) continue;
      const park = new THREE.Mesh(grassGeo, grassMat);
      park.rotation.x = -Math.PI / 2;
      park.position.set(i * city.pitch + city.block / 2, 0.02, j * city.pitch + city.block / 2);
      group.add(park);
    }
  }

  return group;
}