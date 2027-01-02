import * as THREE from "three";

export const holder = (...tone: number[]): THREE.DataTexture =>
  Object.assign(new THREE.DataTexture(new Uint8Array(tone), 1, 1), {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    needsUpdate: true,
  });
