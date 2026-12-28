import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { detailLevel } from "../detail/settings";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CELL, HALF, patch, uni } from "../core/core";
import { once } from "../people/once";
import { AGAIN, packed } from "../packed/packed";
import type { Pixels } from "../draw/pixels";
import {
  Bed,
  hash,
  plain,
  range as ranges,
  parted,
  parting,
  ROW,
  season,
  shine,
  smooth,
  thinned,
  world,
} from "./common";
import { liftOf, MARK, underOf } from "./trim";
import { BARK, FORM, FRAMES, KINDS, SHAPES, type Kind, type Shape } from "./kinds";
import { lows, underfoot, type Drift } from "./low";
import { lightOf, trunkOf } from "./light.ts";
import { species, variantOf } from "./grown";
import { grownIn, NEAR, FAR, type Beds } from "./grove";
import { bushes, tend, type Plot } from "./shrubs";

const HANDY = 0.8,
  uClose = { value: 1 };
const range = (from: number[] | null, to: number[] | null) =>
  Object.fromEntries(Object.entries(ranges(from, to)).map(([name, way]) => [name, `(${way} * uClose)`]));
const CAST = 60,
  SPRUCE = KINDS.indexOf("spruce");
const shapes = new Map<Kind, Shape>();
export interface Grove {
  rows: Float32Array;
  type: Uint8Array;
  count: number;
  x: number;
  y: number;
  z: number;
  low: Drift | null;
  plot: Plot | null;
  bank?: Plot;
}

const pick = (x: number, y: number, high: number, wide: number, shore: number, road: number): Kind => {
  const one = hash(x * 1.7, y * 1.3),
    grove = smooth(x / 46 + 9, y / 46),
    other = smooth(x / 60, y / 60 + 31),
    lean = high / wide / 2,
    row = smooth(x / 90 + 50, y / 90);
  if (shore < 6.5 && high > 5.5 && one < 0.6) return "willow";
  if (high < 5) return one < 0.5 ? "bloom" : one < 0.8 ? "locust" : "maple";
  if (road < 7)
    return row < 0.35
      ? one < 0.8
        ? "locust"
        : "maple"
      : row < 0.55
        ? one < 0.8
          ? "linden"
          : "elm"
        : one < 0.75
          ? "maple"
          : "linden";
  if (grove > 0.72) return one < 0.7 ? "spruce" : "birch";
  if (other > 0.7) return one < 0.6 ? "birch" : "maple";
  if (lean < 1.42) return one < 0.4 ? "oak" : one < 0.7 ? "elm" : "maple";
  return one < 0.36
    ? "maple"
    : one < 0.52
      ? "oak"
      : one < 0.7
        ? "linden"
        : one < 0.8
          ? "locust"
          : one < 0.88
            ? "birch"
            : one < 0.95
              ? "elm"
              : "spruce";
};
export const edgesOf = ({ data: d, width: w, height: h }: Pixels) => {
  const lawn = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k += 1) lawn[k] = Math.max(0, 128 - Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2] + 6));
  return {
    edges: (x: number, y: number) => {
      const o =
        (Math.max(0, Math.min(h - 1, Math.floor((y / CELL) * h))) * w +
          Math.max(0, Math.min(w - 1, Math.floor((x / CELL) * w)))) *
        4;
      return [-(d[o] / 255 - 0.502) * 15.94, -(d[o + 2] / 255 - 0.502) * 15.94];
    },
    lawn,
    w,
  };
};
const TURN = Math.PI * 2,
  LEAN = 7.5;
