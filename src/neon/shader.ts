import * as THREE from "three";
import look from "./look.json";

/** x: how much of the neon city is there, y: how wet, z: how much its haze glows. */
export const uNeon = { value: { x: 0, y: 0, z: 0, w: 0 } };
export const WIDE = 256, TEXEL = 3, LOW = 20, SPAN = 120, FULL = 3;
/** The lights of the streets seen from above, one texel for 3 m: the root of their colour, and how high they hang. */
export const glow = new THREE.DataTexture(new Uint8Array(WIDE * WIDE * 4), WIDE, WIDE, THREE.RGBAFormat);
Object.assign(glow, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, clone: () => glow });
export const uNeonMap = { value: glow }, uNeonBox = { value: { x: 0, y: 0, z: 1 / (WIDE * TEXEL), w: 0 } };
export const neons = { uNeon, uNeonMap, uNeonBox };
const vec = (c: string) => { const { r, g, b } = new THREE.Color(c); return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(", ")})`; };
export const hues = `vec3 hueOf(float k) { int n = int(mod(k, ${look.colours.length}.0) + 0.01); ${look.colours.map((c, k) => `if (n == ${k}) return ${vec(c)};`).join(" ")} return vec3(1.0); }`;
/** The air of the neon city between the eye and a tower: thick and lit from below at the foot, a cloud round the highest tops. */
export const AIR = `vec3 neonAir(vec3 c, vec3 at) {
  vec3 to = at - cameraPosition; float far = length(to), low = exp(-max(0.5 * (at.y + cameraPosition.y) - 70.0, 0.0) / 85.0), high = max(at.y - 70.0, 0.0);
  float drift = snowN(at.xz * 0.006 + uT * 0.01 + at.y * 0.004), veil = 1.0 - exp(-far * (0.00050 + 0.00150 * low)), cloud = smoothstep(210.0, 400.0, high + 110.0 * drift - 40.0) * 0.82;
  vec3 glow = mix(vec3(0.010, 0.032, 0.040), vec3(0.085, 0.052, 0.026), exp(-high / 60.0) * 0.8);
  return mix(mix(c, glow, veil), vec3(0.016, 0.034, 0.040), cloud * smoothstep(60.0, 500.0, far));
}
`;
const STEPS = 7;
export const install = (): void => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical, THREE.ShaderLib.lambert]) Object.assign(s.uniforms, neons);
  THREE.ShaderChunk.common += `
uniform vec4 uNeon; uniform vec4 uNeonBox; uniform sampler2D uNeonMap;
${hues}
/** Colour of the lights over a place, and how high they hang. */
vec4 neonAt(vec2 p, float blur) { vec2 q = (p - uNeonBox.xy) * uNeonBox.z, e = abs(q - 0.5); vec4 g = textureLod(uNeonMap, q, blur); g.rgb *= g.rgb * ${FULL}.0 * (1.0 - smoothstep(0.42, 0.49, max(e.x, e.y))); return vec4(g.rgb, ${LOW}.0 + g.a * ${SPAN}.0); }
/** The light behind a window: every room its own colour. own, 0 to 1, is the room. */
vec3 neonPane(vec3 room, float own) {
  if (uNeon.x < 0.004) return room;
  if (own < 0.88) return room * mix(vec3(1.0), vec3(1.12, 0.80, 0.52), uNeon.x);
  vec3 t = vec3(0.42, 0.95, 1.0);
  return mix(room, dot(room, vec3(0.35, 0.45, 0.2)) * t * 1.35, uNeon.x);
}`;
  THREE.ShaderChunk.aomap_fragment += `
#if defined(STANDARD) || defined(LAMBERT)
if (uNeon.x > 0.004) {
  vec3 atN = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, upN = inverseTransformDirection(normal, viewMatrix);
  vec4 lampN = neonAt(vec2(atN.x, -atN.z) + vec2(upN.x, -upN.z) * 3.0, 1.1); float highN = abs(atN.y - lampN.a);
#ifdef LAMBERT
  float hueN = 0.35, muchN = 2.4;
#else
  float hueN = 0.72, muchN = 0.8;
#endif
  vec3 fallN = mix(vec3(dot(lampN.rgb, vec3(0.3, 0.5, 0.2))), lampN.rgb, hueN); fallN *= fallN / (fallN + 0.35);
  reflectedLight.indirectDiffuse += (diffuseColor.rgb + 0.012) * fallN * (exp(-highN / 6.0) + 0.22 * exp(-highN / 26.0)) * (0.85 - 0.35 * upN.y) * muchN * uNeon.x;
#ifdef STANDARD
  vec3 toN = atN - cameraPosition; float farN = length(toN), flatN = smoothstep(0.90, 0.985, upN.y); toN /= max(farN, 1e-3);
  float wetN = uNeon.y * flatN * (1.0 - smoothstep(130.0, 260.0, farN));
  if (wetN > 0.01) {
    float poolN = smoothstep(0.42, 0.60, snowN(atN.xz * 0.33) * 0.7 + snowN(atN.xz * 1.4) * 0.3), roughN = mix(0.09, 0.012, poolN); vec2 waveN = vec2(snowN(atN.xz * 5.0), snowN(atN.zx * 5.0 + 31.0)) - 0.5;
    vec3 backN = reflect(toN, normalize(vec3(waveN.x * roughN, 1.0, waveN.y * roughN))); float runN = max(length(backN.xz), 1e-3), steepN = max(backN.y, 0.015) / runN; vec2 wayN = backN.xz / runN; float tN = 2.2 * (0.92 + 0.16 * snowH(gl_FragCoord.xy)); vec3 sumN = vec3(0.0);
    for (int k = 0; k < ${STEPS}; k++) { vec2 pN = atN.xz + wayN * tN; vec4 gN = neonAt(vec2(pN.x, -pN.y), 0.2 * float(k)); float zN = atN.y + tN * steepN - gN.a, bandN = 2.4 + tN * mix(0.24, 0.07, poolN); sumN += gN.rgb * exp(-zN * zN / (bandN * bandN)) * (1.0 + 0.35 * float(k)); tN *= 1.55; }
    float faceN = 1.0 - clamp(-toN.y, 0.0, 1.0), fresN = 0.03 + 0.97 * faceN * faceN * faceN * faceN;
    reflectedLight.indirectDiffuse *= 1.0 - 0.4 * wetN; reflectedLight.directDiffuse *= 1.0 - 0.4 * wetN;
    totalEmissiveRadiance += (sumN * sumN / (sumN + 0.7) * 0.95 + vec3(0.005, 0.014, 0.017)) * fresN * mix(0.35, 1.25, poolN) * wetN;
  }
  if (farN > 12.0) { vec3 midN = cameraPosition + toN * min(farN * 0.6, 140.0); totalEmissiveRadiance += neonAt(vec2(midN.x, -midN.z), 5.0).rgb * uNeon.z * (1.0 - exp(-(farN - 12.0) / 170.0)) * exp(-max(atN.y - lampN.a, 0.0) / 26.0); }
#endif
}
#endif`;
};
