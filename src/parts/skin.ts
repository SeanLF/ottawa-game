import * as THREE from "three";
import { patch } from "../core/core";
import looks from "./looks.json" with { type: "json" };

const head = "attribute vec4 _wall; varying vec4 vWallP; varying float vLookP; varying vec3 vGroundP;",
  body = `vWallP = _wall; vLookP = color.a * ${looks.steps.toFixed(1)}; vGroundP = (modelMatrix * vec4(position, 1.0)).xyz;`,
  told = "varying vec4 vWallP; varying float vLookP; varying vec3 vGroundP;";
const line = `
float near1(float x, float each) { return abs(fract(x / each + 0.5) - 0.5) * each; }
vec4 stoneP(vec2 f, vec2 size, vec2 id, vec2 q, vec2 px, float close) {
  vec2 away = min(f, size - f);
  vec2 bevel = smoothstep(0.035, 0.0, f) - smoothstep(0.035, 0.0, size - f), rough = vec2(noise2(q * 9.0 + 3.0) - noise2(q * 9.0 + vec2(3.35, 3.0)), noise2(q * 9.0 + 3.0) - noise2(q * 9.0 + vec2(3.0, 3.35)));
  float jointP = max(clamp((0.007 + px.x * 0.5 - away.x) / px.x, 0.0, 1.0) * min(1.0, 0.014 / px.x + 0.12), clamp((0.007 + px.y * 0.5 - away.y) / px.y, 0.0, 1.0) * min(1.0, 0.014 / px.y + 0.12));
  return vec4((-0.8 * bevel + (vec2(hash2(id + 1.0), hash2(id + 5.0)) - 0.5) * 0.13 + rough * 0.5) * close, jointP, hash2(id + 9.0));
}
vec4 stones(vec2 q, vec2 size, vec2 px, float close) {
  float row = floor(q.y / size.y); vec2 c = vec2(q.x / size.x + 0.5 * mod(row, 2.0) + 0.17 * floor(hash2(vec2(row, 3.0)) * 3.0), q.y / size.y), id = floor(c), f = (c - id) * size; return stoneP(f, size, id, q, px, close); }
vec4 coursed(vec2 q, vec2 px, float close) { float v = q.y / 0.35 + 0.22 * sin(q.y * 1.9), row = floor(v), wide = mix(0.5, 0.9, hash2(vec2(row, 2.0))), u = q.x / wide + hash2(vec2(row, 5.0)); return stoneP(vec2(fract(u) * wide, fract(v) * 0.35), vec2(wide, 0.35), vec2(floor(u), row), q, px, close); }
float drawn(float d, float half1, float each, float s) { float sharp = clamp((half1 + s * 0.5 - d) / max(s, 1e-4), 0.0, 1.0); return mix(sharp, 2.0 * half1 / each, smoothstep(0.25, 0.7, s / each)); }`;

/** What the panes show of the world: sky with clouds above, trees and ground below. */
const mirror = `
vec3 mirrorP(vec3 r) {
  vec3 c = mix(vec3(0.60, 0.70, 0.78), vec3(0.13, 0.30, 0.56), pow(max(r.y, 0.0), 0.6)); vec2 cl = r.xz / (abs(r.y) + 0.2) * 1.3;
  c = mix(c, vec3(0.86, 0.88, 0.90), smoothstep(0.50, 0.80, noise2(cl) * 0.6 + noise2(cl * 2.7) * 0.4) * 0.75);
  float edge = 0.02 + 0.10 * noise2(vec2(atan(r.z, r.x) * 9.0, 1.0));
  return mix(mix(vec3(0.10, 0.15, 0.08), vec3(0.20, 0.21, 0.19), smoothstep(0.0, -0.3, r.y)), c, smoothstep(edge - 0.03, edge + 0.03, r.y)) * (1.0 - 0.965 * uNight);
}`;

/** One pane: a dim room with its ceiling, a blind or curtains, and the sky on the glass. g runs from -1 to 1 across and from 0 to 1 up; at night a share of the rooms is lit, by the hour: offices, or homes where lit is negative. */
const pane = `
vec3 nP, eyeP;
vec2 windowP(vec2 q, vec2 g) {
  vec3 outW = normalize(cross(dFdx(vGroundP), dFdy(vGroundP))), wayW = normalize(vec3(outW.z, 0.0, -outW.x) + vec3(1e-5, 0.0, 0.0));
  float signW = sign(dot(dFdx(vGroundP), wayW) * dFdx(q.x) + dot(dFdy(vGroundP), wayW) * dFdy(q.x));
  vec3 midW = floor((vGroundP - wayW * signW * (q.x - 0.5 * g.x) - vec3(0.0, q.y, 0.0)) * vec3(1.7, 0.9, 1.7) + 0.37);
  return vec2(midW.x + 13.0 * midW.z, 7.0 * midW.y + midW.z);
}
vec3 behindP(vec2 g, vec2 id, float lit) {
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, n = nP, eye = eyeP, along = cross(upV, n); along = length(along) < 0.05 ? vec3(1.0, 0.0, 0.0) : normalize(along);
  float a = hash2(id + 0.7), b = hash2(id + 3.1), face = clamp(-dot(eye, n), 0.0, 1.0), fres = 0.07 + 0.78 * pow(1.0 - face, 3.2); vec3 back = reflect(eye, normalize(n + along * (a - 0.5) * 0.05 + upV * (b - 0.5) * 0.04));
  vec2 into = g + vec2(dot(eye, along) * 0.55, dot(eye, upV) * 0.35) / max(face, 0.25);
  vec3 room = mix(vec3(0.045, 0.040, 0.034), vec3(0.150, 0.138, 0.118), smoothstep(0.55, 0.95, into.y)) * (0.55 + 0.9 * a); room = mix(room, vec3(0.10, 0.075, 0.05), 0.6 * step(into.y, 0.22 + 0.2 * b));
  float blind = step(0.42, b) * step(1.0 - (b - 0.42) * 1.15, g.y), curtain = step(b, 0.24) * smoothstep(0.62, 0.70, abs(g.x)), cloth = max(blind, curtain), day = 1.0 - 0.965 * uNight, on = step(1.0 - (1.0 - abs(lit)) * (lit < 0.0 ? uLit[1] : uLit[0]), hash2(id + 5.3));
  vec3 behind = mix(room, vec3(0.42, 0.39, 0.33) * (0.85 + 0.15 * fract(g.y * 14.0)), cloth) * day;
  return behind * (1.0 - fres) * 0.8 + mirrorP(normalize((vec4(back, 0.0) * viewMatrix).xyz)) * fres * 0.9 + flameLit(mix(vec3(1.0, 0.60, 0.27), vec3(1.0, 0.72, 0.44), a), oldAt(vec2(vGroundP.x, -vGroundP.z))) * uNight * on * mix(0.30 + 0.62 * smoothstep(-0.2, 1.0, into.y), 0.85, cloth);
}`;

