import * as THREE from "three";
import { patch } from "../core/core";
import { facade } from "../buildings/facade.glsl.ts";
import { FIELDS, PLOTS } from "../old/fields";
import { TOWN } from "../old/limits";
import { EARTH, FARLAND, FARWALL } from "../old/shader";
import { TINT } from "../water/tint";
import type { Files } from "./files";
import { MARGIN, TABLE } from "./pieces";
import { HALVES, LEVEL, type plan, REGION } from "./plan";
import { BRICK, PALE } from "./tones";

export const ROW = 16,
  BASE = 8;
export const uCells: { value: THREE.Texture | null } = { value: null },
  uThin = { value: 0 },
  uSprout = { value: 0 };
const rise = `
uniform float uSprout; float sprout(vec2 p) { float t = clamp((uSprout - distance(p, uMe.xy)) / (60.0 + uSprout * 0.25), 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }`;
const maps = `
uniform sampler2D high; uniform sampler2D wide; uniform sampler2D cells; const vec2 PHOTO2 = vec2(3072.0, 32768.0);
float reachOf(vec2 p) { vec2 a = abs(p); return max(a.x, a.y); }
vec2 uvOf(vec2 p, float half1) { return p / (2.0 * half1) + 0.5; }
float highAt(vec2 p) {
  vec2 q = (p - vec2(${REGION.x.toFixed(1)}, ${REGION.y.toFixed(1)})) / vec2(${REGION.w.toFixed(1)}, ${REGION.h.toFixed(1)}), d = min(q, 1.0 - q) * vec2(${REGION.w.toFixed(1)}, ${REGION.h.toFixed(1)}); float inner = smoothstep(200.0, 1200.0, min(d.x, d.y));
  return mix(inner < 1.0 ? textureLod(wide, uvOf(p, 32768.0), 0.0).r : 0.0, textureLod(high, q, 0.0).r + ${LEVEL.toFixed(1)}, inner);
}`;
const here = "vec2 home1 = vec2(modelMatrix[3].x, -modelMatrix[3].z);";
/** A block is only ever near him, so the small ring of owners is read as if it repeated. */
const owned = `vec4 ownerAt(vec2 p) { vec2 d = abs(p - uMe.xy); return max(d.x, d.y) < 3000.0 ? texelFetch(cells, ivec2(mod(floor(p / 128.0), 128.0)), 0) : vec4(0.0); }`;
const planned = `
precision highp sampler2DArray; uniform sampler2DArray plans; uniform sampler2DArray lands; uniform vec3 uWin[${HALVES.length}];
float inWin(vec2 p, int k) { vec2 a = abs(p - uWin[k].xy); return 1.0 - smoothstep(0.86, 0.96, max(a.x, a.y) / uWin[k].z); }
vec3 onWin(vec2 p, int k) { return vec3((p - uWin[k].xy) / (2.0 * uWin[k].z) + 0.5, float(k)); }`;
const yields = (much: string): string =>
  `float gone1 = ${much}; if (gone1 > 0.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < gone1) discard;`;