const overWater = (x: number, y: number, shore: (x: number, y: number) => number): number | null => {
  if (shore(x, y) >= LEAN) return null;
  const east = shore(x - 1.5, y) - shore(x + 1.5, y),
    north = shore(x, y - 1.5) - shore(x, y + 1.5);
  return Math.hypot(east, north) < 0.5 ? null : (Math.atan2(-north, east) + TURN) % TURN;
};
export const sow = (
  T: Float32Array,
  born: number,
  x0: number,
  y0: number,
  z: number,
  edges: (x: number, y: number) => number[],
  sort: Float32Array,
  room: (x: number, y: number) => number,
): Grove => {
  const count = T.length / 6,
    rows = new Float32Array(count * ROW),
    type = new Uint8Array(count);
  for (let k = 0; k < count; k += 1) {
    const [x, y, ground, high, wide, dream] = T.subarray(k * 6, k * 6 + 6),
      [road, shore] = edges(x - x0, y - y0),
      kind = KINDS[(sort[k] ?? 0) - 1] ?? pick(x, y, high, wide, shore, road);
    const over = overWater(x - x0, y - y0, (a, b) => edges(a, b)[1]);
    type[k] = KINDS.indexOf(kind);
    rows.set(
      [
        x,
        y,
        ground,
        high,
        wide,
        over === null || type[k] === SPRUCE ? hash(x * 3.1, y * 2.3) * 6.283 : over + TURN,
        type[k] * 2 + (dream > 0.5 ? 1 : 0) + MARK[underOf(x - x0, y - y0, wide, road, over !== null, room)],
        born,
      ],
      k * ROW,
    );
  }
  return { rows, type, count, x: x0 + HALF, y: y0 + HALF, z, low: null, plot: null };
};

