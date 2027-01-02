import * as THREE from "three/webgpu";

export const stand = (value: number): THREE.DataTexture =>
  Object.assign(new THREE.DataTexture(new Uint8Array(4).fill(value), 1, 1), {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    needsUpdate: true,
  });
