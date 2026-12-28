import * as THREE from "three";

export const LATE = 1000;
export const uRoads = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture },
  uRoadsAt = { value: new THREE.Vector4(0, 0, 0, 0) };
uRoads.value.needsUpdate = true;
