import * as THREE from "three";
import { sunWay } from "../core";
import { develop, LAYERS, levels, STEP, WIDE } from "./shaders";
import { stored } from "./probes";

export const uLook = { value: { x: 0, y: 0.5, z: 860, w: 940 } };
const uniforms = { uLook, uLand: { value: stored.land }, uSunset: { value: stored.hidden }, uV0: { value: stored.volume[0] }, uV1: { value: stored.volume[1] }, uV2: { value: stored.volume[2] }, uSunWay: { value: sunWay } };
const read = `
uniform vec4 uLook; uniform highp sampler2D uLand; uniform highp sampler2D uSunset; uniform highp sampler3D uV0; uniform highp sampler3D uV1; uniform highp sampler3D uV2; uniform vec3 uSunWay;
struct Traced { vec3 even; mat3 lean; };
${levels}
${develop}
Traced traced(vec3 at, vec3 n) {
  vec2 p = vec2(at.x, -at.z) + vec2(n.x, -n.z) * ${(STEP * 0.45).toFixed(2)}; float above = at.y - textureLod(uLand, p / ${WIDE}.0, 0.0).r, level = levelOf(above) + max(n.y, 0.0) * 0.8 * smoothstep(2.5, 7.0, above);
  vec3 q = vec3(p / ${WIDE}.0, (level + 0.5) / ${LAYERS}.0); vec4 a = textureLod(uV0, q, 0.0), b = textureLod(uV1, q, 0.0), c = textureLod(uV2, q, 0.0); return Traced(a.rgb, mat3(vec3(a.a, b.rg), c.gba, -vec3(b.ba, c.r)));
}
float sunFar(vec3 at, vec3 n, vec3 seat) {
  vec2 off = abs(seat.xy * 2.0 - 1.0); float out1 = max(smoothstep(0.86, 0.98, max(off.x, off.y)), step(1.0, seat.z)) * uLook.x; if (out1 <= 0.0) return 1.0;
  vec3 p = at + n * 1.2; vec2 s = textureLod(uSunset, vec2(p.x, -p.z) / ${WIDE}.0, 0.0).rg; float open = smoothstep(s.r - 0.3, s.r + 0.7, p.y + 0.5) * mix(0.35, 1.0, smoothstep(s.g - 1.0, s.g + 1.0, p.y));
  return mix(1.0, open, out1 * (1.0 - smoothstep(uLook.z, uLook.w, distance(at.xz, cameraPosition.xz))));
}`;
const LIT = "#if defined( STANDARD ) || defined( LAMBERT )", SHADOW = /(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]+;)/;
/** Every corner used to hand four numbers to its pixels for the shadow. A pixel knows where it is and how it leans, so it works them out itself: a phone keeps all that corners hand over in memory. */
const CORNER = "varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];", PLACE = "vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;", LIGHT = "directionalLightShadow = directionalLightShadows[ i ];";
const swap = (name: "shadowmap_pars_vertex" | "shadowmap_vertex" | "shadowmap_pars_fragment" | "lights_fragment_begin", from: string, to: string): void => {
  const was = THREE.ShaderChunk[name];
  if (!was.includes(from)) throw new Error(`three moved its shadow line in ${name}`);
  THREE.ShaderChunk[name] = was.replace(from, `\n${LIT}\n${to}\n#else\n${from}\n#endif\n`);
};
const light = (): void => {
  swap("shadowmap_pars_vertex", CORNER, "");
  swap("shadowmap_vertex", PLACE, "");
  swap("shadowmap_pars_fragment", CORNER, "uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ]; vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];");
  swap("lights_fragment_begin", LIGHT, `${LIGHT}\nvDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * vec4( seenAt + inverseTransformDirection( nonPerturbedNormal, viewMatrix ) * directionalLightShadow.shadowNormalBias, 1.0 );`);
};
export const install = () => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical, THREE.ShaderLib.lambert]) Object.assign(s.uniforms, uniforms);
  const chunk = THREE.ShaderChunk;
  light();
  if (!SHADOW.test(chunk.lights_fragment_begin)) throw new Error("three moved its shadow line");
  chunk.lights_pars_begin += `\n${LIT}\n${read}\n#endif`;
  chunk.lights_fragment_begin = `${LIT}\nvec3 seenAt = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz, seenUp = inverseTransformDirection( normal, viewMatrix );\n#endif\n${chunk.lights_fragment_begin.replace(SHADOW, `$1\n${LIT}\ndirectLight.color *= sunFar( seenAt, seenUp, vDirectionalShadowCoord[ i ].xyz );\n#endif`)}`;
  chunk.aomap_fragment += `
${LIT}
if (uLook.x > 0.0) {
  float held = uLook.x * (1.0 - smoothstep(uLook.z, uLook.w, distance(seenAt.xz, cameraPosition.xz))); Traced here = traced(seenAt, seenUp);
  vec3 fill1 = develop(max(here.even + 0.6667 * (here.lean * seenUp), here.even * 0.12), uLook.y);
  #ifdef STANDARD
  vec3 flat1 = (irradiance + iblIrradiance) * RECIPROCAL_PI; reflectedLight.indirectDiffuse += diffuseColor.rgb * (fill1 - flat1) * held;
  vec3 back1 = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); float open1 = dot(max(here.even + here.lean * back1, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722)) / max(uLook.y, 1e-4); open1 = sqrt(clamp(open1, 0.0, 1.0)); reflectedLight.indirectSpecular *= mix(1.0, open1, held);
  totalEmissiveRadiance *= mix(1.0, clamp(0.10 + 0.35 * open1 + 0.75 * dot(fill1, vec3(0.2126, 0.7152, 0.0722)) / max(uLook.y, 1e-4), 0.12, 1.0), held * (1.0 - uNight));
  #else
  vec3 flat1 = irradiance * RECIPROCAL_PI; reflectedLight.indirectDiffuse *= mix(vec3(1.0), clamp(fill1 / max(flat1, vec3(1e-4)), 0.0, 3.0), held);
  #endif
}
#endif`;
};