const photo = `
uniform sampler2D photo0; uniform sampler2D photo1;
vec4 photoAt(vec2 p) {
  return mix(texture2D(photo0, uvOf(p, PHOTO2.x)), texture2D(photo1, uvOf(p, PHOTO2.y)), smoothstep(2760.0, 3000.0, reachOf(p)));
}`;
const closer = `#include <project_vertex>
if (vHold > 0.5) { float nearer = mvPosition.z * 0.994 + 2.0; gl_Position.z = (projectionMatrix[2][2] * nearer + projectionMatrix[3][2]) / -nearer * gl_Position.w; }`;
const finish = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  const first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.vertexShader = s.vertexShader
      .replace("#include <project_vertex>", closer)
      .replace("#include <fog_vertex>", "vFogDepth = length(mvPosition.xyz);");
    s.fragmentShader = `#define FOG_ROUND\n${s.fragmentShader}`;
  };
  return m;
};
/** Walls that no house in the city has: a hall of light ribbed metal with one large door, and the open decks of a parking garage. */
const works = `
Skin hall(vec2 q, float len, float top, float seed) {
  float h1 = hash1(seed + 3.0), h2 = hash1(seed + 5.0), px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, fine = 1.0 - smoothstep(0.05, 0.22, px);
  vec3 sheet = h1 < 0.5 ? vec3(0.50, 0.51, 0.51) : h1 < 0.75 ? vec3(0.42, 0.46, 0.49) : vec3(0.52, 0.49, 0.43), col = sheet * (0.92 + 0.12 * noise2(vec2(q.x * 0.6, q.y * 0.12) + seed)) * (1.0 - 0.22 * fine * smoothstep(0.55, 1.0, abs(fract(q.x / 0.3) - 0.5) * 2.0)); float rough = 0.62; vec3 glow = vec3(0.0);
  col = mix(col, vec3(0.33, 0.32, 0.30), 1.0 - smoothstep(1.0 - py, 1.0 + py, q.y)); col = mix(col, h2 < 0.5 ? vec3(0.16, 0.20, 0.25) : vec3(0.24, 0.25, 0.26), smoothstep(top - 0.6 - py, top - 0.6 + py, q.y));
  float high = min(top - 1.4, 9.0), wide = clamp(len * 0.62, 5.0, 46.0), a = q.x - 0.5 * (len - wide), door = step(18.0, len) * step(2.5, high) * box1(0.0, wide, a, px) * box1(-1.0, high, q.y, py), leaf = wide / max(1.0, floor(wide / 6.0 + 0.5)), b = fract(a / leaf) * leaf;
  float pane = door * box1(0.5, leaf - 0.5, b, px) * box1(high * 0.56, high * 0.74, q.y, py); vec3 panel = sheet * vec3(0.80, 0.84, 0.88) * (1.0 - 0.5 * (1.0 - box1(0.07, leaf - 0.07, b, px)));
  col = mix(col, panel, door); col = mix(col, mix(vec3(0.13, 0.17, 0.20), vec3(0.04, 0.05, 0.06), uNight), pane); rough = mix(rough, 0.2, pane); glow = pane * uNight * step(0.35, h2) * vec3(1.0, 0.86, 0.62) * 0.5; return Skin(col, rough, glow);
}
Skin decks(vec2 q, float len, float top, float seed) {
  float px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, levels = max(1.0, floor(top / 3.1 + 0.4)), tall = top / levels, level = floor(q.y / tall), b = q.y - level * tall, bay = len / max(1.0, floor(len / 8.0 + 0.5)), a = fract(q.x / bay) * bay;
  vec3 slab = vec3(0.47, 0.455, 0.425) * (0.88 + 0.18 * noise2(vec2(q.x * 1.6, q.y * 0.25) + seed)); float open = box1(1.15, tall - 0.42, b, py) * step(level, levels - 1.5) * box1(0.28, bay - 0.28, a, px), deep = clamp((tall - 0.42 - b) / (tall - 1.57), 0.0, 1.0);
  vec3 inner = mix(vec3(0.055, 0.056, 0.058), vec3(0.17, 0.165, 0.155), deep * deep) * (0.8 + 0.4 * noise2(vec2(q.x * 0.35, level * 7.0) + seed)); return Skin(mix(slab, inner, open), 0.92, open * uNight * vec3(1.0, 0.93, 0.78) * 0.16 * (0.5 + 0.5 * (1.0 - deep)));
}
Skin glazed(vec2 q, float len, float top, float seed) {
  float px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, head = top - min(1.9, top * 0.2), floors = max(1.0, floor((head - 0.5) / 4.4 + 0.3)), tall = (head - 0.5) / floors, b = mod(q.y - 0.5, tall), bay = len / max(1.0, floor(len / 9.0 + 0.5)), a = fract(q.x / bay) * bay, leaf = bay / 6.0, c = fract(a / leaf) * leaf, far = smoothstep(0.03, 0.16, px);
  vec3 metal = vec3(0.60, 0.62, 0.63) * (0.95 + 0.08 * noise2(vec2(q.x * 0.5, q.y * 0.2) + seed)) * (1.0 - 0.18 * smoothstep(head - py, head + py, q.y) * (1.0 - far) * step(0.5, fract(q.y / 0.32)));
  float inside = box1(0.5, head, q.y, py) * box1(0.24, bay - 0.24, a, px), bars = mix(box1(0.05, leaf - 0.05, c, px), 0.92, far) * box1(0.0, tall - 0.34, b, py), pane = inside * bars, up = clamp((q.y - 0.5) / (head - 0.5), 0.0, 1.0);
  vec3 sky = mix(vec3(0.12, 0.17, 0.19), vec3(0.34, 0.45, 0.52), up * 0.75 + 0.25 * noise2(vec2(q.x * 0.045, q.y * 0.12) + seed)) * (0.92 + 0.14 * hash1(floor(q.x / leaf) + seed + 17.0 * floor((q.y - 0.5) / tall)));
  float hall1 = 0.55 + 0.45 * noise2(vec2(q.x * 0.11, floor((q.y - 0.5) / tall) * 5.0) + seed), lamp = smoothstep(tall * 0.25, tall * 0.9, b);
  return Skin(mix(metal, mix(sky, vec3(0.05, 0.06, 0.07), uNight), pane), mix(0.5, 0.16, pane), pane * uNight * vec3(1.0, 0.88, 0.68) * hall1 * (0.28 + 0.3 * lamp));
}
${BRICK} ${PALE}
vec3 toneOf(float seed, bool pale) { float at = hash1(seed + 31.0), light = 0.92 + 0.16 * hash1(seed + 11.0), warm = 0.08 * (hash1(seed + 12.0) - 0.5); vec3 tone = pale ? PALE[int(at * float(PALE.length()))] : BRICK[int(at * float(BRICK.length()))]; return mix(tone, vec3(dot(tone, vec3(0.3, 0.6, 0.1))), 0.42) * (pale ? 0.86 : 1.0) * light * vec3(1.0 + warm, 1.0, 1.0 - warm); }
/** A low building without a shop on this side: brick with single windows, a rendered office with long ones, or a workshop with high small ones and a gate. Flats have lower storeys, and a balcony in every third bay. */
Skin plain(vec2 q, float len, float top, float seed, bool flats, vec3 ray) {
  float sort = hash1(seed + 21.0), h2 = hash1(seed + 5.0), h3 = hash1(seed + 8.0), px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, fine = 1.0 - smoothstep(0.012, 0.05, max(px, py)), near2 = 1.0 - smoothstep(0.10, 0.45, py); bool brick = sort < (flats ? 0.62 : 0.42), shed = !flats && sort > 0.74;
  float floors = max(1.0, floor((top - 0.6) / (flats ? 2.9 : 3.5) + 0.35)), tall = (top - 0.6) / floors, level = min(floor(q.y / tall), floors - 1.0), b = q.y - level * tall, bays = max(1.0, floor(len / (shed ? 5.2 : flats ? 3.1 + 0.9 * h2 : brick ? 3.0 + 1.2 * h2 : 4.4 + 1.6 * h2) + 0.5)), bay = len / bays, k = min(floor(q.x / bay), bays - 1.0), a = q.x - k * bay, one = hash2(vec2(k, level) + seed);
  vec3 wall = toneOf(seed, !brick) * (0.90 + 0.18 * noise2(q * 0.45 + seed)); if (brick) { vec2 br = q / vec2(0.215, 0.075); br.x += 0.5 * mod(floor(br.y), 2.0); vec2 bf = fract(br); wall = mix(wall * (0.86 + 0.28 * mix(0.5, hash2(floor(br)), fine)), vec3(0.42, 0.39, 0.35), 0.45 * fine * (1.0 - box1(0.05, 0.95, bf.x, px / 0.215) * box1(0.13, 0.87, bf.y, py / 0.075))); } else wall *= 1.0 - 0.10 * fine * (1.0 - smoothstep(0.0, 0.18, fract(q.y / (shed ? 0.20 : 1.2))));
  vec3 band = h3 < 0.4 ? vec3(0.10, 0.11, 0.12) : h3 < 0.7 ? vec3(0.34, 0.32, 0.28) : wall * 0.55; wall = mix(wall, band, smoothstep(top - 0.45 - py, top - 0.45 + py, q.y)); wall *= 1.0 - 0.28 * smoothstep(0.7, 0.0, q.y) * (0.6 + 0.4 * noise2(vec2(q.x * 1.7, 2.0)));
  bool gate = shed && level < 0.5 && tall > 3.2 && bay > 4.2 && hash1(k + seed * 3.0) < 0.34, entry = !gate && level < 0.5 && k == floor(h3 * bays), deck = flats && !entry && bays > 3.5 && mod(k + floor(h2 * 3.0), 3.0) < 0.5;
  float half1 = gate ? 1.75 : entry ? 0.55 : deck ? 0.5 * bay - 0.25 : flats ? 0.62 + 0.3 * h3 : brick ? 0.72 : shed ? 0.8 : 0.5 * bay - 0.35, low1 = gate || entry ? 0.04 : deck ? 0.12 : shed ? min(tall - 1.5, 2.3) : 0.95, high1 = gate ? min(tall - 0.5, 3.1) : entry ? 2.2 : shed ? tall - 0.7 : min(tall - (flats ? 0.45 : 0.75), 2.45), mid = 0.5 * bay;
  float hole = box1(mid - half1, mid + half1, a, px) * box1(low1, high1, b, py) * step(1.7, len) * step(half1, mid) * (gate || entry || !shed || one > 0.35 ? 1.0 : 0.0), leaf = gate ? 0.0 : entry ? step(h2, 0.5) : 1.0, part = brick || flats ? 0.72 : 1.3, bars = box1(0.05, 1.0, fract((a - mid + half1) / part) * part + 0.001, px);
  vec3 panel = (h3 < 0.5 ? vec3(0.48, 0.48, 0.46) : vec3(0.16, 0.19, 0.22)) * (gate ? 1.0 - 0.3 * near2 * (1.0 - smoothstep(0.0, 0.12, fract(b / 0.55))) : 0.8), glass = mix(vec3(0.075, 0.095, 0.11), vec3(0.20, 0.235, 0.25), 0.35 + 0.65 * one * smoothstep(low1, high1, b)); if (flats && one > 0.45) glass = mix(glass, vec3(0.36, 0.34, 0.30), 0.7 * smoothstep(high1 - 1.4 * fract(one * 7.0) - 0.02, high1 - 1.4 * fract(one * 7.0) + 0.02, b));
  float pane = hole * leaf * mix(1.0, bars, near2), lit = step(1.0 - 0.62 * (flats ? uLit[1] : uLit[0]), one), rim = deck ? 1.0 - smoothstep(1.05 - py, 1.05 + py, b) : 0.0; vec3 front = mix(wall * 1.25, h3 < 0.5 ? vec3(0.30, 0.19, 0.11) : vec3(0.36, 0.35, 0.33), 0.75) * (1.0 - 0.25 * fine * (1.0 - smoothstep(0.0, 0.2, fract(a / 0.14))));
  vec3 col = mix(wall, mix(panel, mix(glass, vec3(0.035, 0.04, 0.05), uNight), leaf), hole) * (1.0 - 0.35 * hole * leaf * (1.0 - bars) * near2); if (deck) col *= 1.0 - 0.45 * hole * smoothstep(high1 - 0.9, high1, b);
  pane *= 1.0 - rim; vec3 mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); mirror.xy += (one - 0.5) * 0.04; float fres = 0.14 + 0.6 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0);
  return Skin(mix(col, front, rim * hole), mix(0.92, 0.18, pane), pane * (uNight * lit * vec3(1.0, 0.82, 0.56) * 0.32 + skyIn(normalize(mirror), seed) * fres * 0.85));
}`;
/** The edge of the water at the nearest beach: metres to the water and to the sand in a square window (src/beach). */
export const uBeach = { value: new THREE.Vector4(0, 0, 512, 0) },
  uEdges = { value: new THREE.DataTexture(new Uint8Array(8), 2, 2, THREE.RGFormat) };
