import * as THREE from "three";
import { patch } from "../core/core";
import { PLOTS } from "../old/fields";
import { TOWN } from "../old/limits";
import type { Files } from "./files";
import { HALVES, LEVEL, type plan, REGION } from "./plan";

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
const owned = `vec4 ownerAt(vec2 p) { vec2 d = abs(p - uMe.xy); return max(d.x, d.y) < 3000.0 ? texelFetch(cells, ivec2(mod(floor(p / 128.0), 128.0)), 0) : vec4(0.0); }`;
const planned = `
precision highp sampler2DArray; uniform sampler2DArray plans; uniform sampler2DArray lands; uniform vec3 uWin[${HALVES.length}];
float inWin(vec2 p, int k) { vec2 a = abs(p - uWin[k].xy); return 1.0 - smoothstep(0.86, 0.96, max(a.x, a.y) / uWin[k].z); }
vec3 onWin(vec2 p, int k) { return vec3((p - uWin[k].xy) / (2.0 * uWin[k].z) + 0.5, float(k)); }`;
const yields = (much: string): string =>
  `float gone1 = ${much}; if (gone1 > 0.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < gone1) discard;`;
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
export const uBeach = { value: new THREE.Vector4(0, 0, 512, 0) },
  uEdges = { value: new THREE.DataTexture(new Uint8Array(8), 2, 2, THREE.RGFormat) };
uEdges.value.needsUpdate = true;
export const uSheet = { value: new THREE.Vector4(1, 1, 0, 0) };
export const looks = ({ heights, canopy }: Files, drawn: ReturnType<typeof plan>["uniforms"]) => {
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
  };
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
  return { tree };
};
