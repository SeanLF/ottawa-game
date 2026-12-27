import * as THREE from "three";
import { sheets } from "../green/sheets";
import { AGAIN, packed } from "../packed/packed";
import kinds from "./kinds.json";
import rules from "./stone.json";
import { base, kindOf, MOST, turn, zonesIn } from "./zones";

const SIDE = 1024,
  SMALL = 512,
  blank = (): THREE.Texture => {
    const t = new THREE.DataArrayTexture(new Uint8Array(4 * kinds.length).fill(128), 1, 1, kinds.length);
    t.needsUpdate = true;
    return t;
  };
const uStone = { value: blank() },
  uStoneForm = { value: blank() },
  uStoneParts = { value: blank() },
  uStoneHere = { value: 0 };
const f = (v: number) => v.toFixed(4),
  list = (v: number[]) => `float[${v.length}](${v.map(f).join(", ")})`,
  vec = (v: number[]) => `vec3(${v.map(f).join(", ")})`;
let asked = false;
/** Loads the paving once. Until it is here the streets show each pattern's plain colour. */
export const stonework = async () => {
  if (asked) return;
  asked = true;
  const [color, form, parts] = await Promise.all([
    packed<THREE.CompressedArrayTexture>("stone-color", true, AGAIN),
    packed<THREE.CompressedArrayTexture>("stone-form", false, AGAIN),
    sheets(
      { size: SMALL, pages: kinds.map((_, k) => ({ file: "/stone/parts.webp", top: k * SMALL })) },
      {
        ...AGAIN,
        generateMipmaps: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        anisotropy: 1,
      },
    ),
  ]);
  [uStone.value, uStoneForm.value, uStoneParts.value] = [color, form, parts];
  uStoneHere.value = 1;
};
/** What a block of ground needs for its paving: the patterns that lie in it and how far each point is inside them. */
export const pavingOf = (x0: number, y0: number, n: number, step: number) => {
  const { over, side } = zonesIn(x0, y0, n, step);
  return {
    side: { side: [side, MOST] as [Float32Array, number] },
    uniforms: { uOver: { value: new THREE.Vector4(...Array.from({ length: MOST }, (_, k) => over[k] ?? -1)) } },
  };
};
export const uniforms = { uStone, uStoneForm, uStoneParts, uStoneHere };
export const vertexHead = "attribute vec4 side; varying vec4 vSide;",
  vertexBody = "vSide = side;";
