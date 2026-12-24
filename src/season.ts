import * as THREE from "three";
import type { Season } from "./light";

export const uSeason = { value: { x: 0, y: 0, z: 0, w: 0 } }, uNight = { value: 0 };
export const AIM: Record<Season, [snow: number, autumn: number, spring: number, bare: number]> = { spring: [0, 0, 1, 0], summer: [0, 0, 0, 0], autumn: [0, 1, 0, 0.1], winter: [1, 0, 0, 1] };
export const install = () => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical]) Object.assign(s.uniforms, { uSeason, uNight });
  THREE.ShaderChunk.common += `
uniform vec4 uSeason; uniform float uNight; float ploughed = 0.0;
float snowH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(snowH(i), snowH(i + vec2(1, 0)), f.x), mix(snowH(i + vec2(0, 1)), snowH(i + vec2(1, 1)), f.x), f.y); }`;
  THREE.ShaderChunk.normal_fragment_maps += `
#ifdef STANDARD
if (uSeason.x > 0.004 && ploughed < 0.99) {
  vec3 upS = inverseTransformDirection(normal, viewMatrix), atS = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; float lumpS = snowN(atS.xz * 0.9) * 0.6 + snowN(atS.xz * 3.7) * 0.4, coverS = smoothstep(0.42, 0.72, upS.y + (lumpS - 0.5) * 0.4) * smoothstep(0.0, 0.35, uSeason.x * (1.0 - ploughed) * 1.35 - lumpS * 0.35);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92) * (0.93 + 0.09 * lumpS), coverS); roughnessFactor = mix(roughnessFactor, 0.82, coverS); metalnessFactor *= 1.0 - coverS;
}
#endif`;
};
