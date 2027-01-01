import * as THREE from "three";

export const ROW = 16,
  BASE = 8;
export const uThin = { value: 0 },
  uSprout = { value: 0 },
  uNearer = { value: 1 };
export const uBeach = { value: new THREE.Vector4(0, 0, 512, 0) },
  uEdges = { value: new THREE.DataTexture(new Uint8Array(8), 2, 2, THREE.RGFormat) };
uEdges.value.needsUpdate = true;
export const uSheet = { value: new THREE.Vector4(1, 1, 0, 0) };
