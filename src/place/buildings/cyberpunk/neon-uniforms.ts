import * as THREE from "three";
import { uFront, uNeon, uNeonEnds, uNeonFull } from "../../../base/core/shared-uniforms.ts";
import { blend } from "../../../base/drawing/wave.ts";

export { uNeon, uNeonFull };
export const WIDE = 256,
  TEXEL = 3,
  LOW = 20,
  SPAN = 120,
  FULL = 3;
const lightMap = (): THREE.DataTexture => {
  const map = new THREE.DataTexture(new Uint8Array(WIDE * WIDE * 4), WIDE, WIDE, THREE.RGBAFormat);
  return Object.assign(map, {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
    clone: () => map,
  });
};
export const glow = lightMap();
export const uNeonBox = { value: { x: 0, y: 0, z: 1 / (WIDE * TEXEL), w: 0 } };
export const neonWaveUniforms = { uFront, uNeon, uNeonEnds, uNeonFull };
export const neonWave = (): boolean => uFront.value.w !== 0 && uNeonEnds.value.x !== uNeonEnds.value.y;
export const neonStrength = (x: number, y: number, channel: "x" | "w"): number => {
  if (!uFront.value.w) return uNeon.value[channel];
  const { x: from, y: to } = uNeonEnds.value;
  const edge = uFront.value,
    share = THREE.MathUtils.smoothstep(edge.z - Math.hypot(x - edge.x, y - edge.y), 0, blend);
  return uNeonFull.value[channel] * THREE.MathUtils.lerp(from, to, share);
};
