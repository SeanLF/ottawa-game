import * as THREE from "three";

export const uSeason = { value: { x: 0, y: 0, z: 0, w: 0 } },
  uGarden = { value: { x: 0, y: 0, z: 0, w: 0 } },
  uNight = { value: 0 },
  uWet = { value: 0 };
/** Set by src/day: hours each kind of shop still stays open (below 0: shut since), and the share of offices and of homes with a light on. */
export const uShut = { value: new Float32Array(12).fill(12) },
  uLit = { value: new Float32Array([1, 1]) };
export const install = () => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical])
    Object.assign(s.uniforms, { uSeason, uNight, uWet, uShut, uLit });
  THREE.ShaderChunk.common += `
uniform vec4 uSeason; uniform float uNight; uniform float uWet; uniform float uShut[12]; uniform float uLit[2]; float ploughed = 0.0;
/** 1 while the shop of this room code is open, 0 when it is shut; own, 0 to 1, lets neighbours differ by half an hour. */
float openNow(float code, float own) { return smoothstep(-0.04, 0.04, uShut[int(clamp(floor(code / 4.0 + 0.01), 0.0, 11.0))] + (own - 0.5) * 0.5); }
float snowH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(snowH(i), snowH(i + vec2(1, 0)), f.x), mix(snowH(i + vec2(0, 1)), snowH(i + vec2(1, 1)), f.x), f.y); }`;
  THREE.ShaderChunk.normal_fragment_maps += `
#ifdef STANDARD
if (uSeason.x > 0.004 && ploughed < 0.99) {
  vec3 upS = inverseTransformDirection(normal, viewMatrix), atS = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; float lumpS = snowN(atS.xz * 0.9) * 0.6 + snowN(atS.xz * 3.7) * 0.4, coverS = smoothstep(0.42, 0.72, upS.y + (lumpS - 0.5) * 0.4) * smoothstep(0.0, 0.35, uSeason.x * (1.0 - ploughed) * 1.35 - lumpS * 0.35);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92) * (0.93 + 0.09 * lumpS), coverS); roughnessFactor = mix(roughnessFactor, 0.82, coverS); metalnessFactor *= 1.0 - coverS;
}
#endif`;
  THREE.ShaderChunk.normal_fragment_maps += `
#ifdef STANDARD
if (uWet > 0.004) {
  vec3 upW = inverseTransformDirection(normal, viewMatrix), atW = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; float flatW = smoothstep(0.55, 0.95, upW.y), poolW = smoothstep(0.52, 0.66, snowN(atW.xz * 0.35) * 0.7 + snowN(atW.xz * 1.3) * 0.3) * step(0.985, upW.y), softW = 1.0 - uSeason.x;
  diffuseColor.rgb *= 1.0 - uWet * (0.16 + 0.24 * flatW) * softW; roughnessFactor = mix(roughnessFactor, mix(0.5, 0.06, poolW), uWet * flatW * softW);
}
#endif`;
};
