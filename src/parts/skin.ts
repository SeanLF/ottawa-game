import * as THREE from "three";
import { patch } from "../core";

const head = "attribute vec4 _wall; varying vec4 vWallP; varying float vLookP; varying vec3 vGroundP;", body = "vWallP = _wall; vLookP = color.a * 20.0; vGroundP = (modelMatrix * vec4(position, 1.0)).xyz;", told = "varying vec4 vWallP; varying float vLookP; varying vec3 vGroundP;";
const line = `
float near1(float x, float each) { return abs(fract(x / each + 0.5) - 0.5) * each; }
float drawn(float d, float half1, float each, float s) { float sharp = clamp((half1 + s * 0.5 - d) / max(s, 1e-4), 0.0, 1.0); return mix(sharp, 2.0 * half1 / each, smoothstep(0.25, 0.7, s / each)); }`;

/** What the panes show of the world: sky with clouds above, trees and ground below. */
const mirror = `
vec3 mirrorP(vec3 r) {
  vec3 c = mix(vec3(0.60, 0.70, 0.78), vec3(0.13, 0.30, 0.56), pow(max(r.y, 0.0), 0.6)); vec2 cl = r.xz / (abs(r.y) + 0.2) * 1.3;
  c = mix(c, vec3(0.86, 0.88, 0.90), smoothstep(0.50, 0.80, noise2(cl) * 0.6 + noise2(cl * 2.7) * 0.4) * 0.75);
  float edge = 0.02 + 0.10 * noise2(vec2(atan(r.z, r.x) * 9.0, 1.0));
  return mix(mix(vec3(0.10, 0.15, 0.08), vec3(0.20, 0.21, 0.19), smoothstep(0.0, -0.3, r.y)), c, smoothstep(edge - 0.03, edge + 0.03, r.y)) * (1.0 - 0.965 * uNight);
}`;

