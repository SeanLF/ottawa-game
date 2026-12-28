import type { Node } from "three/webgpu";
import { float, max, min, mix, positionWorld, smoothstep, step, texture, uv, vec2, vec3 } from "three/tsl";
import { NARROW } from "../paving/along.ts";
import { evenly, scan, spots } from "./sets.ts";
import * as shapes from "./shapes";
import type { World } from "./weather.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;

const LONG = 1.5,
  ROW = 1.6,
  JOINT = 0.005,
  BEHIND = 0.165,
  CONCRETE = vec3(0.305, 0.29, 0.262);

export const slabbed = ({ noise }: World): { stone: V3; form: { r: F; g: F; b: F } } => {
  const along = uv().x,
    narrow = step(NARROW / 2, uv().y),
    across = uv().y.sub(narrow.mul(NARROW)),
    at = vec2(along.div(LONG), across.div(ROW)),
    cell = at.floor().mul(vec2(1, narrow.oneMinus())),
    soft = along.fwidth().add(across.fwidth()).add(0.002),
    far = smoothstep(0.3, 0.06, soft),
    toAcross = at.x.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(LONG),
    toAlong = mix(at.y.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(ROW), float(9), narrow),
    near = min(toAcross, toAlong),
    joint = smoothstep(JOINT, soft.add(JOINT), near).oneMinus().mul(far),
    behind = smoothstep(0.012, soft.add(0.012), across.sub(BEHIND).abs()).oneMinus().mul(far),
    one = shapes.chance(cell),
    two = shapes.chance(cell.add(vec2(37, 11))),
    xz = positionWorld.xz,
    grain = scan("asphalt"),
    mean = evenly(vec3(...(grain.mean as [number, number, number]))),
    pebbles = evenly(texture(grain.c, xz.div(0.7)).rgb).div(mean),
    stain = spots(noise, 5, xz).r.sub(0.5).mul(0.3).add(1),
    wander = spots(noise, 0.7, xz).g.sub(0.5),
    slant = at.x
      .fract()
      .sub(0.5)
      .mul(LONG)
      .add(across.sub(cell.y.add(0.5).mul(ROW)).mul(two.sub(0.5)))
      .add(wander.mul(0.35)),
    crack = smoothstep(0.004, soft.add(0.004), slant.abs()).oneMinus().mul(step(0.93, one)).mul(far),
    weed = joint.mul(step(0.93, two)).mul(smoothstep(0.42, 0.62, spots(noise, 0.9, xz).a)),
    patch = step(0.985, shapes.chance(cell.add(vec2(5, 71)))).mul(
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
      .mul(crack.mul(0.45).oneMinus())
      .mul(behind.mul(0.5).oneMinus()),
    patched = mix(poured, vec3(0.07, 0.068, 0.064).mul(pebbles), patch),
    stone = mix(patched, vec3(0.085, 0.11, 0.035), weed) as unknown as V3;
  return { stone, form: { r: float(0.95), g: float(0.85), b: float(0.5) } };
};