uEdges.value.needsUpdate = true;
/** Where the ice has a sheet of its own (src/water): what this ground still shows of the water there lies under snow. */
export const uSheet = { value: new THREE.Vector4(1, 1, 0, 0) };
const strand = `
uniform vec4 uBeach; uniform vec4 uSheet; uniform sampler2D uEdges;
vec4 strand(vec2 p, float pix) {
  vec2 at = (p - uBeach.xy) / uBeach.z; if (uBeach.w < 0.5 || at.x <= 0.0 || at.y <= 0.0 || at.x >= 1.0 || at.y >= 1.0) return vec4(0.0);
  vec2 e = (texture(uEdges, at).rg - 0.5) * 32.0; float ice = smoothstep(0.35, 0.75, uSeason.x), here = smoothstep(-14.0, -5.0, e.y) * (1.0 - smoothstep(13.0, 15.0, abs(e.x)));
  float sea = e.x + (noise2(p * 0.23) - 0.5) * 1.5 + (0.40 * sin(uT * 0.8 + noise2(p * 0.06) * 11.0) + 0.16 * sin(uT * 1.7 + noise2(p * 0.17 + 5.0) * 9.0)) * (1.0 - ice);
  float sand = max(smoothstep(-0.9, 0.9, e.y + (noise2(p * 0.4) - 0.5) * 3.4), smoothstep(-6.5, -4.5, e.x) * smoothstep(-9.0, -6.0, e.y));
  return vec4(sea, here, sand, max(here, step(-1.0, e.y)));
}`;
/** Kinds of walls from 10 on are these; a building of kind 13 has a model of its own, so its walls only stop him. */
const WALKUP = 14,
  LOW = 4,
  HALL = 10,
  DECKS = 11,
  GLAZED = 12,
  MODEL = 13;