/** `stoneOn` says how the paving looks at a place. `edge` is the metres to the side of the way, `slabs` 1 for the ground around houses, `shore` the metres to the water. */
export const stone = `
varying vec4 vSide; uniform vec4 uOver; uniform float uStoneHere; uniform highp sampler2DArray uStone; uniform highp sampler2DArray uStoneForm; uniform highp sampler2DArray uStoneParts;
const float stoneWide[${kinds.length}] = ${list(kinds.map((k) => k.wide))}; const float stoneSize[${kinds.length}] = ${list(kinds.map((k) => (k.wide * k.stone) / SIDE))}; const float stoneMoss[${kinds.length}] = ${list(kinds.map((k) => k.moss))};
const vec3 stoneTone[${kinds.length}] = vec3[${kinds.length}](${kinds.map((k) => vec(k.tone)).join(", ")});
struct Stone { vec3 rgb; float high; vec2 lean; float rough; float near; };
Stone stoneOn(vec2 at, float edge, float slabs, float shore) {
  float kind = ${f(base)}, line = 9.0;
  for (int k = 0; k < ${MOST}; k++) if (uOver[k] >= 0.0) { line = min(line, abs(vSide[k])); if (vSide[k] > 0.0) kind = uOver[k]; }
  if (shore > -${f(rules.deck)}) kind = ${f(kindOf("deck"))};
  if (slabs > 0.5) kind = ${f(kindOf("flags"))}; else if (line < ${f(rules.band)}) kind = kind == ${f(kindOf("flags"))} ? ${f(base)} : ${f(kindOf("flags"))};
  int k1 = int(kind + 0.5); float wide = stoneWide[k1], size = stoneSize[k1]; const mat2 lie = mat2(${f(Math.cos(turn))}, ${f(-Math.sin(turn))}, ${f(Math.sin(turn))}, ${f(Math.cos(turn))});
  vec2 q = lie * at, dx = dFdx(q) / wide, dy = dFdy(q) / wide, p = q / wide; float foot = max(length(dx), length(dy)) * wide, near = 1.0 - smoothstep(0.35, 1.0, foot / size);
  float away = length(vViewPosition), close1 = 1.0 - smoothstep(${f(rules.near[0])}, ${f(rules.near[1])}, away); vec3 rgb = textureGrad(uStone, vec3(p, kind), dx, dy).rgb, form = vec3(0.5, 0.5, 0.8); vec4 part = vec4(0.0); if (close1 > 0.0) { form = mix(form, textureGrad(uStoneForm, vec3(p, kind), dx, dy).xyz, close1); if (near > 0.0) part = texelFetch(uStoneParts, ivec3(ivec2(fract(p) * ${SMALL}.0), k1), 0) * 255.0; }
  rgb = mix(stoneTone[k1], rgb, uStoneHere); form = mix(vec3(0.5, 0.5, 0.8), form, uStoneHere);
  vec2 cross = vec2(mod(floor(part.g / 64.0 + 0.1), 2.0), floor(part.g / 128.0 + 0.1)), cell = floor(p + 0.5 * cross); float one = hash2(cell * 5.7 + part.r * vec2(1.7, 0.9)), two = hash2(cell * 3.1 + part.r * vec2(0.7, 2.3) + 19.0), here = near * close1 * uStoneHere;
  float big = noise2(at * 0.21), mid = 0.5, fine = 0.5; if (close1 > 0.0) { mid = mix(0.5, noise2(at * 2.3 + 11.0), close1); if (near > 0.0) fine = mix(0.5, noise2(at * 31.0), near); }
  rgb *= mix(1.0, 0.78 + 0.44 * one, here) * (0.80 + 0.40 * big) * (0.93 + 0.14 * mid); rgb *= mix(vec3(1.0), mix(vec3(1.07, 0.99, 0.90), vec3(0.93, 1.0, 1.08), two), here);
  float side1 = 1.0 - smoothstep(0.10, 1.15, edge + (mid - 0.5) * 0.9), moss = stoneMoss[k1] * (0.75 * side1 * (0.7 + 0.6 * big) + 0.22 * smoothstep(0.72, 0.95, big)), high = form.z, joint = 1.0 - smoothstep(0.30, 0.66, high);
  rgb = mix(rgb, ${vec(rules.sand)} * (0.75 + 0.5 * fine), joint * 0.55 * near);
  float grown = smoothstep(high + 0.05, high + 0.26, moss * (0.70 + 0.60 * mix(0.5, fine, near)) + 0.10 * (mid - 0.5)); vec3 green = mix(${vec(rules.moss)}, ${vec(rules.grass)}, smoothstep(0.35, 0.8, fine * 0.6 + mid * 0.4)); rgb = mix(rgb, green, grown * 0.85); rgb = mix(rgb, green, moss * 0.22 * (1.0 - near));
  if (uSeason.x > 0.05) { float lies = smoothstep(0.05, 0.6, uSeason.x) * (1.0 - smoothstep(0.35, 0.6, warmAt(at))); rgb = mix(rgb, vec3(0.74, 0.79, 0.86) * (0.92 + 0.12 * fine), lies * mix(0.35, smoothstep(high - 0.12, high + 0.12, 0.52 + 0.22 * (mid - 0.5) + 0.25 * side1), near)); }
  vec2 n = (form.xy * 2.0 - 1.0 - vec2(0.0039)) * (1.0 - 0.7 * grown); return Stone(rgb, high, transpose(lie) * n, mix(0.92, ${f(rules.rough)} + 0.12 * one, smoothstep(0.4, 0.8, high) * (1.0 - grown)), near);
}`;
/** Turns the ground's normal with the stones, and lets water stand between them after rain. Goes after the shared snow and rain. */
export const relief =
  "if (laying > 0.01) { normal = normalize(normal + (viewMatrix * vec4(laid.lean.x, 0.0, -laid.lean.y, 0.0)).xyz * laying * mix(1.0, smoothstep(0.55, 0.95, ploughed), smoothstep(0.02, 0.3, uSeason.x))); if (uWet > 0.004) { float low1 = (1.0 - smoothstep(0.35, 0.7, laid.high)) * laid.near; float soaked = smoothstep(0.0, 0.5, uWet) * laying * (1.0 - uSeason.x); roughnessFactor = mix(roughnessFactor, mix(0.24, 0.06, low1), soaked); diffuseColor.rgb *= 1.0 - (0.30 + 0.20 * low1) * soaked; } }";