/** Stone, posts, steel and roofs of a building made of its parts. _wall: metres along the wall, height, length and top of the wall; on a slope the last is negative. */
export const solid = (): THREE.MeshStandardMaterial => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), "partsolid", head, body, `${told} ${line}`, {
  color_fragment: `float lookP = floor(vLookP + 0.5), roughP = 0.85, metalP = 0.0; vec3 cP = diffuseColor.rgb, glowP = vec3(0.0); vec2 q = vWallP.xy; float sx = fwidth(q.x) + 1e-4, sy = fwidth(q.y) + 1e-4, grain = noise2(vec2(vGroundP.x * 0.8 + vGroundP.z * 0.6, vGroundP.y) * 23.0 + vec2(0.0, vGroundP.z)) * (1.0 - smoothstep(0.02, 0.09, max(sx, sy)));
if (lookP < 1.5) {
  float row = floor(q.y / 0.75), shift = mod(row, 2.0) * 0.75; vec2 slabP = vec2(floor((q.x + shift) / 1.5), row); float jointP = max(drawn(near1(q.x + shift, 1.5), 0.010, 1.5, sx), drawn(near1(q.y, 0.75), 0.010, 0.75, sy));
  cP *= (0.90 + 0.16 * hash2(slabP + 3.0)) * (0.93 + 0.14 * grain) * (1.0 - 0.45 * jointP) * (0.88 + 0.12 * smoothstep(0.0, 2.5, q.y)); cP = mix(cP, cP * vec3(1.06, 0.95, 0.92), hash2(slabP + 9.0)); roughP = 0.72;
  if (lookP > 0.5 && q.y < vWallP.w - 1.2) { float floorP = max(1.0, floor((vWallP.w - 0.6) / 4.3 + 0.5)), tallP = (vWallP.w - 0.6) / floorP, n = max(1.0, floor(vWallP.z / 4.4 + 0.5)), wideP = vWallP.z / n, levelP = floor(q.y / tallP); vec2 inP = vec2(mod(q.x, wideP) - 0.5 * wideP, q.y - levelP * tallP - 1.9); float sideP = abs(inP.x) - 0.95;
    float holeP = box1(-0.62, 0.62, sideP, sx) * box1(-0.62, 0.62, inP.y, sy) * step(-0.1, levelP), barP = box1(-0.62, 0.62, sideP, sx) * (1.0 - box1(-0.55, 0.55, sideP, sx) * box1(-0.55, 0.55, inP.y, sy)); vec2 idP = vec2(floor(q.x / wideP) * 2.0 + step(0.0, inP.x), levelP);
    cP = mix(cP, mix(vec3(0.045, 0.06, 0.07), vec3(0.03), barP), holeP); roughP = mix(roughP, 0.2, holeP); glowP = holeP * (1.0 - barP) * (vec3(0.10, 0.14, 0.18) * (1.0 - uNight) * (0.5 + 0.5 * inP.y) + vec3(1.0, 0.68, 0.36) * 0.7 * uNight * step(0.66, hash2(idP + 5.0))); }
}
else if (lookP < 2.5) { cP *= 0.92 + 0.14 * grain; float jointP = drawn(near1(vGroundP.y, 2.6), 0.008, 2.6, fwidth(vGroundP.y) + 1e-4); cP *= 1.0 - 0.3 * jointP; glowP = cP * vec3(1.0, 0.64, 0.32) * uNight * 0.16; }
else if (lookP < 3.5) { roughP = 0.45; metalP = 0.3; }
else if (lookP < 4.5) { float dreamP = dreamAt(vec2(vGroundP.x, -vGroundP.z)); vec3 lawnP = mix(vec3(0.07, 0.14, 0.03), vec3(0.23, 0.31, 0.09), noise2(vGroundP.xz * 0.6) * 0.6 + noise2(vGroundP.xz * 5.0) * 0.4); cP = mix(cP * (0.85 + 0.25 * noise2(vGroundP.xz * 1.3) + 0.08 * grain), lawnP, step(0.5, dreamP) * step(vWallP.z, 1e5)); }
else if (lookP < 5.5) { cP = mix(cP, vec3(0.10, 0.20, 0.17), 0.5 * noise2(q * vec2(2.0, 0.4))); cP *= 1.0 - 0.4 * drawn(near1(q.x, 0.55), 0.02, 0.55, sx); roughP = 0.6; }
else if (lookP < 6.5) { float row = floor(q.y / 0.28); cP *= (0.75 + 0.5 * hash2(vec2(floor(q.x / 0.3 + 0.5 * mod(row, 2.0)), row))) * (1.0 - 0.4 * drawn(near1(q.y, 0.28), 0.02, 0.28, sy)); roughP = 0.55; }
else if (lookP < 7.5) { float row = floor(q.y / 0.075); cP *= (0.8 + 0.4 * hash2(vec2(floor(q.x / 0.225 + 0.5 * mod(row, 2.0)), row))) ; cP = mix(cP, vec3(0.42, 0.39, 0.35), max(drawn(near1(q.y, 0.075), 0.005, 0.075, sy), drawn(near1(q.x + 0.1125 * mod(row, 2.0), 0.225), 0.005, 0.225, sx))); }
else if (lookP < 8.5) { cP *= 1.0 - 0.35 * drawn(near1(q.x, 0.6), 0.02, 0.6, sx); roughP = 0.4; metalP = 0.4; }
else if (lookP < 9.5) { cP *= (0.9 + 0.12 * grain) * (1.0 - 0.3 * max(drawn(near1(q.x, 2.4), 0.012, 2.4, sx), drawn(near1(q.y, 2.4), 0.012, 2.4, sy))) * (0.9 + 0.2 * noise2(q * vec2(1.4, 0.3))); }
else if (lookP < 10.5) { cP *= 0.9 + 0.2 * step(0.3, fract(q.y / 3.1)); roughP = 0.95; }
else if (lookP < 11.5) { ploughed = 1.0; cP *= (0.94 + 0.1 * hash2(floor(vGroundP.xz / 0.9))) * (1.0 - 0.25 * max(drawn(near1(vGroundP.x, 0.9), 0.01, 0.9, fwidth(vGroundP.x) + 1e-4), drawn(near1(vGroundP.z, 0.9), 0.01, 0.9, fwidth(vGroundP.z) + 1e-4))); glowP = cP * vec3(1.0, 0.70, 0.40) * uNight * 0.9; }
else if (lookP < 12.5) { ploughed = 0.6; roughP = 0.38; metalP = 0.55; }
else if (lookP > 13.5 && lookP < 14.5) { float ribP = near1(q.x, 0.6), seamP = drawn(near1(q.x, 2.4), 0.05, 2.4, sx); cP *= (0.86 + 0.18 * grain) * (1.0 - 0.5 * drawn(ribP, 0.06, 0.6, sx)) * (1.0 - 0.5 * seamP) * (0.92 + 0.1 * hash2(vec2(floor(q.x / 2.4), 3.0))); roughP = 0.9;
  float holeP = box1(0.5, 3.3, q.y, sy) * (1.0 - box1(-0.3, 0.3, mod(q.x + 1.2, 2.4) - 1.2, sx)) * step(4.5, vWallP.w); cP = mix(cP, vec3(0.03, 0.04, 0.045), holeP); roughP = mix(roughP, 0.2, holeP); glowP = holeP * (vec3(0.07, 0.10, 0.12) * (1.0 - uNight) + vec3(1.0, 0.66, 0.34) * 0.55 * uNight * (0.5 + 0.5 * hash2(vec2(floor((q.x + 1.2) / 2.4), 7.0)))); }
else if (lookP > 13.5 && lookP < 15.5) { float row = floor(q.y / 0.9); cP *= (0.94 + 0.09 * hash2(vec2(floor((q.x + 0.7 * mod(row, 2.0)) / 1.4), row))) * (0.95 + 0.1 * grain) * (1.0 - 0.25 * max(drawn(near1(q.y, 0.9), 0.012, 0.9, sy), drawn(near1(q.x + 0.7 * mod(row, 2.0), 1.4), 0.010, 1.4, sx))); roughP = 0.75;
  float n = max(1.0, floor(vWallP.z / 4.6 + 0.5)), wideP = vWallP.z / n, x = abs(mod(q.x, wideP) - 0.5 * wideP), tallP = 4.6 + 0.62 * (vWallP.w - 4.6), okP = step(3.2, vWallP.z) * step(12.0, vWallP.w), upP = box1(4.6, tallP, q.y, sy) * (1.0 - smoothstep(0.80 - sx, 0.80 + sx, x)), atticP = box1(tallP + 1.5, tallP + 3.0, q.y, sy) * (1.0 - smoothstep(0.55 - sx, 0.55 + sx, x)), lowP = box1(1.3, 2.3, q.y, sy) * (1.0 - smoothstep(0.5 - sx, 0.5 + sx, x)), holeP = max(max(upP, atticP), lowP) * okP, barP = max(drawn(near1(x, 0.8), 0.04, 0.8, sx), max(drawn(near1(q.y - 4.6, 1.15), 0.035, 1.15, sy), upP * box1(0.62, 0.69, (q.y - 4.6) / max(tallP - 4.6, 1.0) , 0.01)));
  cP *= 1.0 - 0.28 * okP * box1(vWallP.w - 1.0, vWallP.w - 0.75, q.y, sy); cP = mix(cP, mix(vec3(0.035, 0.05, 0.06), vec3(0.05, 0.045, 0.035), barP), holeP); roughP = mix(roughP, 0.2, holeP); glowP = holeP * (1.0 - barP) * (vec3(0.10, 0.14, 0.18) * (1.0 - uNight) + vec3(1.0, 0.62, 0.28) * 0.75 * uNight * step(0.45, hash2(vec2(floor(q.x / wideP), step(tallP, q.y) + 2.0)))) + cP * vec3(1.0, 0.8, 0.52) * uNight * 0.30 * okP * (1.0 - holeP) * exp(-max(q.y - 1.0, 0.0) * 0.12); }
else if (lookP > 13.5 && lookP < 16.5) { cP *= (0.93 + 0.12 * grain) * (1.0 - 0.2 * drawn(near1(q.y, 0.6), 0.012, 0.6, sy)) * (0.92 + 0.12 * noise2(q * vec2(0.7, 0.2))); roughP = 0.8;
  float eachP = 4.2, up = mod(vWallP.w - q.y, eachP), holeP = box1(1.5, 3.1, up, sy) * step(4.0, vWallP.w) * step(0.6, q.y) * step(0.0, vWallP.w), barP = drawn(near1(q.x, 1.5), 0.05, 1.5, sx); cP *= 1.0 - 0.25 * box1(1.2, 1.5, up, sy) * step(4.0, vWallP.w); cP = mix(cP, mix(vec3(0.03, 0.04, 0.05), vec3(0.03), barP), holeP); roughP = mix(roughP, 0.2, holeP); glowP = holeP * (1.0 - barP) * (vec3(0.08, 0.12, 0.15) * (1.0 - uNight) + vec3(1.0, 0.68, 0.36) * 0.6 * uNight * step(0.55, hash2(vec2(floor(q.x / 4.5), floor((vWallP.w - q.y) / eachP))))); }
else if (lookP > 13.5) { cP = mix(vec3(0.09, 0.16, 0.035), vec3(0.26, 0.29, 0.10), noise2(vGroundP.xz * 0.5) * 0.6 + noise2(vGroundP.xz * 5.0) * 0.4); roughP = 1.0; }
else { ploughed = 1.0; roughP = 0.3; cP *= 0.75 + 0.5 * noise2(vGroundP.xy * 9.0); }
diffuseColor.rgb = cP;`,
  roughnessmap_fragment: "roughnessFactor = roughP;",
  metalnessmap_fragment: "metalnessFactor = metalP;",
  emissivemap_fragment: "totalEmissiveRadiance += glowP;",
});

