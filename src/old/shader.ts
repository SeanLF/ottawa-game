import * as THREE from "three";
import look from "./look.json";
import { roads as carted } from "./street";

/** x: how much of the old city stands, 0 to 1. */
export const uOld = { value: { x: 0, y: 0, z: 0, w: 0 } };
/** Whether he is in the old city, for everything that is either there or not. */
export { past } from "../past";
export const install = (): void => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical, THREE.ShaderLib.lambert]) Object.assign(s.uniforms, { uOld });
  THREE.ShaderChunk.common += "\nuniform vec4 uOld;\n/* An oil lamp or a gas flame behind a window, in place of the light of today. */ vec3 flameLit(vec3 c) { return mix(c, c * vec3(0.66, 0.44, 0.24), uOld.x * uNight); }";
};
const metres = (v: number): string => v.toFixed(2);
/** Streets that carry no cars today but had a road then: how far a place lies from their kerb goes into `laneO`. */
const roads = carted.map(({ half, line, x, y }) => `if (abs(vAt.x - ${metres(x.mid)}) < ${metres(x.wide + 6)} && abs(vAt.y - ${metres(y.mid)}) < ${metres(y.wide + 6)}) { ` + line.slice(1).map(([bx, by], k) => `strollO(vAt, vec2(${metres(line[k][0])}, ${metres(line[k][1])}), vec2(${metres(bx)}, ${metres(by)}), ${metres(half)}, laneO, outO);`).join(" ") + " }").join(" ");
/** Earth and planks. `lane` is the metres from the kerb into the road, below 0 beside it; `out1` points from the road to the houses; `px` is one pixel in metres. `oldRise` keeps the height in metres for the relief. */
export const EARTH = `
float oldRise = 0.0;
void strollO(vec2 p, vec2 a, vec2 b, float wide, inout float lane, inout vec2 out1) { vec2 e = b - a, q = p - a - e * clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0); float off = length(q), mine = wide - off; if (mine > lane) { lane = mine; out1 = q / max(off, 1e-3); } }
vec3 oldEarth(vec2 p, float px) {
  float slow = fbm(p * 0.13), mid = noise2(p * 1.7), fine = mix(0.5, noise2(p * 23.0) * 0.6 + noise2(p * 61.0) * 0.4, 1.0 - smoothstep(0.02, 0.12, px));
  vec3 c = mix(vec3(0.150, 0.118, 0.085), vec3(0.285, 0.236, 0.176), 0.55 * slow + 0.45 * mid) * (0.78 + 0.44 * fine);
  float seen = 1.0 - smoothstep(0.006, 0.028, px); if (seen <= 0.0) return c;
  vec2 q = p * 19.0 + 3.0 * vec2(mid, slow), id = floor(q); float one = hash2(id), two = hash2(id + 7.0), size = 0.10 + 0.26 * two, off = length((fract(q) - 0.5 - 0.22 * (vec2(one, two) - 0.5)) * vec2(1.0, 0.75 + 0.5 * one)), stone = step(0.72, hash2(id + 13.0)) * smoothstep(size, size * 0.65, off);
  return mix(c, mix(vec3(0.20, 0.185, 0.165), vec3(0.37, 0.345, 0.30), one) * (0.7 + 0.5 * smoothstep(size, 0.0, off)), stone * seen * 0.8);
}
vec3 oldRoad(vec2 p, float lane, vec2 out1, float px) {
  float sure = smoothstep(0.25, 0.7, length(out1)), near = 1.0 - smoothstep(0.05, 0.30, px); vec2 across = sure > 0.0 ? normalize(out1) : vec2(1.0, 0.0); across *= across.x + 0.001 * across.y < 0.0 ? -1.0 : 1.0; vec2 along = vec2(-across.y, across.x);
  float s = dot(p, along), drift = (noise2(p * 0.23) - 0.5) * 0.7, w = lane + drift; vec3 c = oldEarth(p, px);
  float rut = 0.0; for (int k = 0; k < 4; k++) { float at = k == 0 ? 0.95 : k == 1 ? 2.05 : k == 2 ? 2.45 : 3.45, wide = 0.10 + 0.07 * noise2(vec2(s * 0.21, float(k) * 7.0)); rut = max(rut, (1.0 - smoothstep(wide * 0.45, wide + px * 0.8, abs(w - at))) * (0.45 + 0.55 * noise2(vec2(s * 0.35 + float(k) * 13.0, 3.0)))); }
  rut *= sure * step(0.0, lane); float streak = mix(0.5, noise2(vec2(s * 0.35, dot(p, across) * 7.0)), sure), mud = smoothstep(0.56, 0.74, fbm(p * 0.16 + 31.0)), hoof = smoothstep(0.62, 0.80, noise2(p * 4.6)) * near;
  c *= 0.86 + 0.28 * streak; c = mix(c, vec3(0.105, 0.078, 0.052) * (0.8 + 0.4 * noise2(p * 9.0)), max(rut * 0.72, mud * 0.55)); c *= 1.0 - 0.18 * hoof;
  c *= 1.0 - 0.30 * (1.0 - smoothstep(0.05, 0.55, lane)) * step(0.0, lane); c = mix(c, vec3(0.115, 0.088, 0.040), step(0.965, hash2(floor(p * 1.9))) * smoothstep(0.30, 0.14, distance(fract(p * 1.9), vec2(0.5))) * near * 0.8);
  oldRise = (0.02 * streak - 0.055 * rut - 0.012 * hoof) * near; return c;
}
/** Boards laid across the way, 24 cm each, on a beam along the kerb. */
vec3 oldPlanks(vec2 p, float lane, vec2 out1, vec2 grain, float px) {
  vec2 g = length(out1) > 0.25 ? out1 : vec2(grain.y, -grain.x); bool turned = abs(dot(g, grain)) > abs(dot(g, vec2(-grain.y, grain.x))); vec2 along = turned ? vec2(-grain.y, grain.x) : grain, lie = vec2(-along.y, along.x);
  float s = dot(p, along) / 0.24, id = floor(s), f = fract(s), soft = px / 0.24 + 0.02, fine = 1.0 - smoothstep(0.03, 0.13, px), one = hash2(vec2(id, 5.0)), two = hash2(vec2(id, 11.0)), v = dot(p, lie), end = -2.65 - 0.10 * two;
  float seam = (1.0 - box1(0.05, 0.95, f, soft)) * fine, joint = (1.0 - smoothstep(0.012, 0.03 + px, abs(lane - end))) * fine, beam = smoothstep(-0.26, -0.22, lane) * step(lane, 0.0), veins = mix(0.5, noise2(vec2(v * 2.1 + one * 40.0, s * 5.0)) * 0.6 + noise2(vec2(v * 5.0 + one * 70.0, s * 13.0)) * 0.4, fine);
  vec3 wood = mix(vec3(0.245, 0.215, 0.175), vec3(0.385, 0.335, 0.262), mix(0.5, one, 0.35 + 0.65 * fine)); wood = mix(wood, vec3(0.350, 0.270, 0.178), step(0.93, two) * fine * 0.8); wood *= 0.72 + 0.56 * veins; wood *= 0.88 + 0.24 * noise2(p * 0.6);
  float nail = (1.0 - smoothstep(0.012, 0.022, length(vec2((abs(f - 0.5) - 0.28) * 0.24, abs(abs(lane + 1.4) - 1.05))))) * (1.0 - smoothstep(0.004, 0.015, px));
  wood = mix(wood, vec3(0.055, 0.045, 0.035), max(max(seam, joint) * 0.85, nail * 0.7)); wood = mix(wood, vec3(0.255, 0.215, 0.165) * (0.62 + 0.7 * noise2(vec2(dot(p, along) * 0.7, v * 24.0))), beam);
  oldRise = (0.012 * (one - 0.5) - 0.014 * max(seam, joint)) * (1.0 - beam) * fine; return wood;
}`;
/** The strip of the railway over all of it. `railed` is 1 in the blocks it runs through. */
const TRACK = `
if (railed > 0.5 && uOld.x > 0.004 && dr < 0.99) { vec4 trackO = railwayO(vAt, max(length(dFdx(vAt)), length(dFdy(vAt))), mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.215, 0.082), 0.5 * fbm(vAt * 0.21 + 3.0) + 0.5 * noise2(vAt * 4.0))); trackO.a *= uOld.x; real = mix(real, trackO.rgb, trackO.a); float less = 1.0 - trackO.a; road *= less; walk *= less; green *= less; sod *= less; paved *= less; }`;
/** The same for the ground of the far ring, in the words of src/far/look.ts: fields outside, and in the town grass and trodden earth between the houses. */
export const FARLAND = `
if (uOld.x > 0.004 && known > 0.0) {
  if (townO(vAt) < 0.5) { float laneF, woodedF; vec3 landO = fieldsO(vAt, pix1, laneF, woodedF); real = mix(real, mix(landO, floor1, wood * step(laneF, -0.5)), uOld.x); green = mix(green, 1.0 - smoothstep(-0.2, 0.3, laneF), uOld.x); road *= 1.0 - uOld.x; walk *= 1.0 - uOld.x; }
  else { vec3 grassO = mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.222, 0.082), 0.55 * fbm(vAt * 0.21 + 3.0) + 0.45 * noise2(vAt * 1.7)); real = mix(real, mix(mix(oldEarth(vAt, pix1), grassO, 0.35 + 0.6 * smoothstep(0.40, 0.58, fbm(vAt * 0.17 + 13.0))), floor1, wood), uOld.x); }
  loose *= 1.0 - uOld.x;
}`;
/** The simple houses of the far ring as they were: boards left grey or whitewashed, small windows, shingles. */
export const FARWALL = `
Skin farOld(vec2 q, float len, float top, float seed, bool roof) {
  float one = hash1(seed + 21.0), two = hash1(seed + 33.0), px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004;
  if (roof) { float row = q.y / 0.16, thin = 1.0 - smoothstep(0.25, 0.9, fwidth(row)); return Skin(mix(vec3(0.115, 0.098, 0.080), vec3(0.190, 0.168, 0.138), one) * (0.86 + 0.28 * noise2(q * 1.3 + seed)) * (1.0 - 0.3 * thin * (1.0 - smoothstep(0.0, 0.3, fract(row)))), 0.95, vec3(0.0)); }
  vec3 wall = one < 0.52 ? mix(vec3(0.205, 0.178, 0.142), vec3(0.315, 0.278, 0.222), two) : one < 0.86 ? mix(vec3(0.60, 0.57, 0.49), vec3(0.72, 0.69, 0.61), two) : one < 0.94 ? vec3(0.34, 0.27, 0.15) : vec3(0.27, 0.105, 0.068);
  float board = q.y / 0.17, fine = 1.0 - smoothstep(0.25, 0.9, fwidth(board)); wall *= (0.88 + 0.22 * noise2(vec2(q.x * 0.7, q.y * 2.0) + seed)) * (1.0 - 0.26 * fine * (1.0 - smoothstep(0.0, 0.25, fract(board))));
  float bay = len / max(1.0, floor(len / 2.9 + 0.3)), a = fract(q.x / bay) * bay - bay * 0.5, level = floor(q.y / 2.7), b = q.y - level * 2.7, cell = floor(q.x / bay) + level * 7.0, there = step(1.7, bay) * step(b + 2.7 * level + 0.3, top) * step(0.22, hash1(seed + cell * 3.1));
  float pane = there * box1(-0.42, 0.42, a, px) * box1(0.95, 2.1, b, py), bars = pane * (1.0 - box1(-0.38, -0.03, a, px) - box1(0.03, 0.38, a, px)), rim = there * box1(-0.54, 0.54, a, px) * box1(0.83, 2.22, b, py) - pane;
  float lit = pane * uNight * step(0.62, hash1(seed + cell * 5.7)); return Skin(mix(mix(wall, wall * 0.62 + 0.05, max(rim, 0.0)), vec3(0.035, 0.038, 0.040), pane * (1.0 - 0.6 * max(bars, 0.0))), mix(0.92, 0.25, pane), lit * vec3(1.0, 0.62, 0.28) * 0.55);
}`;
/** Bends the normal by \`oldRise\`. Goes where the normal maps end. */
export const RELIEF = "if (uOld.x > 0.004) { vec3 axO = -dFdx(vViewPosition), ayO = -dFdy(vViewPosition), r1O = cross(ayO, normal), r2O = cross(normal, axO); float dtO = dot(axO, r1O); vec3 bentO = abs(dtO) * normal - sign(dtO) * (dFdx(oldRise) * r1O + dFdy(oldRise) * r2O); if (dot(bentO, bentO) > 0.0) normal = normalize(mix(normal, normalize(bentO), uOld.x)); }";
/** A road in winter before there were ploughs and salt: snow trodden hard, pairs of runner tracks, a brown path where the horses go. It asks for the struct Ice of src/slush.ts. */
export const SLEIGHS = `
Ice packedOn(vec2 at, float rim, float lane, float laned, float foot, float fine, float mid, float slow) {
  float across = laned > 0.5 ? fract(lane) * 3.3 : rim, px = fwidth(at.x) + fwidth(at.y), wander = 0.62 * (noise2(at * 0.045) - 0.5) + 0.10 * (noise2(at * 0.31 + 9.0) - 0.5), runs = 0.0, hoofs = 0.0;
  if (abs(rim) < 3.9 || laned > 0.5) for (int k = 0; k < 2; k++) { float way = across - 1.15 - 0.62 * float(k) + wander * (1.0 + 0.6 * float(k)), off = abs(abs(way) - 0.50), worn = 0.45 + 0.55 * noise2(at * 0.07 + 31.0 * float(k)); runs = max(runs, worn * (1.0 - smoothstep(0.022, 0.045 + px, off)) * min(1.0, 0.09 / max(px, 0.001))); hoofs = max(hoofs, worn * (1.0 - smoothstep(0.10, 0.36, abs(way)))); }
  vec3 snow = mix(vec3(0.60, 0.63, 0.68), vec3(0.78, 0.81, 0.86), 0.5 * mid + 0.5 * slow) * (0.90 + 0.16 * fine), straw1 = vec3(0.37, 0.30, 0.215);
  vec3 c = mix(snow, straw1, 0.42 * smoothstep(0.50, 0.82, noise2(at * 0.9 + 4.0)) * smoothstep(0.35, 0.75, slow) + 0.55 * hoofs * smoothstep(0.30, 0.75, noise2(at * 3.1))); c = mix(c, c * vec3(0.60, 0.65, 0.73), runs * 0.8);
  c = mix(c, vec3(0.80, 0.83, 0.88) * (0.92 + 0.12 * fine), 1.0 - smoothstep(0.1, 0.9, rim + 0.5 * (mid - 0.5)));
  return Ice(c, mix(0.82, 0.38, runs), foot, 0.0);
}`;
/** The ground beyond the town in place of `real`: fields, bush and country roads. `beyondO` is 1 there. */
export const BEYOND = `
if (beyondO > 0.5) { float laneF, woodedF; vec3 landO = fieldsO(vAt, max(length(dFdx(vAt)), length(dFdy(vAt))), laneF, woodedF); real = mix(real, landO, uOld.x); green = mix(green, 1.0 - smoothstep(-0.2, 0.3, laneF), uOld.x); road = mix(road, smoothstep(-0.05, 0.05, laneF), uOld.x); lane1 = mix(lane1, laneF, uOld.x); paved *= 1.0 - uOld.x; sod *= 1.0 - uOld.x; walk *= 1.0 - uOld.x; hard *= 1.0 - uOld.x; }`;
/** The ground of the old city in place of `real`, today's. It asks the words of src/city/look.ts and tells them where its roads and its grass are. */
export const GROUND = `
float beyondO = uOld.x > 0.004 && dr < 0.99 && townly < 0.9 ? (townly < 0.1 ? 1.0 : 1.0 - townO(vAt)) : 0.0;${BEYOND}
if (uOld.x > 0.004 && dr < 0.99 && beyondO < 0.5) {
  float pxO = max(length(dFdx(vAt)), length(dFdy(vAt))), laneO = lane1; vec2 outO = vec2(texture2D(drive, vUv1 - vec2(0.0078125, 0.0)).r - texture2D(drive, vUv1 + vec2(0.0078125, 0.0)).r, texture2D(drive, vUv1 - vec2(0.0, 0.0078125)).r - texture2D(drive, vUv1 + vec2(0.0, 0.0078125)).r) * kerb * 0.5; ${roads}
  float roadO = max(max(road, hard), smoothstep(-0.04, 0.04, laneO)), rimO = smoothstep(-0.26, -0.22, laneO) * (1.0 - roadO), boardsO = max(paved, rimO) * (1.0 - roadO);
  float lawnO = (texture2D(drive, vUv1).g - 0.502) * 15.94, rough1O = noise2(vAt * 2.7) - 0.5, rough2O = noise2(vAt * 0.33 + 7.0), closeO = 1.0 - smoothstep(60.0, 240.0, away1);
  vec3 grassO = mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.222, 0.082), 0.55 * fbm(vAt * 0.21 + 3.0) + 0.45 * noise2(vAt * 5.0)) * (0.72 + 0.56 * mix(0.5, noise2(vAt * 31.0), closeO));
  float homely = smoothstep(-6.5, -3.5, lawnO), verge = homely * (1.0 - roadO) * smoothstep(-1.05, -0.75, laneO + 0.35 * rough1O), ragged = homely * (1.0 - smoothstep(-0.10, 0.65, laneO - 0.9 * rough2O + 0.5 * rough1O)) * roadO * (1.0 - hard), creep = smoothstep(-0.55, 0.0, lawnO + 0.8 * rough1O) * (1.0 - roadO);
  vec3 oldO = mix(mix(oldEarth(vAt, pxO), grassO, 0.9 * smoothstep(0.46, 0.60, fbm(vAt * 0.17 + 13.0) + 0.05 * rough1O)), mix(mix(real, grassO, 0.35), grassO, max(sod, creep) * 0.75), max(max(green * (1.0 - roadO) * (1.0 - paved), sod), creep));
  if (boardsO > 0.0) oldO = mix(oldO, oldPlanks(vAt, laneO, outO, grain, pxO), boardsO * (1.0 - creep) * (1.0 - verge));
  oldO = mix(oldO, grassO, verge); if (roadO > 0.0) oldO = mix(oldO, mix(oldRoad(vAt, laneO, outO, pxO), grassO, ragged), roadO);
  real = mix(real, oldO, uOld.x); green = mix(green, max(green * (1.0 - roadO), max(verge, creep)), uOld.x); walk = mix(walk, max(walk, boardsO) * (1.0 - roadO) * (1.0 - max(verge, creep)), uOld.x); road = mix(road, roadO * (1.0 - ragged), uOld.x); lane1 = mix(lane1, laneO, uOld.x); paving = mix(paving, vec3(0.30, 0.265, 0.21), uOld.x);
}${TRACK}`;
