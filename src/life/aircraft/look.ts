import * as THREE from "three";

export { LAMPS, lamps, paint, trail } from "./distant-flight-shader.ts";

const REACH = 24000;
export const pulled = `vec3 pulled(vec3 seen) { return seen * min(1.0, ${REACH.toFixed(1)} / length(seen)); }`;

export const clear = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: 0x8fa6b4,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
