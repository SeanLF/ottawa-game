import { blend } from "../draw/wave";
import { uFront, waveField } from "../draw/wave.glsl.js";
import * as THREE from "three";
import look from "./look.json";

/** x: how much the neon city shines, which is less by day, y: how wet, z: how much its haze glows, w: how much of it stands, at any hour. */
export const uNeon = { value: { x: 0, y: 0, z: 0, w: 0 } };
export const WIDE = 256,
  TEXEL = 3,
  LOW = 20,
  SPAN = 120,
  FULL = 3;
/** The lights of the streets seen from above, one texel for 3 m: the root of their colour, and how high they hang. */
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
export const glow = lightMap(),
  streetGlow = lightMap();
/** x, y: the corner of that picture, z: one metre of it, w: how much the lamps of an ordinary street shine on what stands in it, 0 by day and in the neon city, which has its own light. It is a record because three copies a plain number into each material when it is compiled. */
export const uNeonBox = { value: { x: 0, y: 0, z: 1 / (WIDE * TEXEL), w: 0 } };
const uNeonMap = { value: glow };
/** The reflection in the wet ground (see mirror.ts), and one pixel of the picture as a share of it; z: whether there is one. */
export const pond: { value: THREE.Texture | null } = { value: null },
  pondAt = { value: { x: 0, y: 0, z: 0, w: 0 } };
/** A ground that the rain makes a mirror: give the material WET as defines and WETTED as uniforms. */
export const WET = { STANDARD: "", WETGROUND: "" },
  WETTED = { uPond: pond, uPondAt: pondAt };
export const uNeonFull = { value: new THREE.Vector4() };
const uNeonEnds = { value: new THREE.Vector2() };
export const neonWaveUniforms = { uFront, uNeon, uNeonEnds, uNeonFull };
export const uStreetBox = { value: new THREE.Vector4(0, 0, 1 / (WIDE * TEXEL), 0) };
export const neons = { ...neonWaveUniforms, uNeonMap, uNeonBox, uStreetBox, uStreetMap: { value: streetGlow } };
export const neonWave = (): boolean => uFront.value.w !== 0 && uNeonEnds.value.x !== uNeonEnds.value.y;
export const neonStrength = (x: number, y: number, channel: "x" | "w"): number => {
  if (!uFront.value.w) return uNeon.value[channel];
  const { x: from, y: to } = uNeonEnds.value;
  const edge = uFront.value,
    share = THREE.MathUtils.smoothstep(edge.z - Math.hypot(x - edge.x, y - edge.y), 0, blend);
  return uNeonFull.value[channel] * THREE.MathUtils.lerp(from, to, share);
};
export const neonField = `${waveField}
uniform vec4 uNeon; uniform vec2 uNeonEnds; uniform vec4 uNeonFull;
vec4 neonHere(vec2 p) {
  if (uFront.w == 0.0) return uNeon;
  return uNeonFull * cityMix(p, vec3(0.0, uNeonEnds));
}`;
const vec = (c: string) => {
  const { r, g, b } = new THREE.Color(c);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(", ")})`;
};
const hues = `vec3 hueOf(float k) { int n = int(mod(k, ${look.colours.length}.0) + 0.01); ${look.colours.map((c, k) => `if (n == ${k}) return ${vec(c)};`).join(" ")} return vec3(1.0); }`;
/** The air of the neon city between the eye and a tower: thick and lit from below at the foot, a cloud round the highest tops. */
export const AIR = `vec3 neonAir(vec3 c, vec3 at) {
  vec3 to = at - cameraPosition; float far = length(to), low = exp(-max(0.5 * (at.y + cameraPosition.y) - 70.0, 0.0) / 85.0), high = max(at.y - 70.0, 0.0);
  float drift = snowN(at.xz * 0.006 + uT * 0.01 + at.y * 0.004), veil = 1.0 - exp(-far * (0.00050 + 0.00150 * low)), cloud = smoothstep(210.0, 400.0, high + 110.0 * drift - 40.0) * 0.82;
  vec3 glow = mix(vec3(0.010, 0.032, 0.040), vec3(0.085, 0.052, 0.026), exp(-high / 60.0) * 0.8);
  return mix(mix(c, glow, veil), vec3(0.016, 0.034, 0.040), cloud * smoothstep(60.0, 500.0, far));
}
`;
export const install = (): void => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical, THREE.ShaderLib.lambert])
    Object.assign(s.uniforms, neons);
  THREE.ShaderChunk.common += `
${neonField}
uniform vec4 uNeonBox; uniform sampler2D uNeonMap; uniform vec4 uStreetBox; uniform sampler2D uStreetMap;
#ifdef WETGROUND
uniform sampler2D uPond; uniform vec4 uPondAt; float drains = 0.0;
#endif
${hues}
/** Colour of the lights over a place, and how high they hang. */
vec4 lightsAt(sampler2D map1, vec4 boxN, vec2 p, float blur) { vec2 q = (p - boxN.xy) * boxN.z, e = abs(q - 0.5); vec4 g = textureLod(map1, q, blur); g.rgb *= g.rgb * ${FULL}.0 * (1.0 - smoothstep(0.42, 0.49, max(e.x, e.y))); return vec4(g.rgb, ${LOW}.0 + g.a * ${SPAN}.0); }
/** The light behind a window: every room its own colour. own, 0 to 1, is the room. */
vec3 neonPane(vec3 room, float own, float strength) {
  if (strength < 0.004) return room;
  if (own < 0.88) return room * mix(vec3(1.0), vec3(1.12, 0.80, 0.52), strength);
  vec3 t = vec3(0.42, 0.95, 1.0);
  return mix(room, dot(room, vec3(0.35, 0.45, 0.2)) * t * 1.35, strength);
}`;
  THREE.ShaderChunk.aomap_fragment += `
