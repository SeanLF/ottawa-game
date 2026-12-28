import { chanceNode } from "../core/chance.ts";
import type { Node } from "three/webgpu";
import { float, max, min, mix, positionWorld, smoothstep, step, texture, uv, vec2, vec3 } from "three/tsl";
import { evenly, scan } from "./sets.ts";
import { spots, type World } from "../draw/blocks/weather.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

const LONG = 1.5,
  ROW = 1.6,
  JOINT = 0.005,
  BEHIND = 0.165,
  CONCRETE = vec3(0.205, 0.2, 0.19);

export const slabbed = ({ noise }: World, from: V2 = uv()): { stone: V3; form: { r: F; g: F; b: F } } => {
  const along = from.x,
    narrow = step(from.y, 0),
    across = mix(from.y, from.y.negate().sub(1), narrow),
    at = vec2(along.div(LONG), across.div(ROW)),
    cell = at.floor().mul(vec2(1, narrow.oneMinus())),
    soft = along.fwidth().add(across.fwidth()).add(0.002),
    far = smoothstep(0.3, 0.06, soft),
    toAcross = at.x.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(LONG),
    toAlong = mix(at.y.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(ROW), float(9), narrow),
    near = min(toAcross, toAlong),
    joint = smoothstep(JOINT, soft.add(JOINT), near).oneMinus().mul(far),
    behind = smoothstep(0.012, soft.add(0.012), across.sub(BEHIND).abs()).oneMinus().mul(far),
    one = chanceNode(cell),
    two = chanceNode(cell.add(vec2(37, 11))),
    xz = positionWorld.xz,
    grain = scan("render"),
    mean = evenly(vec3(...(grain.mean as [number, number, number]))),
    pebbles = evenly(texture(grain.c, xz.div(0.7)).rgb).div(mean),
    stain = spots(noise, 5, xz).r.sub(0.5).mul(0.3).add(1),
    wander = spots(noise, 0.7, xz).g.sub(0.5),
    weed = joint.mul(step(0.93, two)).mul(smoothstep(0.42, 0.62, spots(noise, 0.9, xz).a)),
    patch = step(0.985, chanceNode(cell.add(vec2(5, 71)))).mul(
      smoothstep(
        0.22,
        0.28,
        max(at.x.fract().sub(0.5).abs(), at.y.fract().sub(0.5).abs()).add(wander.mul(0.2)),
      ).oneMinus(),
    );
  const poured = CONCRETE.mul(mix(1, pebbles, 0.45))
      .mul(one.mul(0.16).add(0.92))
      .mul(stain)
      .mul(joint.mul(0.42).oneMinus())
      .mul(behind.mul(0.5).oneMinus()),
    patched = mix(poured, vec3(0.07, 0.068, 0.064).mul(pebbles), patch),
    stone = mix(patched, vec3(0.085, 0.11, 0.035), weed) as unknown as V3;
  return { stone, form: { r: float(0.95), g: float(0.85), b: float(0.5) } };
};
