import type { Texture } from "three";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { dFdx, dFdy, float, int, mix, smoothstep, texture, uniform, vec2, vec3 } from "three/tsl";
import { evenly, picture, scan } from "../gpu/sets.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
export interface Plans {
  plans: { value: Texture };
  lands: { value: Texture };
  uWin: { value: THREE.Vector3[] };
}
export interface Tilled {
  colour: V3;
  road: F;
  walk: F;
  water: F;
  wood: F;
  green: F;
  known: F;
}
const CROPS = [
  [0.082, 0.128, 0.04],
  [0.172, 0.192, 0.074],
  [0.215, 0.18, 0.09],
];
const mean = (all: readonly number[]): V3 => vec3(...(all as [number, number, number])) as unknown as V3;
const laidOf = ({ plans, lands, uWin }: Plans, p: V2) => {
  const wins = uWin.value.map((w) => uniform(w)),
    fine = vec2(dFdx(p).length(), dFdy(p).length()).length().mul(0.6).add(0.06),
    at = (k: number): V2 => p.sub(wins[k].xy).div(wins[k].z.mul(2)).add(0.5) as unknown as V2,
    within = wins.map((w) => {
      const a = p.sub(w.xy).abs();
      return smoothstep(0.86, 0.96, a.x.max(a.y).div(w.z)).oneMinus();
    }),
    joined = (of: (k: number) => V4): V4 => mix(mix(of(2), of(1), within[1]), of(0), within[0]) as unknown as V4;
  return {
    known: within[2] as unknown as F,
    hard: joined((k) => {
      const s = fine.min(wins[k].z.div(260)),
        apart = texture(plans.value, at(k)).depth(int(k)).sub(0.5).mul(wins[k].z.div(128));
      return smoothstep(s.negate(), s, apart) as unknown as V4;
    }),
    soil: joined((k) => texture(lands.value, at(k)).depth(int(k)) as unknown as V4),
  };
};
export const tilled = (from: Plans, p: V2): Tilled => {
  const { hard, soil, known } = laidOf(from, p),
    lawn = picture("lawn-c", true),
    tar = scan("asphalt"),
    grey = (metres: number): F => evenly(texture(lawn, p.div(metres)).rgb).div(0.62) as unknown as F,
    blades = grey(1.7),
    patches = grey(190),
    road = hard.r,
    walk = hard.g.mul(road.oneMinus()),
    loose = hard.b.mul(road.oneMinus()).mul(walk.oneMinus()),
    water = hard.a.mul(road.oneMinus()).mul(walk.oneMinus()).mul(loose.oneMinus()),
    wood = smoothstep(0.8, 0.97, soil.r),
    plot = p.x
      .mul(0.84)
      .add(p.y.mul(0.54))
      .div(330)
      .floor()
      .add(p.y.mul(0.84).sub(p.x.mul(0.54)).div(210).floor().mul(2)),
    crop = plot.mod(3),
    field = mix(
      mix(vec3(...(CROPS[0] as [number, number, number])), mean(CROPS[1]), crop.greaterThan(0.5).select(1, 0)),
      mean(CROPS[2]),
      crop.greaterThan(1.5).select(1, 0),
    ),
    sod = mix(vec3(0.07, 0.1, 0.028), vec3(0.105, 0.13, 0.045), patches.clamp(0, 1)),
    rough = mix(vec3(0.09, 0.115, 0.04), vec3(0.15, 0.15, 0.065), patches.clamp(0, 1)),
    bare = vec3(0.24, 0.222, 0.19),
    much = soil.g.add(soil.b).add(soil.a),
    open = sod
      .mul(much.clamp(0, 1).oneMinus())
      .add(
        field
          .mul(soil.g)
          .add(rough.mul(soil.b))
          .add(bare.mul(soil.a))
          .mul(much.clamp(0, 1).div(much.max(0.001))),
      )
      .mul(mix(float(1), blades, 0.6)),
    soft = mix(open, vec3(0.036, 0.052, 0.018), wood),
    grain = texture(tar.c, p.div(3)).rgb.div(mean(tar.mean)),
    dusty = mix(soft, vec3(0.27, 0.236, 0.185).mul(grain), loose),
    paved = mix(dusty, vec3(0.29, 0.283, 0.268).mul(mix(vec3(1), grain, 0.3)), walk);
  return {
    colour: mix(paved, vec3(0.115, 0.113, 0.108).mul(grain), road) as unknown as V3,
    road: road as unknown as F,
    walk: walk as unknown as F,
    water: water as unknown as F,
    wood: wood as unknown as F,
    green: soil.a.oneMinus().mul(road.max(walk).max(loose).oneMinus()) as unknown as F,
    known,
  };
};
