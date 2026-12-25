import * as THREE from "three";
import { patch } from "../core";
import { sky } from "../facade.glsl.js";
import { LAMPS, lamps, LIT } from "./lamps";
import type { World } from "./rows";

const come: Record<World, string> = { today: "1.0 - smoothstep(0.35, 0.95, dreamAt(rootP))", solarpunk: "smoothstep(0.35, 0.95, dreamAt(rootP))", both: "1.0" };
export const skin = (world: World) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), `placed ${world}`, "varying vec3 vAtP; varying float vSeedP; varying float vLookP;", `
vec2 rootP = vec2(batchingMatrix[3].x, -batchingMatrix[3].z); transformed *= max(0.0001, ${come[world]}); vAtP = position; vSeedP = hash2(floor(rootP * 4.0)); vLookP = color.a * 10.0; if (vLookP > 9.12 && vLookP < 9.4) transformed = mix(transformed, vec3(0.0, 0.5, 0.0), wintered(uGarden.w, vSeedP));`, `
varying vec3 vAtP; varying float vSeedP; varying float vLookP;
${LAMPS}
${sky} vec3 clothP(float k) { return k < 0.17 ? vec3(0.62, 0.36, 0.07) : k < 0.34 ? vec3(0.50, 0.15, 0.08) : k < 0.5 ? vec3(0.07, 0.24, 0.16) : k < 0.67 ? vec3(0.70, 0.62, 0.46) : k < 0.84 ? vec3(0.06, 0.24, 0.27) : vec3(0.30, 0.11, 0.19); }`, {
  color_fragment: `float lookP = floor(vLookP + 0.5), roughP = 0.85, metalP = 0.0; vec3 glowP = vec3(0.0); vec3 cP = diffuseColor.rgb; if (lookP < 8.5 && vLookP - lookP > 0.12) ploughed = 1.0;
if (lookP < 0.5) roughP = 0.6;
else if (lookP < 1.5) cP *= 0.86 + 0.28 * noise2(vAtP.xy * 9.0 + vAtP.z * 7.0) * (0.6 + 0.4 * noise2(vAtP.zy * 31.0));
else if (lookP < 2.5) { roughP = 0.46; metalP = 0.55; }
else if (lookP < 3.5) cP *= 0.84 + 0.3 * noise2(vec2(vAtP.y * 3.0 + vAtP.x * 3.0, vAtP.z * 24.0 + vAtP.x * 11.0));
else if (lookP < 4.5) { float paleP = smoothstep(0.30, 0.55, dot(cP, vec3(0.333))); cP = mix(cP, cP * clothP(vSeedP) * 1.5, paleP * ${world === "today" ? "0.0" : "step(0.5, fract(vAtP.x / 0.62 + 0.25)) * 0.95"}); roughP = 0.95; }
else if (lookP < 5.5) glowP = cP * vec3(1.0, 0.78, 0.48) * uNight * 2.4;
else if (lookP < 6.5) { ploughed = 1.0; roughP = 0.05; vec2 wP = vAtP.xz * 5.0; float rP = length(vAtP.xz), ringP = sin(rP * 16.0 - uT * 5.0) * exp(-abs(rP - 1.8) * 1.6); cP = vec3(0.05, 0.085, 0.08) + 0.05 * noise2(wP + uT * vec2(0.6, 0.4)) + 0.07 * smoothstep(0.55, 0.95, noise2(wP * 2.3 - uT * 0.9)) + 0.03 * ringP; }
else if (lookP < 7.5) { ploughed = 1.0; roughP = 0.12; cP = mix(vec3(0.16, 0.22, 0.22), vec3(0.82, 0.90, 0.92), smoothstep(0.35, 0.8, noise2(vec2(atan(vAtP.x, vAtP.z) * 90.0, vAtP.y * 9.0 + uT * 7.0)))); }
else if (lookP < 8.5) { ploughed = 1.0; float rP = length(vAtP.xz), filmP = noise2(vec2(atan(vAtP.x, vAtP.z) * 26.0, rP * 5.0 - uT * 2.6)); roughP = 0.10 + 0.14 * filmP; cP = cP * (0.72 + 0.3 * noise2(vAtP.xz * 14.0)) + vec3(0.10, 0.11, 0.11) * smoothstep(0.62, 0.9, filmP); }
else if (lookP < 9.5) { cP *= 0.8 + 0.4 * noise2(vAtP.xz * 12.0 + vAtP.y * 9.0); cP = boxed(cP, cP, 0.0, vAtP.xz, vSeedP); }
else if (vLookP < 9.85) { roughP = 0.08; float veinP = noise2(vAtP.xy * 2.6 + vAtP.z * 3.1) * 0.6 + noise2(vAtP.zy * 9.0 + vAtP.x * 4.0) * 0.4; vec3 iceP = cP; cP *= mix(0.45, 0.95, veinP); glowP = iceP * mix(0.16, 0.0, uNight) + vec3(0.16, 0.42, 0.85) * uNight * (0.12 + 0.55 * exp(-0.9 * vAtP.y)) * (0.5 + 0.8 * veinP); }
else { roughP = 0.12; vec3 upP = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outP = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), eyeP = -normalize(vViewPosition), alongP = normalize(cross(upP, outP) + vec3(1e-4, 0.0, 0.0)), rayP = vec3(dot(eyeP, alongP), dot(eyeP, upP), min(dot(eyeP, outP), -0.02)), backP = reflect(rayP, vec3(0.0, 0.0, 1.0));
  vec2 inP = vec2(vAtP.x + vAtP.z, vAtP.y) + rayP.xy / -rayP.z * 0.7; float rowP = smoothstep(0.35, 0.6, noise2(inP * vec2(3.2, 4.5)) * 0.6 + noise2(inP * 11.0) * 0.4 + 0.45 - inP.y * 0.33);
  vec3 insideP = mix(vec3(0.30, 0.31, 0.27), mix(vec3(0.05, 0.13, 0.03), vec3(0.20, 0.34, 0.08), noise2(inP * 9.0)), rowP); insideP = mix(insideP, vec3(0.55, 0.10, 0.05), rowP * step(0.80, noise2(inP * 14.0 + 5.0)));
  float fresP = 0.16 + 0.6 * pow(1.0 + rayP.z, 4.0); cP = insideP * (1.0 - fresP) * 0.5; glowP = insideP * 0.35 * (1.0 - fresP) * mix(1.0, 0.03, uNight) + insideP * vec3(1.2, 0.85, 0.45) * uNight * step(0.55, vSeedP) + skyIn(normalize(backP), vSeedP * 97.0) * fresP * 0.85; }
diffuseColor.rgb = cP;`,
  normal_fragment_begin: `{ vec3 toP = normalize(vNormal); if (dot(toP, vViewPosition) < 0.0) toP = -toP; bool leafP = lookP > 8.5 && lookP < 9.5 || lookP < 0.5 && cP.g > cP.r * 1.15 && cP.g > cP.b * 1.2;
  normal = leafP ? normalize(toP + 1.1 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) : toP; }`,
  roughnessmap_fragment: "roughnessFactor = roughP;",
  metalnessmap_fragment: "metalnessFactor = metalP;",
  emissivemap_fragment: `totalEmissiveRadiance += glowP; if (vLookP > 9.6 && vLookP < 9.85) totalEmissiveRadiance += pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * vec3(0.50, 0.65, 0.75) * mix(0.6, 0.10, uNight); ${LIT}`,
}, { uLamps: lamps });
