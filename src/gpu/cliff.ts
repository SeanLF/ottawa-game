import type { Node } from "three/webgpu";
import {
  cameraViewMatrix,
  float,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import rules from "../city/slope.json" with { type: "json" };
import { spots } from "./sets.ts";
import { chanceNode } from "../core/chance.ts";
import type { World } from "./weather.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const up = (degrees: number): number => Math.cos((degrees * Math.PI) / 180),
  JOINT = 1.9;
export const cliff = ({ noise }: World, drop: F): { share: F; colour: V3; lean: V3 } => {
  const n = normalWorldGeometry,
    side = vec2(n.z, n.x.negate()).div(max(n.xz.length(), 0.05)),
    at = vec2(positionWorld.xz.dot(side), positionWorld.y),
    broad = spots(noise, 11, at),
    small = spots(noise, 2.3, at),
    share = smoothstep(up(rules.rock[0]), up(rules.rock[1]), n.y.add(broad.g.sub(0.5).mul(0.14))).mul(
      smoothstep(rules.tall[0], rules.tall[1], drop),
    ),
    level = at.y.div(rules.seam).add(broad.r.mul(0.9)),
    row = level.floor(),
    within = level.fract(),
    post = at.x
      .div(JOINT)
      .add(chanceNode(vec2(row, 3)).mul(7))
      .add(small.g.sub(0.5).mul(0.25)),
    gap = post.fract().sub(0.5).abs(),
    soft = max(level.fwidth(), post.fwidth()),
    near = smoothstep(0.9, 0.3, soft),
    under = smoothstep(0.16, 0, within)
      .add(smoothstep(0.47, 0.5, gap).mul(0.7))
      .clamp(0, 1)
      .mul(near),
    each = chanceNode(vec2(row, post.floor())),
    bed = chanceNode(vec2(at.y.div(rules.bed).add(broad.r).floor(), 11)),
    lime = mix(
      vec3(0.17, 0.158, 0.135),
      vec3(0.36, 0.34, 0.29),
      each.mul(0.3).add(bed.mul(0.25)).add(small.r.mul(0.45)),
    ),
    moss = smoothstep(0.55, 0.75, small.a.mul(0.6).add(broad.a.mul(0.5))).mul(0.55),
    colour = mix(lime.mul(under.mul(0.62).oneMinus()), vec3(0.075, 0.095, 0.035), moss),
    tilt = vec3(side.x.mul(small.r.sub(0.5)), within.sub(0.55).mul(near).mul(0.9), side.y.mul(small.r.sub(0.5)));
  return {
    share: share as unknown as F,
    colour: colour as unknown as V3,
    lean: cameraViewMatrix.mul(vec4(tilt.mul(0.8), float(0))).xyz as unknown as V3,
  };
};
