import type { Node } from "three/webgpu";
import { min, mix, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { evenly, type Scan, spots } from "./sets.ts";
import * as shapes from "./shapes";
import type { World } from "./weather.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

const SLAB = 1.5,
  JOINT = 0.006,
  TURN = -0.532,
  CONCRETE = vec3(0.29, 0.283, 0.268);
export const poured = (grain: Scan, { noise }: World, xz: V2): V3 => {
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)],
    at = vec2(xz.x.mul(c).sub(xz.y.mul(s)), xz.x.mul(s).add(xz.y.mul(c))).div(SLAB),
    cell = at.fract().sub(0.5).abs().oneMinus().sub(0.5),
    soft = at.fwidth().length().add(0.002),
    line = smoothstep(JOINT, soft.add(JOINT), min(cell.x, cell.y))
      .oneMinus()
      .mul(smoothstep(0.4, 0.08, soft)),
    speck = evenly(texture(grain.c, xz.div(1.1)).rgb).div(evenly(vec3(...(grain.mean as [number, number, number])))),
    each = shapes.chance(at.floor()).mul(0.14).add(0.93),
    stain = spots(noise, 5, xz).r.sub(0.5).mul(0.35).add(1);
  return CONCRETE.mul(mix(1, speck, 0.3))
    .mul(each)
    .mul(stain)
    .mul(line.mul(0.5).oneMinus()) as unknown as V3;
};
