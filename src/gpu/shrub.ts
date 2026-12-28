import { plantCover, plantSnow } from "../draw/blocks/weather.ts";
import { chanceNode } from "../core/chance.ts";
import * as shapes from "./shapes";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  faceDirection,
  float,
  max,
  min,
  mix,
  normalView,
  positionGeometry,
  smoothstep,
  step,
  texture,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { Leaf } from "./light";
import { hedgeTints } from "../green/hedge.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type Rgb = readonly [number, number, number];

const LEAF = [0, 2, 1, 4, 3, 4, 0, 6, 7, 8, 13, 5, 0, 0, 0, 3],
  BARE = [10, 10, 10, 4, 3, 10, 0, 6, 7, 9, 10, 10, 10, 10, 10, 3],
  BULK = [11, 11, 11, 12, 12, 12, 11, 11, 11, 11, 11, 11, 11, 11, 11, 12],
  SPRIG = [14, 16, 15],
  TINTS: Rgb[] = [
    [0.88, 1.3, 0.56],
    [0.8, 1.2, 0.6],
    [0.82, 1.24, 0.66],
    [0.78, 1.08, 0.6],
    [0.74, 1.12, 0.74],
    [0.8, 1.1, 0.6],
    [0.8, 1.18, 0.52],
    [0.86, 1.1, 0.62],
    [0.78, 1.16, 0.55],
    [0.8, 1.22, 0.58],
    [0.8, 1.22, 0.58],
    [0.8, 1.22, 0.58],
    [0.8, 1.22, 0.58],
    [0.8, 1.22, 0.58],
    [0.8, 1.22, 0.58],
    [0.5, 0.84, 0.6],
  ];
for (const [index, colour] of hedgeTints) TINTS[index] = colour;

const is = (code: F, k: number): F => step(code.sub(k).abs(), 0.5) as unknown as F;
const from = (code: F, list: readonly number[]): F =>
  list.reduce<F>((all, v, k) => mix(all, float(v), is(code, k)) as unknown as F, float(list[0]));
const among = (code: F, list: readonly Rgb[]): V3 =>
  list.reduce<V3>((all, v, k) => mix(all, vec3(...v), is(code, k)) as unknown as V3, vec3(...list[0]));

const vertex = () => {
  const part = attribute<"vec4">("part", "vec4"),
    kind = attribute<"vec4">("kind", "vec4"),
    tree = attribute<"vec4">("tree", "vec4"),
    code = kind.z.add(0.001).floor(),
    which = code.sub(code.div(16).floor().mul(16)),
    k = mix(which, float(6), is(which, 14)) as unknown as F,
    ever = max(step(2.5, k).mul(step(k, 6.5)), is(k, 15)),
    grass = max(is(k, 7), is(k, 8)),
    tone = shapes.treeTone(),
    warm = chanceNode(tree.yx.add(17)),
    { season } = shapes.live,
    core = step(part.x, 0.5),
    stick = step(1.5, part.x).mul(step(part.x, 2.5)),
    late = season.y.mul(1.5).sub(tone.mul(0.4)).clamp(0, 1),
    bare = step(part.w.mul(0.98).add(0.01), season.w.mul(1.51).sub(tone.mul(0.5)).clamp(0, 1))
      .mul(ever.add(grass).clamp(0, 1).oneMinus())
      .mul(core.oneMinus()),
    timber = is(which, 14)
      .mul(core)
      .mul(step(positionGeometry.y.mul(7), 3.2)) as unknown as F;
  return { part, kind, tree, which, k, ever, grass, tone, warm, season, core, stick, late, bare, timber };
};

const picture = (leaves: THREE.Texture, v: ReturnType<typeof vertex>) => {
  const { part, kind, tree, k, core, bare } = v,
    sprig = step(1.1, part.x).mul(step(part.x, 1.5)).mul(step(k, 2.5)).mul(bare.oneMinus()),
    layer = mix(mix(mix(from(k, LEAF), from(k, BARE), bare), from(k, SPRIG), sprig), from(k, BULK), core),
    p = positionGeometry.mul(vec3(kind.x, tree.w, kind.z.sub(kind.z.add(0.001).floor()).mul(8))),
    face = mix(mix(p.xy, p.zy, step(1.5, part.w)), p.xz, step(2.5, part.w)),
    round = vec2(uv().x.mul(3.1).mul(kind.x), uv().y.mul(tree.w).mul(1.4)).mul(1.5),
    solid = mix(round, face, step(0.5, part.w)).mul(1.15),
    card = vec2(uv().x, uv().y.oneMinus()).clamp(0.003, 0.997),
    told = varying(vec4(mix(card, solid, core), layer, max(core, v.stick))),
    at = told.xy,
    c = texture(leaves, at).depth(told.z.add(0.5).floor()),
    far = at.mul(512),
    mip = max(far.dFdx().dot(far.dFdx()), far.dFdy().dot(far.dFdy())).log2().mul(0.5).max(0),
    block = core.mul(step(4.5, k)).mul(step(k, 6.5)),
    flat = vec4(vec3(0.08, 0.12, 0.06), 1),
    ink = mix(c, flat, block) as unknown as Node<"vec4">,
    alpha = mix(mix(c.a.mul(mip.mul(0.26).add(1)), float(1), max(told.w, v.timber)), float(1), block);
  return { c: ink, alpha };
};

