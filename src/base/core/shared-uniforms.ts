import * as THREE from "three";

export const uFront = { value: new THREE.Vector4(0, 0, 0, 0) };
export const uWave = { value: new THREE.Vector4(0, 0, 0, 1) };
export const uNeon = { value: { x: 0, y: 0, z: 0, w: 0 } };
export const uNeonFull = { value: new THREE.Vector4() };
export const uNeonEnds = { value: new THREE.Vector2() };
export const uOld = { value: { x: 0, y: 0, z: 0, w: 0 } };
export const uSeason = { value: { x: 0, y: 0, z: 0, w: 0 } },
  uGarden = { value: { x: 0, y: 0, z: 0, w: 0 } },
  uNight = { value: 0 },
  uWet = { value: 0 },
  uIce = { value: 0 },
  uSky = { value: { x: 0, y: 0, z: 0, w: 0 } };
export const uShut = { value: new Float32Array(12).fill(12) },
  uLit = { value: new Float32Array([1, 1]) };