const head = `uniform float uClose;
attribute vec4 tree; attribute vec4 kind; varying float vTone; varying float vFar; varying float vType; varying float vWarm; varying float vGone; varying float vReach;
#ifdef LEAF
attribute vec3 color; varying float vOpen;
#endif`;
const stand = `
float code = floor(kind.z + 0.001), rise = max(0.0, kind.z - code) * 4.0, dreamOnly = mod(code, 2.0), have = mix(1.0, dreamAt(tree.xy), dreamOnly), t0 = risen(tree.xy, kind.w, 1.0, 1.6); have *= t0;
vType = floor(code * 0.5 + 0.01); vTone = hash2(tree.xy); vWarm = hash2(tree.yx + 17.0); float high = tree.w, cs = cos(kind.y), sn = sin(kind.y); vec3 size3 = vec3(kind.x, high, kind.x);
vFar = distance(vec3(tree.x, tree.y, tree.z + high * 0.5), uMe);
vGone = vType > 5.5 && vType < 6.5 ? 0.0 : clamp(uSeason.w * 1.51 - vTone * 0.5, 0.0, 1.0);
float lean = (sin(uT * 0.8 + tree.x * 0.11 + tree.y * 0.07) + 0.5 * sin(uT * 1.9 + tree.x * 0.3)) * 0.006 * high, over1 = step(6.2832, kind.y) * dreamAt(tree.xy) * (0.16 + 0.14 * vWarm) * high;`;
const body = `${stand}
size3.y -= rise;
vec3 pp = position * size3; vReach = length(pp.xz); pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs); pp.xz += vec2(0.8, 0.5) * lean * position.y * position.y; pp.xz += vec2(cs, sn) * over1 * position.y * (0.35 + 0.65 * position.y); pp.y += rise * smoothstep(0.0, 0.1, position.y);
#ifdef LEAF
vOpen = color.r; pp += vec3(0.6, 0.35, 0.5) * 0.035 * color.g * sin(uT * (1.6 + color.b * 1.4) + color.b * 40.0 + tree.x);
#endif
#ifndef DARK
vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));
#endif
transformed = pp * have + vec3(tree.x, tree.z - 0.06, -tree.y);
#ifdef LEAF
vGone = step(color.b, vGone * 1.01 - 0.0001); float turn1 = fract(color.b * 7.77 + 0.31);
if (turn1 >= 1.0 - smoothstep(FADE_OUT.x, FADE_OUT.y, vFar) || turn1 > smoothstep(FADE_IN.x, FADE_IN.y, vFar) || vGone * SPARE > fract(color.b * 37.0)) transformed = vec3(tree.x, tree.z - 400.0, -tree.y);
#endif`;
const flatHead = `uniform float uClose;
attribute vec4 tree; attribute vec4 kind; varying float vTone; varying float vFar; varying float vType; varying float vWarm; varying float vGone;
uniform vec3 uRay; uniform float ball[${KINDS.length}]; varying vec2 vAt0; varying vec2 vAt1; varying vec2 vAt2; flat varying vec2 vCell; flat varying vec3 vPart; flat varying float vTurn; varying vec3 vSide; varying vec3 vUp; varying vec3 vOut;
vec3 unfold(vec2 e) { vec2 a = vec2(e.x + e.y, e.x - e.y) * 0.5; return normalize(vec3(a.x, 1.0 - abs(a.x) - abs(a.y), a.y)); }
vec2 onto(vec3 p, vec2 at) { vec3 z = unfold(at / ${(FRAMES - 1).toFixed(1)} * 2.0 - 1.0), x = normalize(cross(vec3(0, 1, 0), z)), y = cross(z, x); return vec2(dot(p, x), -dot(p, y)) * 0.5 + 0.5; }`;
const flatBody = `${stand}
float r0 = ball[int(vType)]; vec3 heart = vec3(tree.x, tree.z + high * 0.5 - 0.06, -tree.y);
#ifdef CASTER
vec3 look = uRay;
#else
vec3 look = vec3(uMe.x, uMe.z, -uMe.y) - heart; float reach = length(look);
#endif
vec3 see = normalize(vec3(look.x * cs + look.z * sn, look.y, -look.x * sn + look.z * cs) / size3); see.y = max(see.y, 0.02); see = normalize(see);
vec3 fold = see / (abs(see.x) + abs(see.y) + abs(see.z)); vec2 grid = (vec2(fold.x + fold.z, fold.x - fold.z) * 0.5 + 0.5) * ${(FRAMES - 1).toFixed(1)}; vCell = clamp(floor(grid), 0.0, ${(FRAMES - 2).toFixed(1)}); vec2 part = clamp(grid - vCell, 0.0, 1.0);
vTurn = step(part.y, part.x); vPart = part.x > part.y ? vec3(1.0 - part.x, part.x - part.y, part.y) : vec3(1.0 - part.y, part.y - part.x, part.x);
vec3 side = normalize(cross(vec3(0, 1, 0), see)), over = cross(see, side), pp = side * position.x + over * position.y;
vAt0 = onto(pp, vCell); vAt1 = onto(pp, vCell + (vTurn > 0.5 ? vec2(1, 0) : vec2(0, 1))); vAt2 = onto(pp, vCell + 1.0);
pp *= r0 * size3; pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs); pp += vec3(0.0, high * 0.5, 0.0); { float up1 = clamp(pp.y / high, 0.0, 1.1); pp.xz += vec2(cs, sn) * over1 * up1 * (0.35 + 0.65 * up1); }
transformed = pp * have + vec3(tree.x, tree.z - 0.06, -tree.y);
#ifndef CASTER
transformed = mix(transformed, vec3(uMe.x, uMe.z, -uMe.y), min(0.4, 0.55 * high / reach));
vSide = mat3(viewMatrix) * vec3(side.x * cs - side.z * sn, side.y, side.x * sn + side.z * cs); vUp = mat3(viewMatrix) * vec3(over.x * cs - over.z * sn, over.y, over.x * sn + over.z * cs); vOut = mat3(viewMatrix) * vec3(see.x * cs - see.z * sn, see.y, see.x * sn + see.z * cs);
#endif`;
const tail = `uniform float uClose; varying float vTone; varying float vFar; varying float vType; varying float vWarm; varying float vGone;
#ifndef FLAT
varying float vReach;
#endif
#ifdef LEAF
varying float vOpen;
#endif
#ifdef FLAT
uniform highp sampler2DArray page; uniform highp sampler2DArray way; varying vec2 vAt0; varying vec2 vAt1; varying vec2 vAt2; flat varying vec2 vCell; flat varying vec3 vPart; flat varying float vTurn; varying vec3 vSide; varying vec3 vUp; varying vec3 vOut;
vec4 leafy(highp sampler2DArray t, vec2 at, vec2 cell) { vec2 q = clamp(at, 0.004, 0.996); return textureGrad(t, vec3((cell + q) / ${FRAMES.toFixed(1)}, vType), dFdx(at) / ${FRAMES.toFixed(1)}, dFdy(at) / ${FRAMES.toFixed(1)}); }
float leaves() { return step(min(1.0, vGone * 1.25), hash2(floor(vAt0 * 128.0) + vType) * 0.999); }
vec4 three3(highp sampler2DArray t) { return leafy(t, vAt0, vCell) * vPart.x + leafy(t, vAt1, vCell + (vTurn > 0.5 ? vec2(1, 0) : vec2(0, 1))) * vPart.y + leafy(t, vAt2, vCell + 1.0) * vPart.z; }
#endif
${thinned}
${season}
vec3 dye(vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 base = vType < 0.5 ? vec3(0.80, 0.82, 0.95) : vType < 1.5 ? vec3(0.98, 0.95, 0.80) : vType < 2.5 ? vec3(1.10, 1.02, 0.95) : vType < 3.5 ? vec3(0.95, 1.0, 0.80) : vType < 4.5 ? vec3(1.0, 0.95, 0.72) : vType < 5.5 ? vec3(0.78, 0.86, 0.72) : vType < 6.5 ? vec3(0.62, 0.78, 0.92) : vType < 7.5 ? vec3(0.80, 0.98, 0.95) : vec3(1.0, 1.0, 1.0);
  bool ever = vType > 5.5 && vType < 6.5; float petal = vType > 7.5 ? smoothstep(0.24, 0.5, c.b) : 0.0;
  c = mix(vec3(l), c, 0.74) * base * mix(vec3(0.74, 0.86, 0.80), vec3(1.16, 1.06, 0.84), vTone);
  c = mix(c, l * (ever ? vec3(0.95, 1.25, 0.72) : vec3(1.4, 1.8, 0.5)), uSeason.z * (ever ? 0.3 : 0.7));
  if (vType > 7.5) c = mix(mix(c, vec3(0.13, 0.20, 0.06), petal), mix(vec3(0.90, 0.84, 0.80), vec3(0.88, 0.46, 0.58), step(0.45, vWarm)) * (0.42 + 2.4 * l), uSeason.z * max(petal, 0.72));
  float late = vType > 6.5 && vType < 7.5 ? 0.35 : vType > 0.5 && vType < 1.5 ? 0.12 : 0.0, turned = ever ? 0.0 : clamp((uSeason.y * 1.62 - vTone * 0.5 - late) * 1.0, 0.0, 1.0);
  vec3 fall = vType < 0.5 ? (vWarm < 0.42 ? vec3(1.70, 0.34, 0.17) : vWarm < 0.82 ? vec3(1.95, 0.86, 0.24) : vec3(1.85, 1.32, 0.32)) : vType < 1.5 ? mix(vec3(1.45, 0.62, 0.28), vec3(1.35, 0.85, 0.42), vWarm) : vType < 2.5 ? vec3(1.75, 1.40, 0.34) : vType < 3.5 ? vec3(1.95, 1.50, 0.28) : vType < 4.5 ? vec3(1.70, 1.28, 0.34) : vType < 5.5 ? vec3(2.05, 1.62, 0.28) : vType < 7.5 ? vec3(1.45, 1.45, 0.42) : (vWarm < 0.5 ? vec3(1.9, 0.62, 0.26) : vec3(1.9, 1.15, 0.30));
  c = mix(c, l * fall * mix(0.85, 1.12, vTone), turned);
  return mix(c, l * vec3(1.15, 0.78, 0.48), uSeason.w * (ever ? 0.0 : 0.8));
}
vec3 twig() { return (vType > 4.5 && vType < 5.5 ? vec3(0.17, 0.12, 0.10) : vec3(0.108, 0.093, 0.080)) * (0.8 + 0.4 * vTone); }
#ifdef LEAF
uniform sampler2D twigs;
#endif`;
const fade = "diffuseColor.a *= kept(); if (diffuseColor.a <= 0.0) discard;",
  haze =
    "if (haze >= 0.0) { float thin = clamp((haze - 0.42) / max(1.2 * fwidth(haze), 0.05) + 0.5, 0.0, 1.0); thin = floor(thin * 4.0 + 0.5) / 4.0; if (thin < 0.2) discard; diffuseColor.a = thin; }";