const dyed = (v: ReturnType<typeof vertex>, c: Node<"vec4">): V3 => {
  const { part, which, k, ever, grass, tone, warm, season, late, bare, stick } = v,
    open = part.y,
    dim = mix(open.mul(0.78).add(0.22), mix(0.14, 1.06, smoothstep(0.08, 0.8, open)), step(1.1, part.x)),
    tint = among(which, TINTS).mul(mix(vec3(1), vec3(1.3, 1.1, 0.85), warm.mul(0.6))),
    spring = mix(vec3(1.25, 1.62, 0.44), vec3(0.95, 1.4, 0.55), ever),
    fallen = mix(
      mix(vec3(1.7, 1.2, 0.4), vec3(1.9, 0.6, 0.28), is(k, 0).mul(step(warm, 0.4))),
      vec3(1.45, 0.46, 0.44),
      is(k, 2),
    ),
    leaf = mix(
      mix(tint, spring, season.z.mul(mix(float(0.6), float(0.3), ever))),
      fallen,
      late.mul(ever.oneMinus()),
    ).mul(mix(0.6, 0.82, tone)),
    dry = max(season.y.mul(0.95).sub(tone.mul(0.2)), season.w).clamp(0, 1),
    straw = mix(tint, vec3(1.75, 1.2, 0.6), dry).mul(1.15),
    petal = mix(
      mix(mix(vec3(0.9, 0.88, 0.8), vec3(0.86, 0.46, 0.58), step(0.34, warm)), vec3(0.45, 0.46, 0.8), step(0.58, warm)),
      vec3(0.92, 0.66, 0.14),
      step(0.8, warm),
    ),
    brown = mix(vec3(0.12, 0.09, 0.07), vec3(0.2, 0.14, 0.1), warm),
    wood = mix(brown, vec3(0.3, 0.08, 0.04), is(k, 2)).mul(open.mul(0.6).add(0.4)),
    snow = plantCover("shrub", season.x, open.mul(0.62).add(0.2));
  const A = varying(vec4(mix(leaf, straw, grass), grass)),
    B = varying(vec4(mix(petal, vec3(0.62, 0.45, 0.3), max(late, season.w)), is(which, 9))),
    C = varying(vec4(wood, max(bare, stick))),
    D = varying(vec4(dim, snow, v.timber, positionGeometry.y.mul(7))),
    l = c.rgb.dot(vec3(0.3, 0.6, 0.1)),
    green = mix(l.mul(A.rgb), mix(vec3(l), c.rgb, 0.62), smoothstep(-0.01, 0.05, c.r.sub(c.g)).mul(A.w)),
    flower = mix(
      min(l, 0.16).mul(vec3(0.74, 1.24, 0.5)),
      min(l, 0.5).mul(B.rgb).mul(0.82),
      smoothstep(0.34, 0.82, c.b.div(max(c.g, 0.01))),
    ),
    body = mix(mix(green, flower, B.w).mul(D.x), C.rgb, C.w),
    timber = vec3(0.4, 0.25, 0.13).mul(smoothstep(0, 0.1, D.w.fract()).mul(0.6).add(0.4)),
    boxed = mix(body, timber, D.z);
  return plantSnow(boxed, D.y);
};

export const shrubSkin = (leaves: THREE.Texture): { skin: THREE.NodeMaterial; alpha: F } => {
  Object.assign(leaves, { isArrayTexture: true });
  const v = vertex(),
    { c, alpha } = picture(leaves, v),
    colour = dyed(v, c as unknown as Node<"vec4">),
    m = new Leaf({ side: THREE.DoubleSide, roughness: 0.95, specularIntensity: 0.12, alphaTest: 0.4 });
  m.colorNode = vec4(colour, alpha);
  m.normalNode = normalView.mul(faceDirection);
  m.thicknessColorNode = colour.mul(vec3(1.3, 1.35, 0.7)) as never;
  Object.assign(m, {
    thicknessDistortionNode: float(0.25),
    thicknessAmbientNode: float(0.1),
    thicknessAttenuationNode: float(0.5),
    thicknessPowerNode: float(3),
    thicknessScaleNode: float(0.7),
  });
  m.alphaToCoverage = true;
  shapes.place(m, shapes.shrub());
  return { skin: m, alpha };
};

export const unseen = (): THREE.NodeMaterial => {
  const m = new THREE.MeshBasicNodeMaterial();
  shapes.place(m, shapes.shrub());
  return m;
};