/** Glass you look through: steel bars, a lighter frame that stands behind the panes, and what the sky puts on them. At night the hall behind it glows. */
export const glassy = (): THREE.MeshStandardMaterial => patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, transparent: true, depthWrite: false, vertexColors: true }), "partglass", head, body, `${told} ${line} ${mirror}`, {
  normal_fragment_begin: "if (dot(normal, vViewPosition) < 0.0) normal = -normal;",
  emissivemap_fragment: `{ ploughed = 1.0; vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, eyeV = -normalize(vViewPosition), alongV = cross(upV, normal); alongV = length(alongV) < 0.01 ? vec3(1.0, 0.0, 0.0) : normalize(alongV); vec3 riseV = cross(normal, alongV), backV = reflect(eyeV, normal);
  bool slopeP = vWallP.w < 0.0; float wide = max(vWallP.z, 0.5), tall = slopeP ? max(-vWallP.w, 0.5) : 1.55, eachX = wide / max(1.0, floor(wide / 1.45 + 0.5)), eachY = slopeP ? tall / max(1.0, floor(tall / 1.5 + 0.5)) : tall; vec2 q = vWallP.xy; float sx = fwidth(q.x) + 1e-4, sy = fwidth(q.y) + 1e-4;
  float barP = max(drawn(near1(q.x, eachX), 0.035, eachX, sx), drawn(near1(q.y, eachY), 0.035, eachY, sy)); if (!slopeP) barP = max(barP, drawn(near1(q.y, eachY * 3.0), 0.11, eachY * 3.0, sy));
  float intoP = max(-dot(eyeV, normal), 0.15), fresP = 0.10 + 0.72 * pow(1.0 - clamp(-dot(eyeV, normal), 0.0, 1.0), 3.0); vec2 r = q + vec2(dot(eyeV, alongV), dot(eyeV, riseV)) / intoP * 0.8; float truss = max(drawn(near1(r.x / 3.2 + r.y / 3.6, 1.0) * 2.4, 0.055, 2.4, max(sx, sy)), drawn(near1(r.x / 3.2 - r.y / 3.6, 1.0) * 2.4, 0.055, 2.4, max(sx, sy))) * (slopeP ? 0.85 : 0.0);
  float tone = hash2(floor(vec2(q.x / eachX, q.y / eachY)) + floor(vWallP.z * 7.0)); vec3 dayP = vec3(1.0 - 0.965 * uNight), skyP = mirrorP(normalize((vec4(backV, 0.0) * viewMatrix).xyz + 0.05 * vec3(tone - 0.5, 0.4 * (tone - 0.5), 0.0))) * (0.90 + 0.2 * tone);
  float paneA = clamp((slopeP ? 0.44 : 0.62) + fresP * 0.7, 0.0, 0.97); paneA = mix(paneA, 0.55, uNight); vec3 paneC = mix(vec3(0.030, 0.072, 0.088) * dayP, skyP, clamp(fresP * 1.1 + (slopeP ? 0.26 : 0.16), 0.0, 1.0)); float lampP = slopeP ? 0.30 : 0.20 + 0.62 * exp(-abs(q.y - 3.0) * 0.13); vec3 warmP = mix(vec3(1.0, 0.46, 0.15), vec3(1.0, 0.68, 0.36), clamp(lampP * 1.3, 0.0, 1.0)) * uNight * lampP * (0.72 + 0.5 * tone); paneC += warmP;
  float a = paneA + truss * (1.0 - paneA); vec3 c = paneC * paneA + (vec3(0.40, 0.43, 0.43) * dayP * 0.6 + warmP * 0.12) * truss * (1.0 - paneA);
  c = c * (1.0 - barP); a = mix(a, 1.0, barP); diffuseColor = vec4(vec3(0.11, 0.13, 0.14) * barP / max(a, 0.02), a); totalEmissiveRadiance = c / max(a, 0.02); }`,
});