#if defined(STANDARD) || defined(LAMBERT)
if (uNeonBox.w > 0.004) {
  vec3 atL = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, upL = inverseTransformDirection(normal, viewMatrix); vec2 pL = vec2(atL.x, -atL.z); vec4 lampL = lightsAt(uStreetMap, uStreetBox, pL + vec2(upL.x, -upL.z) * 2.0, 0.0);
  float ordinary = uFront.w == 0.0 ? 1.0 : 1.0 - clamp(cityMix(pL, uOld.xyz) + neonHere(pL).w, 0.0, 1.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * lampL.rgb * exp(-max(atL.y - lampL.a, 0.0) / 3.5) * (0.35 + 0.5 * min(1.0 + upL.y, 1.0)) * uNeonBox.w * ordinary * 1.25;
}
if (uNeon.x > 0.004 || (uFront.w != 0.0 && max(uNeonEnds.x, uNeonEnds.y) > 0.0)) {
  vec3 atN = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; vec4 localN = neonHere(vec2(atN.x, -atN.z));
  if (localN.x > 0.004) {
  vec3 upN = inverseTransformDirection(normal, viewMatrix);
  vec4 lampN = lightsAt(uNeonMap, uNeonBox, vec2(atN.x, -atN.z) + vec2(upN.x, -upN.z) * 3.0, 1.1); float highN = abs(atN.y - lampN.a);
#ifdef LAMBERT
  float hueN = 0.35, muchN = 2.4;
#else
  float hueN = 0.72, muchN = 0.8;
#endif
  vec3 fallN = mix(vec3(dot(lampN.rgb, vec3(0.3, 0.5, 0.2))), lampN.rgb, hueN); fallN *= fallN / (fallN + 0.35);
  reflectedLight.indirectDiffuse += (diffuseColor.rgb + 0.012) * fallN * (exp(-highN / 6.0) + 0.22 * exp(-highN / 26.0)) * (0.85 - 0.35 * upN.y) * muchN * localN.x;
#ifdef STANDARD
  vec3 toN = atN - cameraPosition; float farN = length(toN); toN /= max(farN, 1e-3);
#ifdef WETGROUND
  float flatN = smoothstep(0.88, 0.97, abs(normalize(cross(dFdx(atN), dFdy(atN))).y)), wetN = localN.y * uPondAt.z * flatN * (1.0 - drains);
  if (wetN > 0.01) {
    float nearN = 1.0 - smoothstep(25.0, 90.0, farN), poolN = smoothstep(0.52, 0.64, snowN(atN.xz * 0.21) * 0.66 + snowN(atN.xz * 0.83) * 0.26 + snowN(atN.xz * 5.0) * 0.08), faceN = 1.0 - clamp(-toN.y, 0.0, 1.0), fresN = 0.07 + 0.93 * faceN * faceN * faceN;
    vec2 dropN = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 cellN = atN.xz * (1.3 + 0.9 * float(k)) + 17.0 * float(k), idN = floor(cellN), inN = fract(cellN) - 0.5; float ageN = fract(uT * 0.9 + snowH(idN)), ringN = length(inN) - 0.46 * ageN; dropN += inN * exp(-ringN * ringN * 900.0) * (1.0 - ageN) * step(0.45, snowH(idN + floor(uT * 0.9 + snowH(idN)))); }
    vec2 waveN = (vec2(snowN(atN.xz * 4.0 + uT * 0.6), snowN(atN.zx * 4.0 + 31.0 - uT * 0.5)) - 0.5) * 0.0035 + (vec2(snowH(floor(atN.xz * 90.0)), snowH(floor(atN.zx * 90.0))) - 0.5) * vec2(0.004, 0.012) * (1.0 - poolN) * (1.0 - smoothstep(5.0, 22.0, farN)) + dropN * 0.07 * nearN * poolN, uvN = gl_FragCoord.xy * uPondAt.xy + waveN;
    float roughN = mix(0.24, 0.045, poolN), shiftN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sumW = 0.0; vec3 sumN = vec3(0.0);
    for (int k = 0; k < 10; k++) { float tN = (float(k) + shiftN) / 10.0 * 2.0 - 1.0, wN = exp(-tN * tN * 2.6); vec2 qN = uvN + vec2(0.0, tN * abs(tN) * roughN); sumN += texture2D(uPond, clamp(qN, 0.002, 0.998)).rgb * wN; sumW += wN; }
    reflectedLight.indirectDiffuse *= 1.0 - 0.55 * wetN; reflectedLight.directDiffuse *= 1.0 - 0.55 * wetN; reflectedLight.indirectSpecular *= 1.0 - 0.8 * wetN;
    totalEmissiveRadiance += sumN / sumW * fresN * mix(0.55, 1.1, poolN) * wetN;
  }
#endif
  if (farN > 12.0) { vec3 midN = cameraPosition + toN * min(farN * 0.6, 140.0); totalEmissiveRadiance += lightsAt(uNeonMap, uNeonBox, vec2(midN.x, -midN.z), 5.0).rgb * localN.z * (1.0 - exp(-(farN - 12.0) / 170.0)) * exp(-max(atN.y - lampN.a, 0.0) / 26.0); }
#endif
  }
}
#endif`;
};