/** Stone, posts, steel and roofs of a building made of its parts. _wall: metres along the wall, height, length and top of the wall; on a slope the last is negative. A wall whose storeys are known has a thousand added to its top for each. */
export const solid = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }),
    "partsolid",
    head,
    body,
    `${told} ${line} ${mirror} ${pane}`,
    {
      color_fragment: `eyeP = -normalize(vViewPosition); nP = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(nP, eyeP) > 0.0) nP = -nP; float lookP = floor(vLookP + 0.03), styleP = floor((vLookP - lookP) * 8.0 + 0.5), roughP = 0.85, metalP = 0.0; vec3 cP = diffuseColor.rgb, glowP = vec3(0.0); vec2 q = vWallP.xy; float sx = fwidth(q.x) + 1e-4, sy = fwidth(q.y) + 1e-4, grain = noise2(vec2(vGroundP.x * 0.8 + vGroundP.z * 0.6, vGroundP.y) * 23.0 + vec2(0.0, vGroundP.z)) * (1.0 - smoothstep(0.02, 0.09, max(sx, sy))), closeP = 1.0 - smoothstep(0.004, 0.03, max(sx, sy)), streakP = noise2(vec2(q.x * 1.7, q.y * 0.10)); vec2 tiltP = vec2(0.0), pxP = vec2(sx, sy); vec4 stP; float shadeP = 1.0;
if (lookP > 36.5) { float rodP = near1(q.x, 0.0575), openP = drawn(abs(rodP - 0.02875), 0.021, 0.0575, sx), roundP = clamp(rodP / 0.018, 0.0, 1.0); cP *= mix(1.0, 0.16, openP) * (1.25 - 0.45 * roundP * (1.0 - smoothstep(0.01, 0.03, sx))) * (0.9 + 0.2 * hash2(vec2(floor(q.x / 0.0575 + 0.5), floor(vWallP.w)))); roughP = 0.5; }
else if (lookP > 34.5) { ploughed = 1.0; vec3 outS = normalize((vec4(nP, 0.0) * viewMatrix).xyz), rayS = normalize(vGroundP - cameraPosition);
  if (lookP < 35.5) { float sF = max(sx, sy), webF = 0.9 * max(drawn(near1(q.y, 0.364), 0.028, 0.364, sF), max(drawn(near1(dot(q, vec2(0.866, 0.5)), 0.364), 0.028, 0.364, sF), drawn(near1(dot(q, vec2(0.866, -0.5)), 0.364), 0.028, 0.364, sF))), jointF = max(drawn(near1(q.x, 3.0), 0.03, 3.0, sx), drawn(near1(q.y, 1.9), 0.03, 1.9, sy)), clearF = (1.0 - webF) * (1.0 - jointF); cP = vec3(0.035); roughP = 0.3; glowP = clearF * (mirrorP(reflect(rayS, outS)) * vec3(0.86, 0.94, 1.0) * 0.82 + vec3(1.0, 0.74, 0.46) * 0.34 * uNight); }
  else { vec2 gS = vec2(vWallP.z, mod(abs(vWallP.w), 1000.0)); float tallS = gS.y / max(1.0, floor(gS.y / 3.85 + 0.5)), bayS = gS.x / max(1.0, floor(gS.x / 8.6 + 0.5)), levelS = floor(q.y / tallS), upS = q.y - levelS * tallS, inS = mod(q.x, bayS), edgeS = min(inS, bayS - inS), foldS = (1.0 - smoothstep(0.90, 1.0, edgeS)) * step(4.0, gS.x), barS = drawn(near1(q.x, 1.02), 0.03, 1.02, sx), copperS = box1(-0.1, 0.36, upS, sy); vec2 idS = vec2(floor(q.x / 1.02), levelS);
    vec3 nS = normalize(outS + normalize(cross(vec3(0.0, 1.0, 0.0), outS)) * (inS < 0.5 * bayS ? 0.75 : -0.75) * foldS + 0.02 * (hash2(idS) - 0.5)); float solidS = max(barS, copperS), onS = step(1.0 - uLit[0], hash2(vec2(floor(q.x / bayS) + floor(gS.x), levelS)));
    cP = mix(vec3(0.03, 0.04, 0.045), mix(vec3(0.045), vec3(0.085, 0.165, 0.125), copperS), solidS); roughP = mix(0.2, 0.6, solidS); vec3 seenS = reflect(rayS, nS); float underS = smoothstep(-0.05, 0.75, -seenS.y); seenS.y = max(seenS.y, 0.05); glowP = (1.0 - solidS) * (mix(mirrorP(seenS), vec3(0.30, 0.315, 0.32) * (1.0 - 0.95 * uNight), 0.8 * underS) * vec3(0.80, 0.89, 0.96) * (0.76 + 0.05 * hash2(idS + 4.0)) + vec3(1.0, 0.80, 0.56) * (0.16 + 0.42 * smoothstep(0.35, 0.95, upS / tallS)) * onS * uNight); } }
else if (lookP > 33.5) {
#ifdef FLAT_SHADED
  vec3 nM = nP;
#else
  vec3 nM = normalize(vNormal);
#endif
  vec3 tileP = floor(vGroundP * 13.0), wildP = vec3(hash2(tileP.xy + tileP.z), hash2(tileP.yz + 7.0 + tileP.x), hash2(tileP.zx + 3.0 - tileP.y)) - 0.5; if (dot(nM, eyeP) > 0.0) nM = -nM; float nearM = 1.0 - smoothstep(0.02, 0.09, length(fwidth(vGroundP))); nM = normalize(nM + wildP * 0.30 * nearM); glowP = mirrorP(normalize((vec4(reflect(eyeP, nM), 0.0) * viewMatrix).xyz)) * vec3(0.84, 0.86, 0.82) * diffuseColor.rgb * (0.78 + 0.30 * wildP.x * nearM); cP = vec3(0.13, 0.13, 0.12) * diffuseColor.rgb; roughP = 0.4; }
else if (lookP > 26.5) {
  float topP = mod(abs(vWallP.w), 1000.0), setP = floor(abs(vWallP.w) / 1000.0 + 0.0001);
  float madeP = mod(styleP, 4.0), altP = step(3.5, styleP), winP = lookP - 27.0; bool brickP = madeP > 0.5 && madeP < 1.5, woodP = madeP > 1.5 && madeP < 2.5, hallP = winP < 0.5, bellP = winP > 0.5 && winP < 1.5, rowsP = winP > 1.5 && winP < 2.5, archP = winP > 2.5 && winP < 3.5, slitP = winP > 3.5 && winP < 4.5, bandP = winP > 4.5 && winP < 5.5;
  vec3 dressP = brickP ? vec3(0.47, 0.42, 0.33) : woodP ? vec3(0.62, 0.61, 0.57) : diffuseColor.rgb * vec3(1.20, 1.17, 1.10); dressP *= (0.95 + 0.08 * grain) * (0.94 + 0.1 * streakP);
  if (brickP) { float row = floor(q.y / 0.075), at = q.x + 0.1125 * mod(row, 2.0); cP *= (0.82 + 0.36 * mix(0.5, hash2(vec2(floor(at / 0.225), row)), closeP)) * (0.94 + 0.09 * noise2(q * vec2(0.35, 0.5))) * (0.94 + 0.12 * grain); cP = mix(cP, vec3(0.40, 0.37, 0.33), 0.7 * max(drawn(near1(q.y, 0.075), 0.005, 0.075, sy), drawn(near1(at, 0.225), 0.005, 0.225, sx))); roughP = 0.9; }
  else if (woodP) { float row = floor(q.y / 0.16); cP *= (0.93 + 0.12 * hash2(vec2(row, floor(q.x / 3.1 + 0.37 * row)))) * (1.0 - 0.45 * drawn(near1(q.y, 0.16), 0.009, 0.16, sy)) * (0.95 + 0.08 * streakP); tiltP.y = -0.22 * closeP * smoothstep(0.12, 0.16, q.y - row * 0.16); roughP = 0.6; }
  else { stP = stones(q, madeP < 0.5 ? vec2(0.85, 0.42) : vec2(1.2, 0.5), pxP, closeP); float roughy = madeP < 0.5 ? 1.0 : 0.45; tiltP = stP.xy * 1.2 * roughy; cP *= mix(vec3(1.0), mix(vec3(1.05, 0.98, 0.92), vec3(0.95, 1.0, 1.05), step(0.6, stP.w)), roughy) * (1.0 + roughy * (0.30 * fract(stP.w * 7.0) - 0.16)) * (0.93 + 0.14 * grain) * (1.0 - 0.42 * stP.z) * (0.91 + 0.15 * streakP); roughP = 0.87; }
  cP *= 0.86 + 0.14 * smoothstep(0.0, 1.5, q.y);
  if (winP < 5.5 && vWallP.w > 0.0) {
    bool tallP = hallP || bellP || slitP; float everyP = hallP ? 4.4 : bellP ? 3.4 : rowsP ? 3.2 : archP ? 4.0 : slitP ? 3.0 : 4.0, n = max(1.0, floor(vWallP.z / everyP + 0.4)), wideP = vWallP.z / n, side = mod(q.x, wideP) - 0.5 * wideP, x = abs(side), fP = tallP ? 1.0 : setP > 0.5 ? setP : max(1.0, floor((topP - 0.6) / 3.8 + 0.4)), eachP = tallP ? topP : (topP - 0.5) / fP, levelP = floor(q.y / eachP), up = q.y - levelP * eachP;
    float halfP = hallP ? min(1.0, 0.19 * wideP) : bellP ? 0.29 * wideP : rowsP ? min(1.0, (0.20 + 0.10 * altP) * wideP) : archP ? min(1.4, 0.27 * wideP) : slitP ? 0.24 * wideP : 0.5 * wideP + 1.0; vec2 zP = eachP * (hallP ? vec2(0.22, 0.82) : bellP ? vec2(0.10, 0.88) : rowsP ? vec2(0.24, 0.82) : archP ? vec2(0.20, 0.86) : slitP ? vec2(0.08, 0.90) : vec2(0.32, 0.80));
    bool pointP = (hallP || bellP) && altP < 0.5, roundP = archP || (hallP || bellP) && altP > 0.5; float overP = max(up - (zP.y - (pointP ? 1.56 : 1.0) * halfP), 0.0), arcP = pointP ? length(vec2(x + 0.72 * halfP, overP)) - 1.72 * halfP : roundP ? length(vec2(x, overP)) - halfP : max(x - halfP, up - zP.y);
    float okP = step(2.0 * min(halfP, 1.0) + 0.7, vWallP.z) * step(bellP ? 2.0 : 2.8, topP) * step(0.0, q.y) * step(levelP + 0.5, fP), holeP = (1.0 - smoothstep(-sx, sx, arcP)) * smoothstep(zP.x - sy, zP.x + sy, up) * okP, trimP = (1.0 - smoothstep(-sx, sx, arcP - 0.22)) * smoothstep(zP.x - 0.26 - sy, zP.x - 0.26 + sy, up) * okP * (bandP || slitP ? 0.0 : 1.0);
    float lineP = rowsP || archP ? step(1.5, fP) * box1(eachP - 0.06, eachP + 0.22, q.y, sy) : 0.0; cP = mix(cP, dressP, max(trimP, lineP)); tiltP *= 1.0 - 0.8 * max(trimP, lineP);
    float partP = bandP ? 1.35 : max(0.45, 2.0 * halfP / max(2.0, floor(2.0 * halfP / 0.62 + 0.5))), frameP = max(drawn(near1(side + (bandP ? 0.0 : halfP), partP), 0.035, partP, sx), max(drawn(near1(up - zP.x, hallP ? 0.85 : 1.25), 0.03, hallP ? 0.85 : 1.25, sy), drawn(abs(arcP), 0.07, 1e3, sx))); vec2 idP = vec2(floor(q.x / wideP), levelP) + floor(vWallP.z * 3.0);
    if (slitP) { float floorsP = max(1.0, floor(topP / 3.8 + 0.4)), gapP = drawn(near1(q.y, topP / floorsP), 0.42, topP / floorsP, sy); frameP = max(frameP, gapP); idP.y = floor(q.y / (topP / floorsP) + 0.5); }
    if (bellP) { float slatP = fract(up / 0.34); cP = mix(cP, vec3(0.115, 0.10, 0.085) * mix(0.55, 0.25 + 1.1 * slatP, 1.0 - smoothstep(0.08, 0.3, sy)), holeP); roughP = mix(roughP, 0.9, holeP); }
    else {
      cP = mix(cP, mix(vec3(0.022), brickP || woodP ? vec3(0.46, 0.45, 0.41) : hallP ? vec3(0.05) : vec3(0.26, 0.245, 0.21), frameP), holeP); roughP = mix(roughP, mix(0.15, 0.6, frameP), holeP);
      if (holeP > 0.0) { vec2 leadP = floor(vec2(side / 0.31, up / 0.42)); glowP = holeP * (1.0 - frameP) * (hallP ? mirrorP(normalize(reflect(vGroundP - cameraPosition, normalize((vec4(nP, 0.0) * viewMatrix).xyz)))) * 0.15 + mix(vec3(0.030, 0.034, 0.045), vec3(0.055, 0.030, 0.026), hash2(leadP + idP)) * (1.0 - 0.9 * uNight) + mix(vec3(1.0, 0.56, 0.22), vec3(0.55, 0.42, 0.75), step(0.72, hash2(leadP + 4.0))) * (0.35 + 0.35 * hash2(leadP + 8.0)) * uNight : behindP(vec2(bandP ? fract(q.x / 2.7) * 2.0 - 1.0 : side / halfP, clamp((up - zP.x) / (zP.y - zP.x), 0.0, 1.0)), bandP ? vec2(floor(q.x / 2.7), levelP) : idP, 0.5)); }
    }
    shadeP = 1.0 - 0.70 * holeP * max(smoothstep(-0.28, 0.0, arcP) * step(up, zP.y) * step(0.0, up - zP.x), 0.0) * (bandP ? 0.4 : 1.0);
  }
}
else if (lookP > 25.5) { ploughed = 1.0; vec2 wantP = styleP < 0.5 ? vec2(1.32, 2.42) : styleP < 1.5 ? vec2(1.55, 1.22) : styleP < 2.5 ? vec2(1.5, 3.4) : styleP < 3.5 ? vec2(1.15, 1.15) : styleP > 6.5 ? vec2(1.8, 3.2) : vec2(1.6, 9.0), gP = vec2(vWallP.z, abs(vWallP.w)), nP2 = max(vec2(1.0), floor(gP / wantP + 0.5)), cellP = gP / nP2, idP = floor(q / cellP), fP2 = q / cellP - idP; float barP = max(drawn(near1(q.x, cellP.x), 0.035, cellP.x, sx), drawn(near1(q.y, cellP.y), 0.035, cellP.y, sy)), oneP = hash2(idP + floor(fract(vWallP.z * 10.0) * 100.0 + 0.5)); idP += floor(fract(vWallP.z * 10.0) * 100.0 + 0.5) * 3.0;
  vec3 backP = normalize((vec4(reflect(eyeP, nP), 0.0) * viewMatrix).xyz + 0.05 * vec3(oneP - 0.5, 0.6 * (hash2(idP + 9.0) - 0.5), 0.0)); roughP = mix(0.18, 0.5, barP); vec3 seenP = behindP(vec2(fP2.x * 2.0 - 1.0, fP2.y), idP, styleP > 1.5 && styleP < 2.5 ? 0.0 : 0.5);
  if (styleP < 0.5) { float slabP = box1(0.47, 0.545, q.y / gP.y, sy / gP.y); cP = mix(vec3(0.018, 0.035, 0.032), mix(vec3(0.05, 0.12, 0.10), vec3(0.09, 0.20, 0.17), slabP), max(barP, slabP)); glowP = (1.0 - barP) * (1.0 - slabP) * (seenP * vec3(0.66, 1.0, 0.90) + vec3(0.012, 0.045, 0.038) * (1.0 - uNight)); }
  else if (styleP < 1.5) { cP = mix(vec3(0.02, 0.03, 0.035), vec3(0.10, 0.12, 0.13), barP); glowP = (1.0 - barP) * (mirrorP(backP) * vec3(0.80, 0.93, 0.98) * (0.70 + 0.12 * oneP) + seenP * 0.25 + vec3(1.0, 0.66, 0.36) * 0.22 * uNight * (0.5 + 0.5 * oneP)); }
  else if (styleP < 2.5) { cP = mix(vec3(0.03, 0.026, 0.022), vec3(0.055, 0.05, 0.045), barP); glowP = (1.0 - barP) * (seenP + vec3(0.075, 0.048, 0.026) * (1.0 - 0.8 * uNight)); }
  else if (styleP < 3.5) { cP = mix(vec3(0.30, 0.345, 0.35), vec3(0.56, 0.60, 0.59), barP) * (0.92 + 0.12 * oneP); glowP = (1.0 - barP) * (mirrorP(backP) * 0.22 + vec3(1.0, 0.75, 0.48) * 0.12 * uNight); }
  else if (styleP > 6.5) { float highP = clamp(q.y / max(gP.y, 1.0), 0.0, 1.0), evenP = 0.97 + 0.06 * oneP; vec3 skyP = (vec4(reflect(eyeP, nP), 0.0) * viewMatrix).xyz; skyP.y = 0.16 + 0.8 * max(skyP.y, 0.0); cP = mix(vec3(0.040, 0.052, 0.056), vec3(0.17, 0.19, 0.19), barP); glowP = (1.0 - barP) * evenP * (mix(vec3(dot(mirrorP(normalize(skyP)), vec3(0.33))), mirrorP(normalize(skyP)), 0.55) * vec3(0.88, 0.93, 0.93) * mix(0.42, 0.64, highP) + vec3(0.030, 0.042, 0.043) * (1.0 - uNight) + vec3(1.0, 0.74, 0.46) * mix(0.34, 0.20, highP) * uNight * (0.35 + 0.65 * uLit[0])); }
  else if (styleP > 5.5) { vec2 eachP = gP / max(vec2(1.0), floor(gP / vec2(1.62, 3.25) + 0.5)), roomP = floor(q / eachP), spotP = q / eachP - roomP; float pickP = hash2(roomP + floor(gP.x * 3.0)), openP = step(0.42, pickP) * box1(0.06, 0.94, spotP.x, sx / eachP.x) * box1(0.16, 0.84, spotP.y, sy / eachP.y), seamP = max(drawn(near1(q.x, eachP.x), 0.02, eachP.x, sx), drawn(near1(q.y, eachP.y), 0.025, eachP.y, sy)), rimP = openP * (1.0 - box1(0.10, 0.90, spotP.x, sx / eachP.x) * box1(0.185, 0.815, spotP.y, sy / eachP.y)); cP = mix(diffuseColor.rgb * (0.92 + 0.14 * hash2(roomP + 3.0)) * (1.0 - 0.35 * seamP), vec3(0.03, 0.045, 0.045), openP); cP = mix(cP, diffuseColor.rgb * 0.6, rimP); roughP = mix(0.5, 0.18, openP); glowP = openP * (1.0 - rimP) * (behindP(vec2(spotP.x * 2.0 - 1.0, spotP.y), roomP, -0.5) * vec3(0.8, 1.0, 0.95) + vec3(0.012, 0.03, 0.028) * (1.0 - uNight)); }
  else if (styleP > 4.5) { vec2 leadP = floor(q / vec2(0.34, 0.46)); float toneP = hash2(leadP), linesP = max(drawn(near1(q.x, 0.34), 0.02, 0.34, sx), drawn(near1(q.y, 0.46), 0.02, 0.46, sy)); cP = mix(vec3(0.03, 0.03, 0.04), vec3(0.02), linesP); roughP = 0.3; glowP = (1.0 - linesP) * (mirrorP(normalize(reflect(vGroundP - cameraPosition, normalize((vec4(nP, 0.0) * viewMatrix).xyz)))) * 0.14 + mix(vec3(0.022, 0.030, 0.060), toneP > 0.6 ? vec3(0.065, 0.022, 0.018) : vec3(0.050, 0.045, 0.020), step(0.4, toneP)) * (1.0 - 0.9 * uNight) + mix(vec3(0.34, 0.42, 0.95), toneP > 0.6 ? vec3(1.0, 0.36, 0.18) : vec3(1.0, 0.74, 0.30), step(0.4, toneP)) * (0.35 + 0.4 * hash2(leadP + 8.0)) * uNight); }
  else { cP = mix(vec3(0.02, 0.03, 0.03), vec3(0.06, 0.13, 0.11), barP); glowP = (1.0 - barP) * seenP * vec3(0.75, 1.0, 0.93); } }
else if (lookP > 22.5 && lookP < 23.5) { float row = floor(q.y / 0.16), up = q.y - row * 0.16; cP *= (0.93 + 0.12 * hash2(vec2(row, floor(q.x / 3.1 + 0.37 * row)))) * (1.0 - 0.45 * drawn(near1(q.y, 0.16), 0.009, 0.16, sy)) * (0.95 + 0.08 * streakP); tiltP.y = -0.22 * closeP * smoothstep(0.12, 0.16, up); roughP = 0.6; }
else if (lookP > 24.5) { stP = coursed(q, pxP, closeP); tiltP = stP.xy * 0.8; cP *= (0.92 + 0.16 * stP.w) * mix(vec3(1.02, 1.0, 0.97), vec3(0.98, 1.0, 1.02), fract(stP.w * 5.0)) * (0.94 + 0.12 * grain) * (0.93 + 0.11 * streakP) * (0.86 + 0.14 * smoothstep(0.0, 1.4, q.y)); cP = mix(cP, cP * 0.6 + vec3(0.20, 0.19, 0.17), 0.55 * stP.z); roughP = 0.86; }
else if (lookP > 23.5) { cP *= (0.96 + 0.07 * grain) * (0.93 + 0.12 * noise2(q * vec2(0.5, 0.22))) * (0.90 + 0.10 * smoothstep(0.0, 1.2, q.y)); tiltP = (vec2(noise2(q * 31.0), noise2(q * 31.0 + 9.0)) - 0.5) * 0.16 * closeP; roughP = 0.92; }
else if (lookP < 1.5) {
  stP = stones(q, vec2(1.22, 0.61), pxP, closeP); tiltP = stP.xy * 0.5;
  cP *= mix(vec3(1.03, 0.99, 0.97), vec3(0.98, 1.0, 1.01), fract(stP.w * 5.0)) * (0.93 + 0.13 * fract(stP.w * 7.0)) * (0.90 + 0.20 * grain) * (1.0 - 0.55 * stP.z) * (0.88 + 0.12 * smoothstep(0.0, 2.0, q.y)) * (0.93 + 0.12 * streakP); roughP = 0.62 + 0.2 * fract(stP.w * 13.0);
  if (lookP > 0.5 && q.y < vWallP.w - 1.2) { float floorP = max(1.0, floor((vWallP.w - 0.6) / 4.3 + 0.5)), tallP = (vWallP.w - 0.6) / floorP, n = max(1.0, floor(vWallP.z / 4.4 + 0.5)), wideP = vWallP.z / n, levelP = floor(q.y / tallP); vec2 inP = vec2(mod(q.x, wideP) - 0.5 * wideP, q.y - levelP * tallP - 1.9); float sideP = abs(inP.x) - 0.95;
    float holeP = box1(-0.62, 0.62, sideP, sx) * box1(-0.62, 0.62, inP.y, sy) * step(-0.1, levelP), barP = box1(-0.62, 0.62, sideP, sx) * (1.0 - box1(-0.55, 0.55, sideP, sx) * box1(-0.55, 0.55, inP.y, sy)); vec2 idP = vec2(floor(q.x / wideP) * 2.0 + step(0.0, inP.x), levelP);
    cP = mix(cP, mix(vec3(0.045, 0.06, 0.07), vec3(0.03), barP), holeP); roughP = mix(roughP, 0.2, holeP); if (holeP > 0.0) glowP = holeP * (1.0 - barP) * behindP(vec2(sideP / 0.62, 0.5 + inP.y / 1.24), idP, 0.66); }
}
else if (lookP < 2.5) { cP *= 0.92 + 0.14 * grain; float jointP = drawn(near1(vGroundP.y, 2.6), 0.008, 2.6, fwidth(vGroundP.y) + 1e-4); cP *= 1.0 - 0.3 * jointP; glowP = cP * vec3(1.0, 0.64, 0.32) * uNight * 0.16; }
else if (lookP < 3.5) { roughP = 0.45; metalP = 0.3; }
else if (lookP < 4.5) { float dreamP = dreamAt(vec2(vGroundP.x, -vGroundP.z)); vec3 lawnP = mix(vec3(0.07, 0.14, 0.03), vec3(0.23, 0.31, 0.09), noise2(vGroundP.xz * 0.6) * 0.6 + noise2(vGroundP.xz * 5.0) * 0.4); cP = mix(cP * (0.85 + 0.25 * noise2(vGroundP.xz * 1.3) + 0.08 * grain), lawnP, step(0.5, dreamP) * step(vWallP.z, 1e5)); }
else if (lookP < 5.5) { cP *= mix(vec3(1.0), vec3(0.72, 1.12, 1.10), noise2(q * vec2(0.8, 0.12)) * 0.6 + 0.25 * noise2(q * vec2(6.0, 0.5))); cP *= 1.0 - 0.4 * drawn(near1(q.x, 0.55), 0.02, 0.55, sx); roughP = 0.6; }
else if (lookP < 6.5) { float row = floor(q.y / 0.28); cP *= (0.75 + 0.5 * hash2(vec2(floor(q.x / 0.3 + 0.5 * mod(row, 2.0)), row))) * (1.0 - 0.4 * drawn(near1(q.y, 0.28), 0.02, 0.28, sy)); roughP = 0.55; }
else if (lookP < 7.5) { float row = floor(q.y / 0.075); cP *= (0.8 + 0.4 * hash2(vec2(floor(q.x / 0.225 + 0.5 * mod(row, 2.0)), row))) ; cP = mix(cP, vec3(0.42, 0.39, 0.35), max(drawn(near1(q.y, 0.075), 0.005, 0.075, sy), drawn(near1(q.x + 0.1125 * mod(row, 2.0), 0.225), 0.005, 0.225, sx))); }
else if (lookP < 8.5) { cP *= 1.0 - 0.35 * drawn(near1(q.x, 0.6), 0.02, 0.6, sx); roughP = 0.4; metalP = 0.4; }
else if (lookP < 9.5) { cP *= (0.9 + 0.12 * grain) * (1.0 - 0.3 * max(drawn(near1(q.x, 2.4), 0.012, 2.4, sx), drawn(near1(q.y, 2.4), 0.012, 2.4, sy))) * (0.9 + 0.2 * noise2(q * vec2(1.4, 0.3))); }
else if (lookP < 10.5) { cP *= 0.9 + 0.2 * step(0.3, fract(q.y / 3.1)); roughP = 0.95; }
else if (lookP < 11.5) { ploughed = 1.0; cP *= (0.94 + 0.1 * hash2(floor(vGroundP.xz / 0.9))) * (1.0 - 0.25 * max(drawn(near1(vGroundP.x, 0.9), 0.01, 0.9, fwidth(vGroundP.x) + 1e-4), drawn(near1(vGroundP.z, 0.9), 0.01, 0.9, fwidth(vGroundP.z) + 1e-4))); glowP = cP * vec3(1.0, 0.70, 0.40) * uNight * 0.9; }
else if (lookP < 12.5) { ploughed = 0.6; roughP = 0.38; metalP = 0.55; }
else if (lookP > 13.5 && lookP < 14.5) { float eachP = 0.62, u = fract(q.x / eachP) * eachP, ribP = smoothstep(0.02 + sx, 0.0, abs(u - 0.31) - 0.11), panelP = floor(q.x / 2.48), seamP = drawn(near1(q.x, 2.48), 0.03, 2.48, sx), far1 = smoothstep(0.12, 0.35, sx); cP *= mix(mix(0.72, 1.16, ribP), 0.90, far1) * (0.80 + 0.34 * noise2(vec2(q.x, q.y) * 26.0) * closeP + 0.17 * (1.0 - closeP)) * (1.0 - 0.45 * seamP) * (0.90 + 0.18 * hash2(vec2(panelP, 3.0))) * (0.88 + 0.2 * streakP); tiltP.x = 0.75 * (1.0 - far1) * (smoothstep(0.05, 0.0, abs(u - 0.42)) - smoothstep(0.05, 0.0, abs(u - 0.20))); roughP = 0.92; }
else if (lookP > 13.5 && lookP < 15.5) { stP = stones(q, vec2(1.4, 0.9), pxP, closeP); tiltP = stP.xy * 0.7; cP *= (0.90 + 0.15 * stP.w) * (0.94 + 0.12 * grain) * (1.0 - 0.45 * stP.z) * (0.92 + 0.14 * streakP); roughP = 0.75;
  float n = max(1.0, floor(vWallP.z / 4.6 + 0.5)), wideP = vWallP.z / n, x = abs(mod(q.x, wideP) - 0.5 * wideP), tallP = 4.6 + 0.62 * (vWallP.w - 4.6), okP = step(3.2, vWallP.z) * step(12.0, vWallP.w), upP = box1(4.6, tallP, q.y, sy) * (1.0 - smoothstep(0.80 - sx, 0.80 + sx, x)), atticP = box1(tallP + 1.5, tallP + 3.0, q.y, sy) * (1.0 - smoothstep(0.55 - sx, 0.55 + sx, x)), lowP = box1(1.3, 2.3, q.y, sy) * (1.0 - smoothstep(0.5 - sx, 0.5 + sx, x)), holeP = max(max(upP, atticP), lowP) * okP, barP = max(drawn(near1(x, 0.8), 0.04, 0.8, sx), max(drawn(near1(q.y - 4.6, 1.15), 0.035, 1.15, sy), upP * box1(0.62, 0.69, (q.y - 4.6) / max(tallP - 4.6, 1.0) , 0.01)));
  cP *= 1.0 - 0.28 * okP * box1(vWallP.w - 1.0, vWallP.w - 0.75, q.y, sy); cP = mix(cP, mix(vec3(0.035, 0.05, 0.06), vec3(0.05, 0.045, 0.035), barP), holeP); roughP = mix(roughP, 0.2, holeP); shadeP = 1.0 - 0.75 * holeP * max(smoothstep(0.55, 0.80, x), upP * smoothstep(tallP - 0.45, tallP, q.y)); glowP = (holeP > 0.0 ? holeP * (1.0 - barP) * behindP(vec2((mod(q.x, wideP) - 0.5 * wideP) / 0.8, clamp((q.y - 4.6) / max(tallP - 4.6, 1.0), 0.0, 1.0)), vec2(floor(q.x / wideP), step(tallP, q.y) + 2.0), 0.45) : vec3(0.0)) + cP * vec3(1.0, 0.8, 0.52) * uNight * 0.30 * okP * (1.0 - holeP) * exp(-max(q.y - 1.0, 0.0) * 0.12); }
else if (lookP > 13.5 && lookP < 16.5) { cP *= (0.93 + 0.12 * grain) * (1.0 - 0.2 * drawn(near1(q.y, 0.6), 0.012, 0.6, sy)) * (0.92 + 0.12 * noise2(q * vec2(0.7, 0.2))); roughP = 0.8;
  float eachP = 4.2, up = mod(vWallP.w - q.y, eachP), holeP = box1(1.5, 3.1, up, sy) * step(4.0, vWallP.w) * step(0.6, q.y) * step(0.0, vWallP.w), barP = drawn(near1(q.x, 1.5), 0.05, 1.5, sx); cP *= 1.0 - 0.25 * box1(1.2, 1.5, up, sy) * step(4.0, vWallP.w); cP = mix(cP, mix(vec3(0.03, 0.04, 0.05), vec3(0.03), barP), holeP); roughP = mix(roughP, 0.2, holeP); if (holeP > 0.0) glowP = holeP * (1.0 - barP) * behindP(vec2(fract(q.x / 3.0) * 2.0 - 1.0, (3.1 - up) / 1.6), vec2(floor(q.x / 3.0), floor((vWallP.w - q.y) / eachP)), 0.55); }
else if (lookP > 21.5 && lookP < 22.5) { vec2 g = vWallP.zw, at = vec2(abs(q.x - 0.5 * g.x), q.y); float rimP = 1.0 - box1(0.09, g.x - 0.09, q.x, sx) * box1(0.09, g.y - 0.09, q.y, sy), sashP = step(0.5, styleP), barP = max(drawn(at.x, 0.03, 1e3, sx) * (1.0 - sashP), drawn(abs(q.y - mix(0.62, 0.5, sashP) * g.y), 0.03, 1e3, sy)); cP = mix(mix(vec3(0.035, 0.05, 0.06), mix(vec3(0.20, 0.19, 0.17), cP, sashP), barP), cP, rimP); roughP = mix(0.2, 0.8, rimP); glowP = (1.0 - max(rimP, barP)) * behindP(vec2(q.x / g.x * 2.0 - 1.0, q.y / g.y), windowP(q, g), 0.3); }
else if (lookP > 20.5) { stP = stones(q, vec2(0.7, 0.36), pxP, closeP); tiltP = stP.xy; cP *= (0.80 + 0.32 * fract(stP.w * 7.0)) * (1.0 - 0.4 * stP.z); vec2 g = vWallP.zw; float half1 = 0.5 * g.x, x = abs(q.x - half1), up = max(q.y - (g.y - 1.55 * half1), 0.0), arcP = length(vec2(x + 0.72 * half1, up)) - 1.72 * half1, holeP = 1.0 - smoothstep(-sx, sx, arcP + 0.28), trimP = 1.0 - smoothstep(-sx, sx, arcP); float eachP = g.x / max(3.0, floor(g.x / 0.75 + 0.5)), barP = max(drawn(near1(q.x, eachP), 0.05, eachP, sx), max(drawn(abs(q.y - (g.y - 1.55 * half1)), 0.07, 1e3, sy), drawn(abs(length(vec2(x, q.y - (g.y - 0.95 * half1))) - 0.36 * half1), 0.05, 1e3, sx)));
  vec3 paneP = mix(vec3(0.05, 0.06, 0.09), vec3(0.10, 0.04, 0.04), hash2(floor(q / vec2(eachP, 0.6)))); cP = mix(mix(cP, cP * 1.35, trimP), mix(paneP, cP * 1.1, barP), holeP); roughP = mix(roughP, 0.3, holeP); glowP = holeP * (1.0 - barP) * mix(vec3(1.0, 0.55, 0.22), vec3(0.45, 0.4, 1.0), step(0.6, hash2(floor(q / vec2(eachP, 0.6)) + 4.0))) * 0.7 * uNight;
  if (styleP > 0.5) { float doorP = 0.52 * g.y, leafP = step(q.y, doorP) * (1.0 - smoothstep(0.80 * half1 - sx, 0.80 * half1 + sx, x)), seamP = max(drawn(x, 0.025, 1e3, sx), max(drawn(near1(q.x, 0.19), 0.008, 0.19, sx) * 0.5, drawn(near1(q.y - 0.12 * g.y, 0.4 * g.y), 0.07, 0.4 * g.y, sy) * 0.35)); cP = mix(cP, mix(vec3(0.02), vec3(0.20, 0.185, 0.16), barP), holeP); cP = mix(cP, vec3(0.20, 0.095, 0.04) * (0.8 + 0.4 * noise2(q * vec2(24.0, 1.5))) * (1.0 - 0.7 * seamP), leafP); glowP = holeP * (1.0 - leafP) * (1.0 - barP) * behindP(vec2((q.x - half1) / half1, clamp(q.y / g.y, 0.0, 1.0)), vec2(3.0, 0.0), 0.0); } }
else if (lookP > 19.5) { stP = stones(q, vec2(0.7, 0.36), pxP, closeP); tiltP = stP.xy * 1.4; cP *= (0.74 + 0.44 * fract(stP.w * 7.0)) * (0.92 + 0.16 * grain) * (1.0 - 0.45 * stP.z) * (0.86 + 0.2 * streakP); roughP = 0.9; float n = max(1.0, floor(vWallP.z / 4.2)), wideP = vWallP.z / n, x = abs(mod(q.x, wideP) - 0.5 * wideP), okP = step(2.6, vWallP.z) * step(3.6, vWallP.w), fromP = 0.34 * vWallP.w, toP = 0.80 * vWallP.w, up = max(q.y - (toP - 0.9), 0.0), arcP = length(vec2(x + 0.45, up)) - 1.0, holeP = (1.0 - smoothstep(-sx, sx, arcP)) * smoothstep(fromP - sy, fromP + sy, q.y) * okP, trimP = (1.0 - smoothstep(-sx, sx, arcP - 0.20)) * smoothstep(fromP - 0.22 - sy, fromP - 0.22 + sy, q.y) * okP, butP = smoothstep(0.5 * wideP - 0.42, 0.5 * wideP - 0.36, x) * okP * step(1.5, n);
  cP *= 1.0 + 0.22 * trimP + 0.10 * butP - 0.35 * box1(0.5 * wideP - 0.52, 0.5 * wideP - 0.40, x, sx) * okP * step(1.5, n); float barP = max(drawn(x, 0.03, 1e3, sx), drawn(near1(q.y, 0.7), 0.02, 0.7, sy)); cP = mix(cP, mix(vec3(0.04, 0.05, 0.07), vec3(0.03), barP), holeP); shadeP = 1.0 - 0.6 * holeP * smoothstep(0.30, 0.55, x); glowP = holeP * (1.0 - barP) * (mirrorP(normalize(reflect(vGroundP - cameraPosition, normalize((vec4(nP, 0.0) * viewMatrix).xyz)))) * 0.13 + vec3(1.0, 0.58, 0.25) * 0.55 * uNight); }
else if (lookP > 18.5) { stP = stones(q, vec2(1.2, 0.6), pxP, closeP); tiltP = stP.xy * 0.6; cP *= (0.93 + 0.12 * stP.w) * (0.95 + 0.1 * grain) * (1.0 - 0.35 * stP.z) * (0.93 + 0.1 * streakP); roughP = 0.8; float n = max(1.0, floor(vWallP.z / 4.6 + 0.4)), wideP = vWallP.z / n, x = abs(mod(q.x, wideP) - 0.5 * wideP), fP = max(1.0, floor(vWallP.w / 4.0 + 0.4)), eachP = vWallP.w / fP, levelP = floor(q.y / eachP), up = q.y - levelP * eachP, topP = step(fP - 1.5, levelP) * step(2.5, fP), okP = step(3.0, vWallP.z) * step(3.0, vWallP.w) * step(0.0, q.y) * step(levelP + 0.5, fP), halfP = mix(1.85, 0.0, topP), xs = mix(x, abs(x - 0.25 * wideP), topP);
  float reach = mix(halfP, 0.55, topP), lowP = mix(mix(0.9, 0.15, step(levelP, 0.5)), 1.4, topP), highP = eachP - mix(0.75, 1.1, topP), holeP = box1(lowP, highP, up, sy) * (1.0 - smoothstep(reach - sx, reach + sx, xs)) * okP, barP = max(drawn(near1(xs, 0.93), 0.04, 0.93, sx), drawn(abs(up - mix(lowP, highP, 0.36)), 0.045, 1e3, sy)); vec2 idP = vec2(floor(q.x / wideP) * 2.0 + step(0.0, mod(q.x, wideP) - 0.5 * wideP), levelP);
  cP = mix(cP, mix(vec3(0.03, 0.075, 0.07), vec3(0.09, 0.26, 0.20), barP), holeP); roughP = mix(roughP, 0.18, holeP); shadeP = 1.0 - 0.7 * holeP * max(smoothstep(highP - 0.4, highP, up), smoothstep(reach - 0.22, reach, xs)); if (holeP > 0.0) glowP = holeP * (1.0 - barP) * behindP(vec2((mod(q.x, wideP) - 0.5 * wideP) / max(reach, 0.5), (up - lowP) / (highP - lowP)), idP, 0.4) * vec3(0.80, 1.0, 0.97); }
else if (lookP > 17.5) { vec4 kindP = styleP < 0.5 ? vec4(3.8, 3.5, 0.62, 2.0) : styleP < 1.5 ? vec4(5.4, 5.0, 1.30, 3.0) : styleP < 2.5 ? vec4(3.25, 3.1, 0.58, 2.0) : styleP < 3.5 ? vec4(3.9, 3.0, 0.60, 2.0) : vec4(4.6, 5.0, 1.15, 3.0);
  float n = max(1.0, floor(vWallP.z / kindP.y + 0.35)), wideP = vWallP.z / n, side = mod(q.x, wideP) - 0.5 * wideP, x = abs(side), fP = max(1.0, floor((vWallP.w - 0.8) / kindP.x + 0.4)), eachP = (vWallP.w - 0.8) / fP, levelP = floor((q.y - 0.4) / eachP), up = q.y - 0.4 - levelP * eachP, halfP = min(kindP.z, 0.36 * wideP), okP = step(1.3 * kindP.z + 1.0, vWallP.z) * step(3.0, vWallP.w) * step(0.4, q.y) * step(levelP + 0.5, fP), baseP = step(1.5, fP) * (1.0 - smoothstep(-sy, sy, q.y - eachP - 0.30));
  stP = stones(q, mix(vec2(0.85, 0.42), vec2(1.3, 0.62), baseP), pxP, closeP); tiltP = stP.xy * mix(1.2, 1.9, baseP); cP *= mix(vec3(1.05, 0.98, 0.92), vec3(0.95, 1.0, 1.05), step(0.6, stP.w)) * (0.82 + 0.30 * fract(stP.w * 7.0)) * (0.92 + 0.16 * grain) * (1.0 - 0.45 * stP.z) * (0.90 + 0.16 * streakP) * (1.0 - 0.10 * baseP); roughP = 0.88;
  float fromP = 0.20 * eachP + 0.15, toP = fromP + 0.56 * eachP, holeP = box1(fromP, toP, up, sy) * (1.0 - smoothstep(halfP - sx, halfP + sx, x)) * okP, quoinP = 0.20 + 0.12 * step(0.5, fract(up / 0.72)), trimP = max(box1(fromP - 0.26, fromP, up, sy) * (1.0 - smoothstep(-sx, sx, x - halfP - 0.30)), box1(fromP - 0.01, toP + 0.34, up, sy) * (1.0 - smoothstep(-sx, sx, x - halfP - quoinP))) * okP;
  vec3 dressP = diffuseColor.rgb * vec3(1.20, 1.17, 1.10) * (0.95 + 0.08 * grain) * (0.94 + 0.1 * streakP); cP = mix(cP, dressP, trimP); tiltP *= 1.0 - trimP; tiltP.y += trimP * closeP * 0.5 * (smoothstep(0.05, 0.0, abs(up - fromP + 0.02)) - smoothstep(0.05, 0.0, abs(up - fromP + 0.26)));
  float top1 = vWallP.w - q.y, corniceP = step(6.0, vWallP.w) * step(0.0, top1), bandP = corniceP * max(box1(0.0, 0.55, top1, sy), step(1.5, fP) * box1(eachP + 0.30, eachP + 0.62, q.y, sy)); cP = mix(cP, dressP * 0.98, bandP); tiltP *= 1.0 - 0.8 * bandP; cP *= 1.0 - 0.42 * corniceP * max(smoothstep(1.05, 0.55, top1) * step(0.55, top1), step(1.5, fP) * smoothstep(eachP + 0.02, eachP + 0.30, q.y) * step(q.y, eachP + 0.30));
  float partP = 2.0 * halfP / kindP.w, x1 = side + halfP, frameP = max(drawn(near1(x1, partP), kindP.w > 2.5 ? 0.075 : 0.04, partP, sx), max(drawn(abs(x - halfP), 0.07, 1e3, sx), max(drawn(abs(up - mix(fromP, toP, 0.58)), 0.045, 1e3, sy), drawn(min(abs(up - fromP), abs(up - toP)), 0.07, 1e3, sy)))); vec2 idP = vec2(floor(q.x / wideP), levelP) + floor(vWallP.z * 3.0);
  cP = mix(cP, mix(vec3(0.02), kindP.w > 2.5 ? vec3(0.17, 0.10, 0.06) : vec3(0.30, 0.285, 0.25), frameP), holeP); roughP = mix(roughP, mix(0.15, 0.6, frameP), holeP); shadeP = 1.0 - 0.72 * holeP * max(smoothstep(toP - 0.30, toP, up), smoothstep(halfP - 0.16, halfP, side)); if (holeP > 0.0) glowP = holeP * (1.0 - frameP) * behindP(vec2(side / halfP, (up - fromP) / (toP - fromP)), idP, 0.5); }
else if (lookP > 13.5) { cP = mix(vec3(0.09, 0.16, 0.035), vec3(0.26, 0.29, 0.10), noise2(vGroundP.xz * 0.5) * 0.6 + noise2(vGroundP.xz * 5.0) * 0.4); roughP = 1.0; }
else { ploughed = 1.0; roughP = 0.3; cP *= 0.75 + 0.5 * noise2(vGroundP.xy * 9.0); }
if (abs(vLookP - ${looks.looks.indexOf("mirror").toFixed(1)}) < 0.4) { 
#ifdef FLAT_SHADED
  vec3 nS = nP;
#else
  vec3 nS = normalize(vNormal);
#endif
  if (dot(nS, eyeP) > 0.0) nS = -nS; vec3 upS = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, sideS = normalize(cross(upS, nS)); float sheetS = floor(q.y / 2.6), seamS = max(drawn(near1(q.y, 2.6), 0.012, 2.6, sy), drawn(near1(q.x, 2.1), 0.008, 2.1, sx)); nS = normalize(nS + sideS * ((noise2(vec2(q.x * 0.55, q.y * 0.22 + sheetS)) - 0.5) * 0.5 + (hash2(vec2(sheetS, floor(q.x / 2.1))) - 0.5) * 0.05) + upS * (noise2(vec2(q.x * 0.4 + 7.0, q.y * 0.35)) - 0.5) * 0.35); glowP = mirrorP(normalize((vec4(reflect(eyeP, nS), 0.0) * viewMatrix).xyz)) * diffuseColor.rgb * 0.88 * (1.0 - 0.5 * seamS); cP = vec3(0.10, 0.105, 0.11); roughP = 0.14; metalP = 0.9; shadeP = 1.0; }
if (abs(vLookP - ${looks.looks.indexOf("mesh").toFixed(1)}) < 0.4) { float rodS = drawn(near1(q.x, 0.12), 0.02, 0.12, sx), seamS = max(drawn(near1(q.y, 1.83), 0.02, 1.83, sy), 0.6 * drawn(near1(q.x, 2.4), 0.015, 2.4, sx)); cP = diffuseColor.rgb * (1.0 - 0.45 * rodS) * (1.0 - 0.28 * seamS) * (0.82 + 0.36 * noise2(vec2(q.x * 0.8, q.y * 0.07))) * (0.94 + 0.12 * hash2(floor(q / vec2(2.4, 1.83)))); roughP = 0.52; metalP = 0.28; shadeP = 1.0; glowP = vec3(0.0); }
if (abs(vLookP - ${looks.looks.indexOf("welcome-light").toFixed(1)}) < 0.4) { cP = diffuseColor.rgb; glowP = diffuseColor.rgb * (0.15 + 1.8 * uNight); shadeP = 1.0; }
diffuseColor.rgb = cP * shadeP; glowP *= shadeP;`,
      normal_fragment_begin:
        "{ vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, alongV = cross(upV, normal); if (length(alongV) > 0.3) { alongV = normalize(alongV); normal = normalize(normal + alongV * tiltP.x + cross(normal, alongV) * tiltP.y); } }",
      roughnessmap_fragment: "roughnessFactor = roughP;",
      metalnessmap_fragment: "metalnessFactor = metalP;",
      emissivemap_fragment:
        "totalEmissiveRadiance += neonPane(glowP, snowH(floor(vec2(vGroundP.x + vGroundP.z, vGroundP.y) / 3.4)), neonHere(vec2(vGroundP.x, -vGroundP.z)).x);",
    },
  );

