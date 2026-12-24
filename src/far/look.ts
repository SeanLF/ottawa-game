import * as THREE from "three";
import { patch } from "../core";
import { facade } from "../facade.glsl.js";
import type { Files } from "./files";

export const ROW = 16, BASE = 8;
export const uCells: { value: THREE.Texture | null } = { value: null }, uThin = { value: 0 }, uSprout = { value: 0 };
const rise = `
uniform float uSprout; float sprout(vec2 p) { float t = clamp((uSprout - distance(p, uMe.xy)) / (60.0 + uSprout * 0.25), 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }`;
const maps = `
uniform sampler2D high0; uniform sampler2D high1; uniform sampler2D high2; uniform sampler2D cells;
const vec3 HALF3 = vec3(4096.0, 12288.0, 32768.0); const vec3 PHOTO3 = vec3(3072.0, 12288.0, 32768.0);
float reachOf(vec2 p) { vec2 a = abs(p); return max(a.x, a.y); }
vec2 uvOf(vec2 p, float half1) { return p / (2.0 * half1) + 0.5; }
float highAt(vec2 p) {
  float r = reachOf(p), a = smoothstep(3600.0, 4000.0, r), b = smoothstep(11000.0, 12000.0, r);
  float h = a < 1.0 ? textureLod(high0, uvOf(p, HALF3.x), 0.0).r : 0.0;
  if (a > 0.0) { float m = b < 1.0 ? textureLod(high1, uvOf(p, HALF3.y), 0.0).r : 0.0; if (b > 0.0) m = mix(m, textureLod(high2, uvOf(p, HALF3.z), 0.0).r, b); h = mix(h, m, a); }
  return h;
}`;
const yields = (much: string): string => `float gone1 = ${much}; if (gone1 > 0.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < gone1) discard;`;
const photo = `
uniform sampler2D photo0; uniform sampler2D photo1; uniform sampler2D photo2;
vec4 photoAt(vec2 p) {
  float r = reachOf(p), a = smoothstep(2760.0, 3000.0, r), b = smoothstep(11000.0, 12000.0, r);
  return mix(mix(texture2D(photo0, uvOf(p, PHOTO3.x)), texture2D(photo1, uvOf(p, PHOTO3.y)), a), texture2D(photo2, uvOf(p, PHOTO3.z)), b);
}`;
const closer = `#include <project_vertex>
if (vHold > 0.5) { float nearer = mvPosition.z * 0.994 + 2.0; gl_Position.z = (projectionMatrix[2][2] * nearer + projectionMatrix[3][2]) / -nearer * gl_Position.w; }`;
const finish = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  const first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.vertexShader = s.vertexShader.replace("#include <project_vertex>", closer).replace("#include <fog_vertex>", "vFogDepth = length(mvPosition.xyz);");
  };
  return m;
};
export const looks = ({ heights, photos, canopy, ways }: Files) => {
  const uniforms = { uThin, uSprout, cells: uCells, canopy: { value: canopy.map }, ways: { value: ways.map }, ...Object.fromEntries(heights.map((c, k) => [`high${k}`, { value: c.map }])), ...Object.fromEntries(photos.map((c, k) => [`photo${k}`, { value: c.map }])) };
  const ground = finish(patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), "farGround", `${maps}
attribute vec3 node; flat varying float vShare; varying vec2 vAt; float vHold;`, `
vec2 at1 = node.xy + position.xy * node.z, cell1 = floor((node.xy + 0.5) / 128.0) + 64.0; vec4 owner = node.z < 129.0 && min(cell1.x, cell1.y) >= 0.0 && max(cell1.x, cell1.y) < 128.0 ? texelFetch(cells, ivec2(cell1), 0) : vec4(0.0);
vShare = owner.r; vHold = owner.g; vAt = at1; transformed = vec3(at1.x, highAt(at1) - position.z * (node.z * 0.05 + 3.0), -at1.y);`, `${maps}${photo}
flat varying float vShare; varying vec2 vAt; uniform sampler2D ways; float wet1 = 0.0;`, {
    color_fragment: `${yields("vShare * nearBy(vAt)")}
vec4 shot = photoAt(vAt); vec3 real = shot.rgb; float dr = dreamAt(vAt); wet1 = smoothstep(0.35, 0.65, 1.0 - shot.a);
float grey = dot(real, vec3(0.3, 0.6, 0.1)), green = smoothstep(0.10, 0.40, (real.g - max(real.r, real.b)) / (real.g + 0.004)), wood = green * (1.0 - smoothstep(0.10, 0.19, grey)); vec3 town = pow(real, vec3(0.86)) * 0.84 * vec3(1.07, 1.0, 0.87); real = mix(town, real, green);
vec2 sheet = uvOf(vAt, PHOTO3.x); vec3 plan = vec3(texture2D(ways, sheet * vec2(1.0, 2.0 / 3.0)).r, texture2D(ways, sheet * vec2(0.5, 1.0 / 3.0) + vec2(0.0, 2.0 / 3.0)).r, texture2D(ways, sheet * vec2(0.5, 1.0 / 3.0) + vec2(0.5, 2.0 / 3.0)).r); float off1 = distance(vAt, uMe.xy), fine1 = 1.0 - smoothstep(18.0, 70.0, off1), known = (1.0 - smoothstep(2900.0, 3040.0, reachOf(vAt))) * mix(0.95, 0.5, smoothstep(150.0, 900.0, off1)), lane = (plan.r - 0.502) * 7.97, soft1 = 0.1 + fwidth(lane) * 0.7, road = smoothstep(-soft1, soft1, lane), sod = smoothstep(0.35, 0.65, plan.g) * (1.0 - road), stone1 = smoothstep(-soft1, soft1, (plan.b - 0.502) * 7.97), tone = clamp(dot(textureLod(photo0, sheet, 3.0).rgb, vec3(0.33)), 0.10, 0.5), grit = 0.5, tuft = 0.5;
if (fine1 > 0.0) { grit = mix(0.5, noise2(vAt * 34.0) * 0.5 + noise2(vAt * 90.0) * 0.5, fine1); tuft = mix(0.5, noise2(vAt * 9.0) * 0.5 + noise2(vAt * 28.0) * 0.5, fine1); }
vec2 pav = fract(vAt / 1.5); float ps = fwidth(vAt.x) / 1.5 + 0.006, joint = (1.0 - box1(0.012, 0.988, pav.x, ps) * box1(0.012, 0.988, pav.y, ps)) * fine1, sway = fbm(vAt * 0.12);
vec3 tarmac = vec3(0.16, 0.158, 0.155) * (0.75 + tone * 0.9) * (0.82 + 0.36 * grit), paving = mix(vec3(0.34, 0.33, 0.31) * (0.70 + tone * 0.7) * (0.97 + 0.10 * (grit - 0.5)), vec3(0.14), joint * 0.6); paving = mix(paving, vec3(0.40, 0.39, 0.37) * (0.85 + 0.2 * grit), smoothstep(-0.45, -0.2, lane)); vec3 turf = mix(vec3(0.115, 0.175, 0.055), vec3(0.20, 0.25, 0.085), sway) * (0.65 + tone * 1.3) * (0.70 + 0.70 * tuft);
real = mix(real, mix(mix(paving, turf, sod), tarmac, road), known); green = mix(green, sod, known); wood *= 1.0 - known * 0.9; grey = mix(grey, dot(real, vec3(0.3, 0.6, 0.1)), known);
float leafy = max(green, dr * 0.7); vec3 lawn = mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), fbm(vAt * 0.02)); vec3 land = mix(real, lawn * (0.6 + 1.2 * grey), dr * 0.6 * (1.0 - wood)); land = mix(land, mix(mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), sway * 0.5 + tuft * 0.5), vec3(0.43, 0.355, 0.285) * (0.80 + 0.25 * sway + 0.2 * (grit - 0.5)), stone1), known * smoothstep(0.1, 0.8, dr));
land = mix(land, grey * mix(vec3(2.2, 1.15, 0.32), vec3(1.7, 0.75, 0.28), noise2(vAt * 0.013)), wood * uSeason.y * 0.8); land = mix(land, grey * vec3(1.35, 1.65, 0.5), leafy * uSeason.z * 0.5); land = mix(land, vec3(0.105, 0.086, 0.072) * (0.6 + 5.0 * grey), wood * uSeason.w * 0.85); land = mix(land, grey * vec3(1.15, 1.0, 0.62), (green - wood) * max(uSeason.w, uSeason.y * 0.5) * 0.55);
vec2 wv = vAt * 0.012 + uT * vec2(0.012, 0.009); float ripple = noise2(wv) + 0.5 * noise2(wv * 2.7), ice = smoothstep(0.35, 0.75, uSeason.x); vec3 deep = mix(mix(vec3(0.045, 0.075, 0.062), vec3(0.075, 0.115, 0.092), ripple), mix(vec3(0.03, 0.085, 0.085), vec3(0.05, 0.13, 0.12), ripple), dr); deep = mix(deep, mix(vec3(0.36, 0.45, 0.50), vec3(0.56, 0.63, 0.68), fbm(vAt * 0.03)), ice);
ploughed = wet1 * (1.0 - ice * smoothstep(0.42, 0.6, fbm(vAt * 0.012)) * 0.9); ploughed = max(ploughed, max(wood * 0.62, road * known * 0.85 * (1.0 - dr)) * (1.0 - wet1)); diffuseColor.rgb = mix(land, deep, wet1);`,
    roughnessmap_fragment: "roughnessFactor = mix(0.95, mix(0.12, 0.35, ice), wet1);",
    normal_fragment_begin: `float e1 = reachOf(vAt) < 3900.0 ? 16.0 : reachOf(vAt) < 11900.0 ? 64.0 : 128.0; vec3 slope = vec3(highAt(vAt - vec2(e1, 0.0)) - highAt(vAt + vec2(e1, 0.0)), 2.0 * e1, highAt(vAt + vec2(0.0, e1)) - highAt(vAt - vec2(0.0, e1))); normal = normalize((viewMatrix * vec4(normalize(mix(slope, vec3(0.0, 1.0, 0.0), wet1)), 0.0)).xyz);`,
  }, uniforms) as THREE.MeshStandardMaterial);
  const house = finish(patch(new THREE.MeshStandardMaterial({ roughness: 0.9 }), "farHouse", `
uniform sampler2D cells; uniform float uThin; attribute vec4 spot; attribute vec4 tall; attribute vec4 turn; flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; varying vec3 vWall; varying vec2 vAt; float vHold; ${rise}`, `
vec2 cell1 = vec2(mod(turn.w, 256.0), floor(turn.w / 256.0)); vec4 owner = cell1.x < 127.5 && cell1.y < 127.5 ? texelFetch(cells, ivec2(cell1), 0) : vec4(0.0); float near1 = nearBy(spot.xy); vShare = near1 < 0.999 ? 0.0 : owner.r; vHold = owner.g;
float c1 = cos(turn.x), s1 = sin(turn.x), side1 = abs(normal.x); vec2 eye1 = uMe.xy - spot.xy; float facing = normal.y > 0.5 ? 1.0 : side1 > 0.5 ? (c1 * eye1.x + s1 * eye1.y < 0.0 ? -1.0 : 1.0) : (s1 * eye1.x - c1 * eye1.y < 0.0 ? -1.0 : 1.0); vec2 local = position.xz * facing * vec2(1.0, -1.0) * spot.zw, at1 = spot.xy + vec2(c1 * local.x - s1 * local.y, s1 * local.x + c1 * local.y);
vDream = dreamAt(spot.xy); vec3 flats = mix(tall.yzw, vec3(low(tall.y), low(tall.z), low(tall.w)), vDream); float shown1 = clamp((max(max(spot.z, spot.w) * 0.35, tall.z - tall.y) / (length(eye1) * uThin + 0.01) - 1.0) * 5.0, 0.0, 1.0), rise1 = sprout(spot.xy), cut1 = owner.r > 0.5 && near1 < 0.999 ? flats.z * near1 : 0.0, foot1 = max(flats.x, cut1), up1 = (position.y > 0.5 ? max(foot1, mix(flats.x, flats.y, shown1)) : foot1 < 0.1 ? -4.0 : foot1) * rise1, long1 = mix(spot.z, spot.w, side1);
vWho = vec4(long1, flats.z, turn.y, turn.z); vWall = vec3((mix(position.x * normal.z, -position.z * normal.x, side1) + 0.5) * long1, up1, normal.y); vAt = at1;
transformed = vShare > 0.995 || shown1 <= 0.0 || rise1 <= 0.0 || cut1 >= flats.y ? vec3(0.0, -900.0, 0.0) : vec3(at1.x, tall.x + up1, -at1.y); vNormal = normalize(normalMatrix * vec3(facing * (c1 * normal.x + s1 * normal.z), normal.y, facing * (c1 * normal.z - s1 * normal.x)));`, `${maps}${photo}
flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; varying vec3 vWall; varying vec2 vAt; const vec2 vFoot = vec2(0.0); const vec4 vPaint = vec4(0.0); ${facade}`, {
    color_fragment: `${yields("vShare")}
Skin skin; vec2 q1 = vWall.xy; float wide2 = max(fwidth(q1.x), fwidth(q1.y));
if (vWall.z > 0.5) {
  vec3 tar = mix(vec3(0.24, 0.235, 0.23) * (0.8 + 0.35 * noise2(vAt * 0.5)), pow(photoAt(vAt).rgb, vec3(0.85)) * 0.72, 1.0 - smoothstep(22.0, 40.0, vWall.y)), meadow = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), fbm(vAt * 0.7 + vWho.z) * 0.7 + noise2(vAt * 6.0) * 0.4);
  skin = Skin(mix(tar, meadow, smoothstep(0.2, 0.7, vDream)), 0.95, vec3(0.0));
} else {
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outV = normalize(vNormal), alongV = cross(upV, outV), eyeV = -normalize(vViewPosition), ray1 = vec3(dot(eyeV, alongV), dot(eyeV, upV), dot(eyeV, outV));
  if (vDream < 0.5) skin = today(q1, vWho.x, vWho.y, vWho.z, vWho.w, ray1); else skin = timber(q1, vWho.x, vWho.y, vWho.z, 0.0);
  float blur1 = smoothstep(0.35, 1.3, wide2) * uNight; if (blur1 > 0.0 && q1.y < vWho.y - 1.0) { float l1 = max(0.0, log2(wide2 / 1.1)), l0 = floor(l1); vec2 w0 = vec2(3.2, 3.4) * exp2(l0); float lit = mix(step(0.66, hash2(floor(q1 / w0) + vWho.z)), step(0.66, hash2(floor(q1 / w0 / 2.0) + vWho.z)), l1 - l0); skin.glow += blur1 * lit * mix(vec3(1.0, 0.66, 0.34), vec3(0.95, 0.88, 0.75), hash1(vWho.z)) * 0.2; }
}
diffuseColor.rgb = skin.col;`,
    roughnessmap_fragment: "roughnessFactor = skin.rough;",
    emissivemap_fragment: "totalEmissiveRadiance = skin.glow;",
  }, uniforms) as THREE.MeshStandardMaterial);
  const tree = finish(patch(new THREE.MeshLambertMaterial(), "farTree", `${maps}${rise}
uniform sampler2D canopy; attribute vec3 node; attribute vec2 spot; varying vec3 vLeaf; flat varying vec3 vTone; flat varying float vShare; float vHold;`, `
float unit1 = node.z / ${(ROW * BASE).toFixed(1)}, size1 = unit1; vec2 id1 = floor(node.xy / ${BASE.toFixed(1)} + 0.5) + spot * unit1, up1 = floor(id1 / (2.0 * unit1)) * 2.0 * unit1, cell1 = id1; float r1 = hash2(up1 + unit1 * 0.37); bool stays = distance(id1, up1 + unit1 * vec2(step(0.5, fract(r1 * 2.0)), step(0.5, r1))) < 0.5;
for (int k = 0; k < 9; k++) { if (size1 < 1.5) break; size1 *= 0.5; float q = hash2(cell1 + size1 * 0.37); cell1 += size1 * vec2(step(0.5, fract(q * 2.0)), step(0.5, q)); }
vec2 at1 = (cell1 + 0.15 + 0.7 * vec2(hash2(cell1 + 3.1), hash2(cell1.yx + 7.7))) * ${BASE.toFixed(1)}; vTone = vec3(hash2(cell1 + 0.5), hash2(cell1.yx + 17.0), 0.0);
vec2 own1 = floor(at1 / 128.0) + 64.0; vec4 owner = min(own1.x, own1.y) >= 0.0 && max(own1.x, own1.y) < 128.0 ? texelFetch(cells, ivec2(own1), 0) : vec4(0.0); vShare = owner.r * nearBy(at1); vHold = owner.g;
float code1 = reachOf(at1) < 12280.0 ? textureLod(canopy, uvOf(at1, 12288.0), 0.0).r * 255.0 : 0.0, dream1 = dreamAt(at1), wide1 = unit1 * ${BASE.toFixed(1)}, thick1 = smoothstep(40.0, 150.0, textureLod(canopy, uvOf(at1, 12288.0), clamp(log2(wide1 / 12.0) + 1.0, 0.0, 6.0)).r * 255.0);
float tall1 = code1 > 85.0 ? 4.5 + (code1 - 110.0) / 135.0 * 14.0 : code1 > 40.0 && vTone.y < 0.45 * dream1 ? 7.0 : 0.0; vec3 foot = vec3(at1.x, highAt(at1), -at1.y), eye1 = cameraPosition - foot; float grow1 = smoothstep(4.4, 6.0, length(eye1) / node.z);
tall1 *= (0.75 + 0.6 * vTone.x) * mix(1.0, 1.3, dream1) * sprout(at1); wide1 *= mix(0.75, 1.4, thick1) * (stays ? 1.0 + grow1 : 1.0 - grow1); wide1 = max(wide1, step(0.01, wide1) * tall1 * 0.8 * min(1.0, stays ? 1.0 : 2.0 - 2.0 * grow1));
vec3 back1 = normalize(eye1), side1 = normalize(cross(vec3(0.0, 1.0, 0.0), back1)), over1 = cross(back1, side1); float bump1 = 0.86 + 0.28 * hash2(vTone.xy * 91.0 + position.xy * 7.0); vTone.z = wide1;
vLeaf = vec3(position.xy, tall1); transformed = tall1 < 1.0 || wide1 < 1.0 || vShare > 0.995 ? vec3(0.0, -900.0, 0.0) : foot + side1 * position.x * wide1 * bump1 + over1 * (position.y * tall1 * mix(1.0, bump1, step(0.2, position.y)));
vNormal = normalize(normalMatrix * (side1 * position.x * 1.5 + vec3(0.0, 0.25 + position.y * 0.9, 0.0) + back1 * 0.45));`, `
flat varying float vShare; flat varying vec3 vTone; varying vec3 vLeaf;`, {
    color_fragment: `${yields("vShare")}
bool ever = vTone.x > 0.86; float top = clamp(vLeaf.y, 0.0, 1.0), crumb = noise2(vLeaf.xy * vec2(5.0, 3.0) + vTone.xy * 50.0), l1 = mix(0.045, 0.185, top) * (0.65 + 0.7 * crumb), bark = 0.0;
vec2 at2 = vec2(vLeaf.x * vTone.z, vLeaf.y * vLeaf.z) + vTone.xy * 97.0; float wide2 = max(fwidth(at2.x), fwidth(at2.y)), close2 = 1.0 - smoothstep(0.05, 0.20, wide2), round2 = 1.0 - smoothstep(0.35, 0.80, wide2);
if (round2 > 0.0) {
  float puff = noise2(at2 * 0.75), twig = mix(0.5, noise2(at2 * 2.9), 1.0 - smoothstep(0.15, 0.40, wide2)), blade = close2 > 0.0 ? mix(0.5, noise2(at2 * 9.0), close2) : 0.5, rim2 = length(vec2(vLeaf.x / 0.47, (vLeaf.y - 0.58) / 0.41)) + (0.75 - puff) * 0.42 + (0.5 - twig) * 0.30 + (0.5 - blade) * 0.22; bark = step(abs(vLeaf.x * vTone.z + (noise2(at2.yy * 0.6) - 0.5) * 0.5), 0.10 + 0.018 * vLeaf.z) * step(vLeaf.y, 0.45) * step(1.0, rim2);
  if (rim2 > 2.0 - round2 && bark < 0.5) discard; l1 = mix(l1, mix(0.035, 0.20, smoothstep(0.25, 0.95, top * 0.45 + puff * 0.45 + twig * 0.25)) * (0.55 + 0.9 * blade), round2);
}
vec3 leaf = l1 * (ever ? vec3(0.62, 0.95, 0.55) : mix(vec3(0.80, 1.18, 0.30), vec3(1.10, 1.28, 0.34), vTone.y)); if (!ever) {
  leaf = mix(leaf, l1 * vec3(1.5, 1.9, 0.5), uSeason.z * 0.7); leaf = mix(leaf, l1 * (vTone.y < 0.35 ? vec3(2.3, 0.62, 0.22) : vTone.y < 0.7 ? vec3(2.4, 1.15, 0.25) : vec3(2.2, 1.6, 0.35)), clamp(uSeason.y * 1.6 - vTone.x * 0.5, 0.0, 1.0));
  leaf = mix(leaf, vec3(0.125, 0.102, 0.086) * (0.7 + 0.5 * crumb), clamp(uSeason.w * 1.5 - vTone.x * 0.5, 0.0, 1.0)); }
diffuseColor.rgb = mix(leaf, vec3(0.60, 0.65, 0.72), uSeason.x * smoothstep(0.35, 0.9, top * 0.6 + crumb * 0.5) * (ever ? 0.6 : 0.3)); if (bark > 0.5) diffuseColor.rgb = vec3(0.105, 0.082, 0.062) * (0.7 + 0.6 * crumb);`,
  }, uniforms) as unknown as THREE.MeshStandardMaterial);
  return { ground, house, tree };
};