export const looks = (
  { heights, photos, canopy }: Files,
  drawn: ReturnType<typeof plan>["uniforms"] & { homes: THREE.IUniform },
) => {
  const uniforms = {
    uBeach,
    uEdges,
    uSheet,
    uThin,
    uSprout,
    cells: uCells,
    canopy: { value: canopy.map },
    ...drawn,
    wide: { value: heights[0].map },
    ...Object.fromEntries(photos.map((c, k) => [`photo${k}`, { value: c.map }])),
  };
  const ground = finish(
    patch(
      new THREE.MeshStandardMaterial({ roughness: 0.95 }),
      "farGround",
      `${maps}${owned}
attribute vec3 node; flat varying float vShare; varying vec2 vAt; varying vec2 vNear; float vHold;`,
      `
${here} vec2 rel1 = node.xy + position.xy * node.z, at1 = home1 + rel1; vec4 owner = node.z < 129.0 ? ownerAt(home1 + node.xy + 64.0) : vec4(0.0);
vShare = owner.r; vHold = owner.g; vAt = at1; vNear = rel1 + mod(home1, 2048.0); transformed = vec3(rel1.x, highAt(at1) - position.z * (node.z * 0.05 + 3.0), -rel1.y);`,
      `${maps}${photo}${planned}${strand}${EARTH}${TOWN}${FIELDS}${TINT}
flat varying float vShare; varying vec2 vAt; varying vec2 vNear; float wet1 = 0.0;
vec4 edges1(int k, float s) { s = min(s, uWin[k].z / 260.0); return smoothstep(vec4(-s), vec4(s), (texture(plans, onWin(vAt, k)) - 0.5) * uWin[k].z / 128.0); }`,
      {
        color_fragment: `${yields("vShare * nearBy(vAt)")}
float dr = dreamAt(vAt), off1 = distance(vAt, uMe.xy), fine1 = 1.0 - smoothstep(18.0, 70.0, off1), pix1 = max(length(dFdx(vNear)), length(dFdy(vNear))), s1 = 0.06 + pix1 * 0.6, grit = 0.5, tuft = 0.5; vec2 near2 = mod(vNear, 2048.0);
if (fine1 > 0.0) { grit = mix(0.5, noise2(near2 * 34.0) * 0.5 + noise2(near2 * 90.0) * 0.5, fine1); tuft = mix(0.5, noise2(near2 * 9.0) * 0.5 + noise2(near2 * 28.0) * 0.5, fine1); }
float sway = fbm(near2 * 0.12), slow1 = fbm(vAt * 0.011), m0 = inWin(vAt, 0), m1 = inWin(vAt, 1), m2 = inWin(vAt, 2);
vec4 e2 = edges1(2, s1), e1b = edges1(1, s1), e0 = edges1(0, s1), hard1 = mix(mix(e2, e1b, m1), e0, m0); vec2 bent = vAt + (vec2(noise2(near2 * 0.21), noise2(near2.yx * 0.21 + 9.0)) - 0.5) * 7.0;
vec4 soil1 = mix(mix(texture(lands, onWin(bent, 2)), texture(lands, onWin(bent, 1)), m1), texture(lands, onWin(bent, 0)), m0); float lane = (mix(mix(texture(plans, onWin(vAt, 2)).r - 0.5, (texture(plans, onWin(vAt, 1)).r - 0.5) * 0.25, m1), (texture(plans, onWin(vAt, 0)).r - 0.5) * 0.0625, m0)) * uWin[2].z / 128.0;
float road = hard1.r, walk = hard1.g * (1.0 - road), loose = hard1.b * (1.0 - road) * (1.0 - walk), wood = smoothstep(0.80, 0.97, soil1.r), shade1 = smoothstep(0.30, 0.50, soil1.r) * (1.0 - wood), mown = smoothstep(0.06, 0.15, soil1.r) * (1.0 - wood), open1 = 1.0 - wood;
wet1 = hard1.a * (1.0 - road) * (1.0 - walk) * (1.0 - loose);
float yard1 = noise2(vAt * 0.045), patch1 = fbm(vAt * 0.0045); vec3 lawn = mix(mix(vec3(0.118, 0.122, 0.052), vec3(0.232, 0.202, 0.104), patch1 * 0.55 + sway * 0.45), mix(vec3(0.088, 0.124, 0.042), vec3(0.150, 0.172, 0.068), sway * 0.5 + yard1 * 0.5), mown) * (0.74 + 0.52 * tuft) * (1.0 - 0.35 * shade1);
vec2 far2 = mat2(0.84, 0.54, -0.54, 0.84) * vAt, cut2 = far2 / vec2(330.0, 210.0); cut2.x += 0.61 * hash1(floor(cut2.y)) + 0.05 * sin(far2.y * 0.006); vec2 plot1 = floor(cut2), rim1 = min(fract(cut2), 1.0 - fract(cut2)) * vec2(330.0, 210.0); float crop1 = hash2(plot1), rows1 = 0.5 + 0.5 * sin(far2.y * 4.2), seen1 = 1.0 - smoothstep(0.15, 0.6, pix1);
vec3 field = crop1 < 0.34 ? vec3(0.082, 0.128, 0.040) : crop1 < 0.60 ? vec3(0.172, 0.192, 0.074) : crop1 < 0.82 ? vec3(0.315, 0.252, 0.118) : vec3(0.188, 0.143, 0.098); field = mix(field, vec3(0.074, 0.092, 0.038), (1.0 - smoothstep(1.0, 2.5 + pix1 * 0.7, min(rim1.x, rim1.y))) * 0.75 / (1.0 + pix1 * 0.5)); field *= (0.86 + 0.28 * slow1) * mix(1.0, 0.72 + 0.5 * rows1, seen1) * (0.8 + 0.4 * tuft); field = mix(field, mix(vec3(0.098, 0.158, 0.045), vec3(0.168, 0.205, 0.068), smoothstep(0.42, 0.58, abs(fract(far2.y / 24.0) - 0.5) * 2.0)) * (0.8 + 0.4 * tuft), dr);
vec3 rough1 = mix(vec3(0.115, 0.140, 0.048), vec3(0.235, 0.205, 0.092), fbm(near2 * 0.05) * 0.7 + sway * 0.3) * (0.7 + 0.6 * tuft), bare = mix(vec3(0.255, 0.235, 0.200), vec3(0.345, 0.310, 0.250), sway) * (0.86 + 0.28 * grit), floor1 = mix(vec3(0.026, 0.042, 0.014), vec3(0.052, 0.068, 0.024), sway) * (0.7 + 0.6 * tuft);
bare = mix(bare, lawn, dr * 0.85); vec3 others = soil1.g * field + soil1.b * rough1 + soil1.a * bare; float much1 = clamp(soil1.g + soil1.b + soil1.a, 0.0, 1.0); vec3 real = mix(lawn * (1.0 - much1) + others * (much1 / max(soil1.g + soil1.b + soil1.a, 0.001)), floor1, wood); float green = 1.0 - soil1.a * (1.0 - wood) * (1.0 - dr);
real = mix(real, mix(vec3(0.078, 0.135, 0.030), vec3(0.235, 0.300, 0.082), sway * 0.5 + tuft * 0.5) * (0.8 + 0.4 * slow1), dr * open1 * (1.0 - soil1.g) * 0.85);
float known = m2 * (1.0 - smoothstep(24300.0, 25300.0, abs(vAt.x + 650.0))) * (1.0 - smoothstep(19300.0, 20000.0, abs(vAt.y + 2450.0)));
if (known < 1.0) { vec4 shot = photoAt(vAt); vec3 far3 = shot.rgb; float leaf3 = smoothstep(0.10, 0.40, (far3.g - max(far3.r, far3.b)) / (far3.g + 0.004)), wood3 = leaf3 * (1.0 - smoothstep(0.10, 0.19, dot(far3, vec3(0.3, 0.6, 0.1)))); real = mix(mix(pow(far3, vec3(0.86)) * 0.84 * vec3(1.07, 1.0, 0.87), far3, leaf3), real, known); green = mix(leaf3, green, known); wood = mix(wood3, wood, known); wet1 = mix(smoothstep(0.35, 0.65, 1.0 - shot.a), wet1, known); road *= known; walk *= known; loose *= known; }
${FARLAND}
float grey = dot(real, vec3(0.3, 0.6, 0.1)); real = mix(real, vec3(grey) * vec3(0.98, 1.0, 1.02), 0.34 * smoothstep(400.0, 6000.0, off1)); vec3 land = mix(real, grey * mix(vec3(2.2, 1.15, 0.32), vec3(1.7, 0.75, 0.28), noise2(vAt * 0.013)), wood * uSeason.y * 0.8); land = mix(land, grey * vec3(1.35, 1.65, 0.5), green * uSeason.z * 0.5); land = mix(land, vec3(0.105, 0.086, 0.072) * (0.6 + 5.0 * grey), wood * uSeason.w * 0.85); land = mix(land, grey * vec3(1.15, 1.0, 0.62), green * (1.0 - wood) * max(uSeason.w, uSeason.y * 0.5) * 0.55);
vec2 pav = fract(near2 / 1.5); float ps = pix1 / 1.5 + 0.006, joint = (1.0 - box1(0.012, 0.988, pav.x, ps) * box1(0.012, 0.988, pav.y, ps)) * fine1; vec3 tarmac = mix(vec3(0.118, 0.117, 0.116), vec3(0.178, 0.174, 0.168), slow1 * 0.6 + sway * 0.4) * (0.80 + 0.40 * grit), slab1 = vec3(0.36, 0.345, 0.32) * (0.86 + 0.2 * sway) * (0.9 + 0.2 * grit) * (1.0 - 0.45 * joint), dust = vec3(0.30, 0.262, 0.205) * (0.82 + 0.36 * grit) * (0.9 + 0.2 * sway), clay = vec3(0.43, 0.355, 0.285) * (0.80 + 0.25 * sway + 0.2 * (grit - 0.5)); tarmac = mix(tarmac, dust * 0.86, oldAt(vAt)); slab1 = mix(slab1, vec3(0.128, 0.112, 0.094) * (0.76 + 0.5 * grit), oldAt(vAt));
float path1 = smoothstep(-s1, s1, lane - 2.0); land = mix(land, dust, loose); land = mix(land, mix(slab1, clay, dr), walk); land = mix(land, mix(tarmac, mix(land, clay, path1), smoothstep(0.1, 0.8, dr)), road);
float ice = smoothstep(0.35, 0.75, uSeason.x), broad1 = 1.0 - smoothstep(3.0, 10.0, pix1); vec3 deep = mix(murky(dr) * ruffled(vAt, broad1), iced(vAt, 1.0 - smoothstep(1.0, 3.5, pix1)), ice);
float damp1 = 0.0; vec4 sea1 = strand(vAt, pix1);
if (sea1.w > 0.0) {
  float s2 = 0.10 + pix1 * 0.5, in1 = smoothstep(-s2, s2, sea1.x), out1 = max(sea1.x, 0.0), print1 = mix(0.5, noise2(near2 * 2.3) * 0.6 + noise2(near2 * 5.1) * 0.4, 1.0 - smoothstep(0.05, 0.4, pix1)); damp1 = smoothstep(-3.4, -0.5, sea1.x) * sea1.y * (1.0 - ice);
  vec3 sand1 = mix(vec3(0.43, 0.372, 0.278), vec3(0.52, 0.455, 0.345), fbm(vAt * 0.09)) * (0.84 + 0.18 * grit + 0.16 * print1); sand1 = mix(sand1, sand1 * vec3(0.52, 0.50, 0.50), damp1);
  land = mix(land, sand1, sea1.z * (1.0 - road) * (1.0 - walk) * mix(1.0, 1.0 - in1, step(0.5, sea1.y))); wet1 = mix(wet1, in1, sea1.y);
  float web1 = abs(noise2(vAt * 1.9 + uT * 0.21) - noise2(vAt * 2.1 - uT * 0.17 + 7.0)), light1 = (1.0 - smoothstep(0.0, 0.22, web1)) * (1.0 - smoothstep(0.1, 0.6, pix1)) * (1.0 - uNight); vec3 floor2 = vec3(0.36, 0.33, 0.225) * (0.80 + 0.32 * fbm(vAt * vec2(0.5, 0.9)) + 0.22 * light1);
  deep = mix(deep, floor2 * mix(vec3(1.0), vec3(0.55, 0.92, 0.85), min(out1 * 0.12, 1.0)), exp(-out1 * 0.15) * sea1.y * (1.0 - ice));
  float foam1 = (1.0 - smoothstep(0.0, 0.16 + pix1, abs(sea1.x - 0.10))) * smoothstep(0.35, 0.65, noise2(vAt * 1.3 + uT * 0.3)) * sea1.y * (1.0 - ice); deep = mix(deep, vec3(0.62, 0.66, 0.64), foam1 * 0.55);
}
float laid1 = step(uSheet.x, vAt.x) * step(uSheet.y, vAt.y) * step(vAt.x, uSheet.z) * step(vAt.y, uSheet.w); ploughed = wet1 * (1.0 - ice * max(laid1, snowed(drifted(vAt, broad1)))); ploughed = max(ploughed, max(wood * 0.62, max(road * 0.85, walk * 0.5) * (1.0 - dr)) * (1.0 - wet1)); diffuseColor.rgb = mix(land, deep, wet1);`,
        emissivemap_fragment: "totalEmissiveRadiance += frontLight(vAt) * (1.0 - wet1);",
        roughnessmap_fragment: "roughnessFactor = mix(mix(0.95, 0.42, damp1), mix(0.12, 0.30, ice), wet1);",
        lights_fragment_end:
          "if (uSeason.x >= 0.75) reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, min(reflectedLight.indirectSpecular, hemisphereLights[0].skyColor * 0.3), wet1);",
        normal_fragment_begin: `float e1 = clamp(off1 * 0.02, 16.0, 128.0); vec3 slope = vec3(highAt(vAt - vec2(e1, 0.0)) - highAt(vAt + vec2(e1, 0.0)), 2.0 * e1, highAt(vAt + vec2(0.0, e1)) - highAt(vAt - vec2(0.0, e1))); normal = normalize((viewMatrix * vec4(normalize(mix(slope, vec3(0.0, 1.0, 0.0), wet1)), 0.0)).xyz);`,
      },
      uniforms,
    ) as THREE.MeshStandardMaterial,
  );
  const house = finish(
    patch(
      new THREE.MeshStandardMaterial({ roughness: 0.9 }),
      "farHouse",
      `${maps}${owned}
uniform float uThin; uniform highp usampler2D homes; attribute uint id; flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; flat varying vec4 vFace; flat varying float vShop; varying vec2 vWall; varying vec2 vAt; float vHold; ${rise}`,
      `
${here} ivec2 cell1 = ivec2(int(id % ${TABLE}u) * 3, int(id / ${TABLE}u)); vec4 body = vec4(texelFetch(homes, cell1, 0)), flight = vec4(texelFetch(homes, cell1 + ivec2(1, 0), 0)); uvec4 rest1 = texelFetch(homes, cell1 + ivec2(2, 0), 0); uint told1 = rest1.x >> 8u; vec2 skin = vec2(rest1.x & 255u, told1 & 15u), corner1 = (vec2(rest1.y & 255u, rest1.y >> 8u) - 64.0) * ${MARGIN.toFixed(1)} - home1; float seed = uintBitsToFloat(rest1.z | (rest1.w << 16u));
vec4 spot = vec4(body.xy * 0.125 + corner1, body.zw * 0.01); vec2 world1 = home1 + spot.xy; if (oldAt(world1) > 0.5) spot.zw = min(spot.zw, vec2(10.5, 8.0)); vec4 owner = ownerAt(world1); float near1 = nearBy(world1); vShare = near1 < 0.999 ? 0.0 : owner.r; vHold = owner.g;
float turn1 = skin.x * ${Math.PI / 256}, c1 = cos(turn1), t1 = sin(turn1), side1 = abs(normal.x), roof1 = step(1.5, position.y), hip1 = step(32767.5, flight.w), pitch1 = max((flight.w - 32768.0 * hip1) * 0.02, step(0.5, oldAt(world1)) * 0.38 * min(spot.w, 8.0)), over1 = pitch1 > 0.05 ? 0.35 : 0.0; vec2 eye1 = uMe.xy - world1;
float facing = roof1 > 0.5 ? 1.0 : side1 > 0.5 ? (c1 * eye1.x + t1 * eye1.y < 0.0 ? -1.0 : 1.0) : (t1 * eye1.x - c1 * eye1.y < 0.0 ? -1.0 : 1.0); vec2 half1 = spot.zw * 0.5 + over1 * roof1 * vec2(hip1, 1.0), local = position.xz * facing * vec2(2.0, -2.0) * half1; float inset1 = hip1 * min(half1.y, half1.x); local.x -= position.y > 2.5 ? sign(local.x) * inset1 : 0.0;
vec2 at1 = spot.xy + vec2(c1 * local.x - t1 * local.y, t1 * local.x + c1 * local.y); vDream = dreamAt(world1); vec3 flats = flight.xyz * 0.02; flats = mix(flats, vec3(low(flats.x), low(flats.y), low(flats.z)), vDream); if (oldAt(world1) > 0.5) { flats = min(flats, vec3(3.0 + 2.7 * step(0.45, fract(seed * 7.31)))); skin.y = 0.0; }
float shown1 = clamp((max(max(spot.z, spot.w) * 0.35, flats.y - flats.x) / (length(eye1) * uThin + 0.01) - 1.0) * 5.0, 0.0, 1.0), rise1 = sprout(world1), cut1 = owner.r > 0.5 && near1 < 0.999 ? flats.z * near1 : 0.0, foot1 = max(flats.x, cut1), up1 = (position.y > 0.5 ? max(foot1, mix(flats.x, flats.y, shown1)) + (position.y > 2.5 ? pitch1 * shown1 * step(cut1, flats.y) : -roof1 * over1 * pitch1 / max(spot.w * 0.5, 0.5)) : foot1 < 0.1 ? -4.0 : foot1) * rise1, long1 = roof1 > 0.5 ? spot.w : mix(spot.z, spot.w, side1), part1 = roof1 < 0.5 || (side1 > 0.5 && hip1 < 0.5) ? 0.0 : pitch1 > 0.05 ? 2.0 : 1.0;
vWho = vec4(long1, pitch1 > 0.05 ? flats.y + 0.35 : flats.z, seed, skin.y); vWall = vec2((roof1 > 0.5 ? 0.5 - position.z : mix(position.x * normal.z, -position.z * normal.x, side1) + 0.5) * long1, up1); vAt = home1 + at1;
transformed = skin.y > ${MODEL - 0.5} || vShare > 0.995 || shown1 <= 0.0 || rise1 <= 0.0 || cut1 >= flats.y ? vec3(0.0, -900.0, 0.0) : vec3(at1.x, highAt(world1) + up1, -at1.y); vec3 out1 = vec3(facing * (c1 * normal.x + t1 * normal.z), normal.y, facing * (c1 * normal.z - t1 * normal.x)); if (roof1 > 0.5) out1 = normalize(out1 * pitch1 + vec3(0.0, side1 > 0.5 ? inset1 : half1.y, 0.0)); vNormal = normalize(normalMatrix * out1); vFace = vec4(vNormal, part1);
uint front1 = (told1 >> 5u) & 3u, side2 = side1 > 0.5 ? (facing * normal.x > 0.0 ? 0u : 2u) : (facing * normal.z < 0.0 ? 1u : 3u); vShop = (told1 & 16u) != 0u && (side2 == front1 || (told1 & 128u) != 0u && side2 == ((front1 + 1u) & 3u)) ? 1.0 : 0.0;`,
      `${maps}${photo}
flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; flat varying vec4 vFace; flat varying float vShop; varying vec2 vWall; varying vec2 vAt; const vec2 vFoot = vec2(0.0); vec4 vPaint = vec4(0.0); ${facade}${works}${FARWALL}`,
      {
        color_fragment: `${yields("vShare")}
Skin skin;
if (vFace.w > 0.5) {
  float pick1 = hash1(vWho.z + 4.0), age1 = hash1(vWho.z + 11.0); vec2 near2 = mod(vAt, 512.0); vec3 meadow = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), fbm(near2 * 0.7 + vWho.z) * 0.7 + noise2(near2 * 6.0) * 0.4), top1;
  if (vFace.w > 1.5) {
    top1 = pick1 < 0.34 ? vec3(0.088, 0.086, 0.088) : pick1 < 0.60 ? vec3(0.150, 0.118, 0.094) : pick1 < 0.84 ? vec3(0.190, 0.182, 0.172) : pick1 < 0.94 ? vec3(0.215, 0.165, 0.120) : vec3(0.150, 0.070, 0.055); float row1 = vWall.y / 0.085, thin1 = 1.0 - smoothstep(0.25, 0.9, fwidth(row1)); top1 *= (0.82 + 0.36 * age1) * (0.90 + 0.2 * noise2(near2 * 0.9)) * (1.0 - 0.28 * thin1 * (1.0 - smoothstep(0.0, 0.3, fract(row1))));
    vec3 cedar = vec3(0.26, 0.155, 0.085) * (0.75 + 0.5 * age1) * (1.0 - 0.3 * thin1 * (1.0 - smoothstep(0.0, 0.3, fract(row1)))); top1 = mix(top1, pick1 < 0.55 ? meadow : cedar, smoothstep(0.2, 0.7, vDream));
  } else { vec3 shot1 = pow(photoAt(vAt).rgb, vec3(0.85)) * 0.72; top1 = mix((pick1 < 0.45 ? vec3(0.300, 0.292, 0.280) : pick1 < 0.75 ? vec3(0.205, 0.200, 0.196) : pick1 < 0.90 ? vec3(0.400, 0.396, 0.385) : vec3(0.235, 0.205, 0.175)) * (0.86 + 0.2 * noise2(near2 * 0.5)) * (0.92 + 0.16 * noise2(near2 * 0.06)), mix(vec3(dot(shot1, vec3(0.3, 0.6, 0.1))) * vec3(1.0, 0.98, 1.0), shot1, clamp((shot1.r - shot1.g) * 25.0, 0.0, 1.0)), (1.0 - smoothstep(22.0, 40.0, vWall.y)) * (1.0 - smoothstep(2500.0, 2900.0, reachOf(vAt)))); top1 = mix(top1, meadow, smoothstep(0.2, 0.7, vDream)); }
  skin = Skin(top1, 0.95, vec3(0.0));
} else {
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outV = normalize(vFace.xyz), alongV = cross(upV, outV), eyeV = -normalize(vViewPosition), ray1 = vec3(dot(eyeV, alongV), dot(eyeV, upV), dot(eyeV, outV));
  if (vDream < 0.5 && vWho.w > ${GLAZED - 0.5}) skin = glazed(vWall, vWho.x, vWho.y, vWho.z); else if (vDream < 0.5 && vWho.w > ${DECKS - 0.5}) skin = decks(vWall, vWho.x, vWho.y, vWho.z); else if (vDream < 0.5 && vShop < 0.5 && vWho.w > ${HALL - 0.5}) skin = hall(vWall, vWho.x, vWho.y, vWho.z); else if (vDream < 0.5 && vShop < 0.5 && (abs(vWho.w - ${LOW}.0) < 0.5 || vWho.w < 0.5 && vWho.y < ${WALKUP}.0)) skin = plain(vWall, vWho.x, vWho.y, vWho.z, vWho.w < 0.5, ray1); else if (vDream < 0.5) { bool big1 = vWho.w > ${HALL - 0.5}; shut1 = vShop < 0.5; if (big1 || vWho.w < 0.5 || abs(vWho.w - ${LOW}.0) < 0.5 && hash1(vWho.z + 5.0) >= 0.3) vPaint = vec4(toneOf(vWho.z, big1), big1 ? 0.85 : 0.5); skin = today(vWall, vWho.x, vWho.y, vWho.z, big1 ? ${LOW}.0 : vWho.w, ray1, oldAt(vAt), vAt); } else skin = timber(vWall, vWho.x, vWho.y, vWho.z, vec3(0.0, 0.0, 1.0), oldAt(vAt));
}
if (oldAt(vAt) > 0.5) skin = farOld(vWall, vWho.x, vWho.y, vWho.z, vFace.w > 0.5);
diffuseColor.rgb = skin.col;`,
        roughnessmap_fragment: "roughnessFactor = skin.rough;",
        normal_fragment_begin: "normal = normalize(vFace.xyz);",
        emissivemap_fragment: "totalEmissiveRadiance = skin.glow + frontLight(vAt);",
      },
      uniforms,
    ) as THREE.MeshStandardMaterial,
  );
  const tree = finish(
    patch(
      new THREE.MeshLambertMaterial(),
      "farTree",
      `${maps}${rise}${TOWN}${PLOTS}
${owned}${planned} uniform sampler2D canopy; attribute vec3 node; attribute vec2 spot; varying vec3 vLeaf; flat varying vec3 vTone; flat varying float vShare; flat varying float vDeep; float vHold;
bool wetAt(vec2 p) { int k = inWin(p, 1) > 0.5 ? 1 : 2; return inWin(p, k) > 0.0 && textureLod(plans, onWin(p, k), 0.0).a > 0.47; }
float growing(vec2 p) { float r = inWin(p, 1) > 0.5 ? textureLod(lands, onWin(p, 1), 0.0).r : inWin(p, 2) > 0.0 ? textureLod(lands, onWin(p, 2), 0.0).r : 0.0; return r > 0.86 ? 215.0 : r > 0.5 ? 110.0 + (clamp((r - 0.5) / 0.012, 4.5, 25.0) - 4.5) / 14.0 * 135.0 : 0.0; }`,
      `
${here} float unit1 = node.z / ${(ROW * BASE).toFixed(1)}, size1 = unit1; vec2 id1 = floor((home1 + node.xy) / ${BASE.toFixed(1)} + 0.5) + spot * unit1, up1 = floor(id1 / (2.0 * unit1)) * 2.0 * unit1, cell1 = id1; float r1 = hash2(up1 + unit1 * 0.37); bool stays = distance(id1, up1 + unit1 * vec2(step(0.5, fract(r1 * 2.0)), step(0.5, r1))) < 0.5;
for (int k = 0; k < 9; k++) { if (size1 < 1.5) break; size1 *= 0.5; float q = hash2(cell1 + size1 * 0.37); cell1 += size1 * vec2(step(0.5, fract(q * 2.0)), step(0.5, q)); }
vec2 at1 = (cell1 + 0.15 + 0.7 * vec2(hash2(cell1 + 3.1), hash2(cell1.yx + 7.7))) * ${BASE.toFixed(1)}; vTone = vec3(hash2(cell1 + 0.5), hash2(cell1.yx + 17.0), 0.0);
/** Most spots have no tree. They are found out first, by one look at the map: every corner of every spot comes by here. */
vShare = 1.0; vHold = 0.0; vDeep = 1.0; vLeaf = vec3(0.0); transformed = vec3(0.0, -900.0, 0.0);
float code1 = reachOf(at1) < 12280.0 ? textureLod(canopy, uvOf(at1, 12288.0), 0.0).r * 255.0 : growing(at1), dream1 = dreamAt(at1), wide1 = unit1 * ${BASE.toFixed(1)}, thick1 = code1 <= 40.0 && oldAt(at1) < 0.5 ? 0.0 : reachOf(at1) < 12280.0 ? smoothstep(40.0, 150.0, textureLod(canopy, uvOf(at1, 12288.0), clamp(log2(wide1 / 12.0) + 1.0, 0.0, 6.0)).r * 255.0) : step(200.0, code1);
float tall1 = code1 > 85.0 ? 4.5 + (code1 - 110.0) / 135.0 * 14.0 : code1 > 40.0 && vTone.y < 0.45 * dream1 ? 7.0 : 0.0; if (oldAt(at1) > 0.5 && townO(at1) < 0.5) { if (woodF(at1)) { tall1 = wetAt(at1) ? 0.0 : max(tall1, 9.0 + 8.0 * vTone.x); thick1 = 1.0; } else if (thick1 < 0.55 && vTone.y > 0.2) tall1 = 0.0; }
if (tall1 > 0.0) {
vec4 owner = ownerAt(at1); vShare = max(owner.r * nearBy(at1), owner.b); vHold = owner.g;
vec3 foot = vec3(at1.x, highAt(at1), -at1.y), eye1 = cameraPosition - foot; float grow1 = smoothstep(4.4, 6.0, length(eye1) / node.z);
tall1 *= (0.75 + 0.6 * vTone.x) * mix(1.0, 1.3, dream1) * sprout(at1) * spared(at1, length(eye1)); wide1 *= mix(0.75, 1.4, thick1) * (stays ? 1.0 + grow1 : 1.0 - grow1); wide1 = min(max(wide1, step(0.01, wide1) * tall1 * 0.8 * min(1.0, stays ? 1.0 : 2.0 - 2.0 * grow1)), tall1 * 1.3 * unit1);
vec3 back1 = normalize(eye1), side1 = normalize(cross(vec3(0.0, 1.0, 0.0), back1)), over1 = cross(back1, side1); float bump1 = 0.86 + 0.28 * hash2(vTone.xy * 91.0 + position.xy * 7.0); vTone.z = wide1; vDeep = mix(1.0, 0.74, thick1);
vLeaf = vec3(position.xy, tall1); transformed = tall1 < 1.0 || wide1 < 1.0 || vShare > 0.995 ? vec3(0.0, -900.0, 0.0) : foot - vec3(home1.x, 0.0, -home1.y) + side1 * position.x * wide1 * bump1 + over1 * (position.y * tall1 * mix(1.0, bump1, step(0.2, position.y)));
vNormal = normalize(normalMatrix * (side1 * position.x * 1.5 + vec3(0.0, 0.25 + position.y * 0.9, 0.0) + back1 * 0.45));
}`,
      `
flat varying float vShare; flat varying vec3 vTone; flat varying float vDeep; varying vec3 vLeaf;`,
      {
        color_fragment: `${yields("vShare")}
bool ever = vTone.x > 0.86; float top = clamp(vLeaf.y, 0.0, 1.0), crumb = noise2(vLeaf.xy * vec2(5.0, 3.0) + vTone.xy * 50.0), l1 = mix(0.045, 0.185, top) * (0.65 + 0.7 * crumb), bark = 0.0;
vec2 at2 = vec2(vLeaf.x * vTone.z, vLeaf.y * vLeaf.z) + vTone.xy * 97.0; float wide2 = max(fwidth(at2.x), fwidth(at2.y)), close2 = 1.0 - smoothstep(0.05, 0.20, wide2), round2 = 1.0 - smoothstep(0.35, 0.80, wide2);
if (round2 > 0.0) {
  float puff = noise2(at2 * 0.75), twig = mix(0.5, noise2(at2 * 2.9), 1.0 - smoothstep(0.15, 0.40, wide2)), blade = close2 > 0.0 ? mix(0.5, noise2(at2 * 9.0), close2) : 0.5, rim2 = length(vec2(vLeaf.x / 0.47, (vLeaf.y - 0.58) / 0.41)) + (0.75 - puff) * 0.42 + (0.5 - twig) * 0.30 + (0.5 - blade) * 0.22; bark = step(abs(vLeaf.x * vTone.z + (noise2(at2.yy * 0.6) - 0.5) * 0.5), 0.10 + 0.018 * vLeaf.z) * step(vLeaf.y, 0.45) * step(1.0, rim2);
  if (rim2 > 2.0 - round2 && bark < 0.5) discard; l1 = mix(l1, mix(0.035, 0.20, smoothstep(0.25, 0.95, top * 0.45 + puff * 0.45 + twig * 0.25)) * (0.55 + 0.9 * blade), round2);
}
l1 *= vDeep; vec3 leaf = l1 * (ever ? vec3(0.62, 0.95, 0.55) : mix(vec3(0.78, 1.10, 0.33), vec3(0.98, 1.16, 0.37), vTone.y)); if (!ever) {
  leaf = mix(leaf, l1 * vec3(1.5, 1.9, 0.5), uSeason.z * 0.7); leaf = mix(leaf, l1 * (vTone.y < 0.35 ? vec3(2.3, 0.62, 0.22) : vTone.y < 0.7 ? vec3(2.4, 1.15, 0.25) : vec3(2.2, 1.6, 0.35)), clamp(uSeason.y * 1.6 - vTone.x * 0.5, 0.0, 1.0));
  leaf = mix(leaf, vec3(0.125, 0.102, 0.086) * (0.7 + 0.5 * crumb), clamp(uSeason.w * 1.5 - vTone.x * 0.5, 0.0, 1.0)); }
diffuseColor.rgb = mix(leaf, vec3(0.60, 0.65, 0.72), uSeason.x * smoothstep(0.35, 0.9, top * 0.6 + crumb * 0.5) * (ever ? 0.6 : 0.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(0.98, 1.0, 1.02), 0.34 * smoothstep(400.0, 6000.0, vFogDepth)); if (bark > 0.5) diffuseColor.rgb = vec3(0.105, 0.082, 0.062) * (0.7 + 0.6 * crumb);`,
      },
      uniforms,
    ) as unknown as THREE.MeshStandardMaterial,
  );
  return { ground, house, tree };
};