const stack = (tail: string, colour: boolean) =>
    packed<THREE.CompressedArrayTexture>(`trees-${tail}`, colour, { anisotropy: 4 }),
  picture = (name: string, colour: boolean) => packed(`trees-${name}`, colour, AGAIN);
let beds: Beds | null = null,
  flat: { plain: Bed; shade: Bed } | null = null;
const sizesOf = () =>
  once("tree sizes", async () => (await (await fetch("/trees/shapes.json")).json()) as Record<Kind, Shape>);
const hidden = (map: THREE.Texture | null, alphaTest: number) =>
  new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
const build = async (scene: THREE.Scene): Promise<void> => {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const barks = new Map<string, Promise<THREE.Texture>>(),
    bark = (name: string, colour: boolean) =>
      barks.get(name) ??
      barks
        .set(
          name,
          picture(`bark-${name}`, colour).then((t) => {
            t.repeat.set(2, 1);
            return t;
          }),
        )
        .get(name)!;
  const sizes = await sizesOf(),
    loads = new Map<string, ReturnType<typeof gltf.loadAsync>>();
  const model = (kind: Kind) => {
    const url = `/trees/shape-${FORM[kind].shape}.glb`;
    return loads.get(url) ?? loads.set(url, modelOf(gltf, url)).get(url)!;
  };
  const pictures = Promise.all([
    KINDS.some((kind) => !species[kind]) ? picture("twigs", false) : null,
    ...KINDS.map((kind) =>
      species[kind]
        ? null
        : Promise.all([
            model(kind),
            picture(`${kind}-leaf`, true),
            picture(`${kind}-clump`, true),
            bark(`${BARK[kind]}-color`, true),
            bark(`${BARK[kind]}-normal`, false),
          ]),
    ),
  ]);
  const [twigs, ...models] = await pictures;
  const near: Bed[] = [],
    middle: Bed[] = [],
    light: Bed[] = [],
    shade: Bed[] = [];
  const soft = (side: string) => ({
      map_fragment: `vec2 tx = vMapUv * 512.0, ddx = dFdx(tx), ddy = dFdy(tx); diffuseColor.a *= 1.0 + 0.28 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))); if (vGone > 0.5) diffuseColor.a = ${side === "0.0" ? "1.35" : "(1.5 + 0.4 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))))"} * textureGrad(twigs, vec2(vMapUv.x * 0.5 + ${side}, vMapUv.y), ddx / vec2(1024.0, 512.0), ddy / vec2(1024.0, 512.0)).r;`,
    }),
    stick = { ...world, uClose, twigs: { value: twigs } };
  for (const [n, kind] of KINDS.entries()) {
    await new Promise((ok) => {
      setTimeout(ok);
    });
    const row = species[kind],
      model = models[n];
    if (row) {
      await grownIn(scene, { near, middle, light, shade }, { row, n, size: sizes[kind] }, picture);
      continue;
    }
    if (!model) continue;
    const [thing, leaf, clump, skin, rough] = model,
      form = FORM[kind],
      across = (form.wide * sizes[kind].wide) / sizes[SHAPES[form.shape]].wide,
      fit = new THREE.Matrix4().makeScale(across, form.high, across);
    const part = (name: string) => {
      const g = plain(thing.scene.getObjectByName(name) as THREE.Mesh);
      g.attributes.position.applyMatrix4(fit);
      return g;
    };
    const leaves = (map: THREE.Texture, from: number[] | null, to: number[] | null, key: string) => {
      const m = patch(
        new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }),
        `leaf-${key}`,
        head,
        body,
        `${tail}\n${parted}`,
        {
          map_fragment: `${parting} ${soft(key === "near" ? "0.0" : "0.5").map_fragment} diffuseColor.rgb = vGone > 0.5 ? twig() : dye(diffuseColor.rgb) * (0.30 + 0.70 * vOpen); float haze = -1.0; ${key === "near" ? "" : "if (vGone > 0.5) { haze = diffuseColor.a * 0.8; diffuseColor.a = 1.0; }"}`,
          alphatest_fragment: haze,
          normal_fragment_begin:
            "normal = normalize(vNormal); nonPerturbedNormal = normal; dust(diffuseColor.rgb, normal, vGone > 0.5 ? 0.25 : 0.9, vOpen, vMapUv * 7.0 + vTone * 40.0);",
          lights_fragment_begin: shine("1.0", "1.0 - vGone"),
        },
        stick,
      );
      m.defines = { ...m.defines, LEAF: 1, SPARE: key === "near" ? "0.45" : "0.0", ...range(from, to) };
      return m;
    };
    const wood = (from: number[] | null, to: number[] | null, key: string) => {
      const m = patch(
        new THREE.MeshLambertMaterial({ map: skin, normalMap: rough }),
        `wood-${key}`,
        head,
        body,
        `${tail}\n${parted}`,
        { map_fragment: `if (vReach > 0.5) { ${parting} } if (kept() < 0.5) discard; diffuseColor.rgb *= 0.8;` },
        { ...world, uClose },
      );
      m.defines = { ...m.defines, ...range(from, to) };
      return m;
    };
    const shadeLeaf = patch(
        new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: clump,
          alphaTest: 0.4,
          side: THREE.DoubleSide,
        }),
        "leaf-shade",
        head,
        body,
        tail,
        soft("0.5"),
        stick,
      ),
      shadeWood = patch(
        new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
        "wood-shade",
        head,
        body,
        tail,
        {},
        { ...world, uClose },
      );
    shadeLeaf.defines = { LEAF: 1, SPARE: "0.0", DARK: 1, ...range(null, null) };
    shadeWood.defines = { DARK: 1, ...range(null, null) };
    const full = part("near"),
      some = part("middle"),
      stems = part("bark"),
      thick = part("thick");
    near[n] = new Bed(
      scene,
      400,
      [
        [full, leaves(leaf, null, NEAR, "near"), null],
        [stems, wood(null, NEAR, "near"), null],
      ],
      "seen",
      true,
    );
    middle[n] = new Bed(
      scene,
      1500,
      [
        [some, leaves(clump, NEAR, FAR, "middle"), null],
        [thick, wood(NEAR, FAR, "middle"), null],
      ],
      "seen",
      true,
    );
    light[n] = new Bed(
      scene,
      6000,
      [
        [lightOf(some), leaves(clump, FAR, null, "middle"), null],
        [trunkOf(thick), wood(FAR, null, "middle"), null],
      ],
      "seen",
      false,
    );
    shade[n] = new Bed(
      scene,
      600,
      [
        [some, hidden(clump, 0.4), shadeLeaf],
        [thick, hidden(null, 0), shadeWood],
      ],
      "shadow",
      false,
    );
  }
  beds = { near, middle, light, shade };
};
const cards = async (scene: THREE.Scene): Promise<void> => {
  const [sizes, page, way] = await Promise.all([sizesOf(), stack("page", true), stack("way", false)]);
  for (const kind of KINDS) shapes.set(kind, sizes[kind]);
  const card = new THREE.PlaneGeometry(2, 2),
    more = {
      ...world,
      uClose,
      page: { value: page },
      way: { value: way },
      ball: { value: KINDS.map((k) => sizes[k].ball) },
    };
  const crown = patch(
    new THREE.MeshLambertMaterial({ alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide }),
    "tree-flat",
    flatHead,
    flatBody,
    tail,
    {
      map_fragment: `vec4 way4 = three3(way); float leafed = way4.b * 1.08 * leaves(); diffuseColor.a = max(leafed, way4.a * 1.6 * step(0.01, vGone)); vec3 sheet = three3(page).rgb; float green = smoothstep(-0.004, 0.02, sheet.g - sheet.r); diffuseColor.rgb = mix(sheet * 0.8, dye(sheet), green); float haze = -1.0; if (leafed < 0.45) { diffuseColor.rgb = twig(); if (vGone > 0.5) { haze = way4.a * 1.35; diffuseColor.a = 1.0; } }`,
      normal_fragment_begin:
        "vec2 nn = (way4.rg - 0.502) * 2.0; normal = normalize(vSide * nn.x + vUp * nn.y + vOut * sqrt(max(0.04, 1.0 - dot(nn, nn)))); nonPerturbedNormal = normal; dust(diffuseColor.rgb, normal, vGone > 0.5 ? 0.25 : 0.85, 0.25 + 4.5 * dot(sheet, vec3(0.33)), vAt0 * 26.0 + vTone * 40.0);",
      alphatest_fragment: `${haze} ${fade}`,
      lights_fragment_begin: shine("0.8", "1.0 - vGone"),
    },
    more,
  );
  crown.defines = { ...crown.defines, FLAT: 1, ...range(null, null) };
  const flatShade = patch(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.45, side: THREE.DoubleSide }),
    "tree-flat-shade",
    flatHead,
    flatBody,
    tail,
    {
      map_fragment:
        "vec4 way4 = three3(way); diffuseColor.a = max(way4.b * leaves(), way4.a * 1.6 * step(0.01, vGone));",
    },
    more,
  );
  flatShade.defines = { FLAT: 1, CASTER: 1, ...range(null, null) };
  flat = {
    plain: new Bed(scene, 14000, [[card, crown, null]], "seen", false),
    shade: new Bed(scene, 5000, [[card, hidden(null, 0.45), flatShade]], "shadow", false),
  };
};