/** Glass you look through: steel bars, a lighter frame that stands behind the panes, and what the sky puts on them. At night the hall behind it glows. Look 3 is a single clear pane without any of it. */
export const glassy = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.4,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
    "partglass",
    head,
    body,
    `${told} ${line} ${mirror}`,
    {
      normal_fragment_begin: "if (dot(normal, vViewPosition) < 0.0) normal = -normal;",
      emissivemap_fragment: `{ ploughed = 1.0; vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, eyeV = -normalize(vViewPosition), alongV = cross(upV, normal); alongV = length(alongV) < 0.01 ? vec3(1.0, 0.0, 0.0) : normalize(alongV); vec3 riseV = cross(normal, alongV), backV = reflect(eyeV, normal);
  bool slopeP = vWallP.w < 0.0; float wide = max(vWallP.z, 0.5), tall = slopeP ? max(-vWallP.w, 0.5) : 1.55, eachX = wide / max(1.0, floor(wide / 1.45 + 0.5)), eachY = slopeP ? tall / max(1.0, floor(tall / 1.5 + 0.5)) : tall; vec2 q = vWallP.xy; float sx = fwidth(q.x) + 1e-4, sy = fwidth(q.y) + 1e-4;
  float barP = max(drawn(near1(q.x, eachX), 0.035, eachX, sx), drawn(near1(q.y, eachY), 0.035, eachY, sy)); if (!slopeP) barP = max(barP, drawn(near1(q.y, eachY * 3.0), 0.11, eachY * 3.0, sy));
  float intoP = max(-dot(eyeV, normal), 0.15), fresP = 0.10 + 0.72 * pow(1.0 - clamp(-dot(eyeV, normal), 0.0, 1.0), 3.0); vec2 r = q + vec2(dot(eyeV, alongV), dot(eyeV, riseV)) / intoP * 0.8; float truss = max(drawn(near1(r.x / 3.2 + r.y / 3.6, 1.0) * 2.4, 0.055, 2.4, max(sx, sy)), drawn(near1(r.x / 3.2 - r.y / 3.6, 1.0) * 2.4, 0.055, 2.4, max(sx, sy))) * (slopeP ? 0.85 : 0.0);
  float tone = hash2(floor(vec2(q.x / eachX, q.y / eachY)) + floor(vWallP.z * 7.0)); vec3 dayP = vec3(1.0 - 0.965 * uNight), skyP = mirrorP(normalize((vec4(backV, 0.0) * viewMatrix).xyz + 0.05 * vec3(tone - 0.5, 0.4 * (tone - 0.5), 0.0))) * (0.90 + 0.2 * tone);
  float paneA = clamp((slopeP ? 0.44 : 0.62) + fresP * 0.7, 0.0, 0.97); paneA = mix(paneA, 0.55, uNight); vec3 paneC = mix(vec3(0.030, 0.072, 0.088) * dayP, skyP, clamp(fresP * 1.1 + (slopeP ? 0.26 : 0.16), 0.0, 1.0)); float lampP = slopeP ? 0.34 : 0.36 + 0.46 * exp(-abs(q.y - 3.0) * 0.13); vec3 warmP = mix(vec3(1.0, 0.46, 0.15), vec3(1.0, 0.68, 0.36), clamp(lampP * 1.3, 0.0, 1.0)) * uNight * lampP * (0.72 + 0.5 * tone); paneC += warmP;
  float a = paneA + truss * (1.0 - paneA); vec3 c = paneC * paneA + (vec3(0.40, 0.43, 0.43) * dayP * 0.6 + warmP * 0.12) * truss * (1.0 - paneA);
  if (vLookP > 2.5) { barP = 0.0; a = clamp(0.10 + fresP * 0.55, 0.0, 0.8) * mix(1.0, 0.45, uNight); c = skyP * a; }
  c = c * (1.0 - barP); a = mix(a, 1.0, barP); diffuseColor = vec4(vec3(0.11, 0.13, 0.14) * barP / max(a, 0.02), a); totalEmissiveRadiance = c / max(a, 0.02); }`,
    },
  );