const empty: Beds = { near: [], middle: [], light: [], shade: [] };
export const fineTrees = (scene: THREE.Scene): Promise<void> => once("tree models", () => build(scene));
export const sprout = (scene: THREE.Scene): Promise<unknown> =>
  Promise.all([
    cards(scene).catch((e) => {
      console.error("no trees", e);
    }),
    lows(scene),
    bushes(scene),
  ]);
interface Close {
  d: number;
  kind: number;
  rows: Float32Array;
  k: number;
  wide: number;
  lift: number;
}
const close: Close[] = [],
  spare: Close[] = [],
  nearer = (a: Close, b: Close) => a.d - b.d;
const view = new THREE.Frustum(),
  both = new THREE.Matrix4(),
  ball = new THREE.Sphere();
const dreamAt = (x: number, y: number) => {
  const w = uni.uWave.value,
    d = w.z - Math.hypot(x - w.x, y - w.y);
  return w.w > 0.5 ? d > 0 : d < 45;
};
export const forest = (
  camera: THREE.PerspectiveCamera,
  groves: Iterable<Grove>,
  shadow: { x: number; y: number; r: number },
) => {
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const all = [...groves];
  underfoot(
    view,
    all.map((g) => g.low),
  );
  tend(
    all.flatMap((g) => [g.plot, g.bank ?? null]),
    shadow,
  );
  if (!flat) return;
  const detailed = beds !== null,
    nigh = (uClose.value = detailLevel() === "low" ? HANDY : 1),
    { near, middle, light, shade } = beds ?? empty,
    every = [...near, ...middle, ...light, ...shade, flat.plain, flat.shade].filter(Boolean),
    eye = uni.uMe.value,
    sizes = KINDS.map((k) => shapes.get(k)!),
    low = eye.z;
  for (const b of every) b.count = 0;
  close.length = 0;
  for (const g of all) {
    ball.center.set(g.x, g.z + 8, -g.y);
    ball.radius = 112;
    const seen = view.intersectsSphere(ball),
      dark = Math.hypot(g.x - shadow.x, g.y - shadow.y) < shadow.r + 100;
    if (!seen && !dark) continue;
    const { rows, type } = g;
    for (let k = 0; k < g.count; k += 1) {
      const s = k * ROW,
        x = rows[s],
        y = rows[s + 1],
        high = rows[s + 3];
      if (Math.floor(rows[s + 6]) % 2 === 1 && !dreamAt(x, y)) continue;
      const kind = type[k],
        grown = species[KINDS[kind]],
        slot = grown ? kind + variantOf(x, y) * KINDS.length : kind,
        away = Math.hypot(x - eye.x, y - eye.y, rows[s + 2] + high * 0.5 - low),
        wide = Math.min(high * 1.3, Math.max(high / 1.3, rows[s + 4] / sizes[kind].wide)),
        base = sizes[kind].low,
        lift = liftOf(rows[s + 6] % 1, high, base);
      if (seen) {
        ball.center.set(x, rows[s + 2] + high * 0.5, -y);
        ball.radius = high * 0.95;
        if (view.intersectsSphere(ball)) {
          if (!detailed) flat.plain.add(rows, k, wide);
          if (detailed && away < NEAR[2] * nigh) {
            const c = (spare[close.length] ??= { d: 0, kind, rows, k, wide, lift });
            c.d = away;
            c.kind = slot;
            c.rows = rows;
            c.k = k;
            c.wide = wide;
            c.lift = lift;
            close.push(c);
          }
          if (detailed && away > NEAR[0] * nigh && away < FAR[2] * nigh) middle[slot].add(rows, k, wide, lift);
          if (detailed && away > FAR[0] * nigh) light[slot].add(rows, k, wide, lift);
        }
      }
      if (dark && Math.hypot(x - shadow.x, y - shadow.y) < shadow.r + 14) {
        if (detailed && away < CAST * nigh) shade[slot].add(rows, k, wide, lift);
        else flat.shade.add(rows, k, wide);
      }
    }
  }
  for (const c of close.sort(nearer)) near[c.kind].add(c.rows, c.k, c.wide, c.lift);
  for (const b of every) b.close();
};
