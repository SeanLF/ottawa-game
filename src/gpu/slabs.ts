import { chanceNode } from "../core/chance.ts";
import type { Node } from "three/webgpu";
import { float, max, min, mix, step, smoothstep, vec2, vec3 } from "three/tsl";
import { evenly } from "./sets.ts";
import { spots, type World } from "../draw/blocks/weather.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

const joints = (from: V2, long: number, across: number, gap: number, tool: number) => {
  const at = vec2(from.x.div(long), from.y.div(across)),
    soft = at.x.fwidth().mul(long).add(at.y.fwidth().mul(across)).add(0.002),
    far = smoothstep(0.06, 0.3, soft).oneMinus(),
    edgeX = at.x.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(long),
    edgeY = at.y.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(across),
    near = min(edgeX, edgeY),
    joint = smoothstep(gap, soft.add(gap), near).oneMinus().mul(far),
    tooled =
      tool > 0
        ? smoothstep(0.012, soft.add(0.012), at.y.fract().mul(across).sub(tool).abs())
            .oneMinus()
            .mul(far)
            .mul(joint.oneMinus())
        : float(0);
  return { at, cell: at.floor(), joint: max(joint, tooled), far };
};

const wear = (noise: World["noise"], cell: V2, at: V2, saltMuch: number) => {
  const one = chanceNode(cell),
    two = chanceNode(cell.add(vec2(37, 11))),
    salt = smoothstep(0.55, 0.8, spots(noise, 2.7, at).r).mul(saltMuch),
    stain = spots(noise, 5.5, at).g.sub(0.5).mul(0.24).add(1),
    crack = smoothstep(0.0, 0.024, spots(noise, 3.4, at).b.sub(0.5).abs())
      .oneMinus()
      .mul(0.22),
    age = one.mul(0.16).add(0.92),
    patch = step(0.985, chanceNode(cell.add(vec2(5, 71)))).mul(
      smoothstep(0.22, 0.28, max(at.x.fract().sub(0.5).abs(), at.y.fract().sub(0.5).abs())).oneMinus(),
    );
  return { age, salt, stain, crack, patch, two };
};

export const slabbed = ({ noise }: World, grain: V3, from: V2): { stone: V3; form: { r: F; g: F; b: F } } => {
  const LONG = 1.5,
    ROW = 1.5,
    CONCRETE = vec3(0.18, 0.176, 0.168),
    { at, cell, joint } = joints(from, LONG, ROW, 0.005, 0.165),
    { age, salt, stain, crack, patch, two } = wear(noise, cell, from, 0.12),
    pebbles = evenly(grain),
    weed = joint.mul(step(0.93, two)).mul(smoothstep(0.42, 0.62, spots(noise, 0.9, from).a)),
    poured = CONCRETE.mul(mix(1, pebbles, 0.45))
      .mul(age)
      .mul(stain)
      .mul(crack.oneMinus().mul(0.4).add(0.6))
      .mul(joint.mul(0.42).oneMinus()),
    patched = mix(poured, vec3(0.07, 0.068, 0.064).mul(pebbles), patch),
    stone = mix(patched, vec3(0.085, 0.11, 0.035), weed) as unknown as V3;
  void at;
  return {
    stone,
    form: {
      r: float(0.95).sub(crack.mul(0.3)),
      g: float(0.85).add(salt.mul(0.25)).add(crack.mul(0.3)).clamp(0.25, 1),
      b: float(0.5),
    },
  };
};

export const setted = ({ noise }: World, grain: V3, from: V2): { stone: V3; form: { r: F; g: F; b: F } } => {
  const WIDE = 0.6,
    HIGH = 0.3,
    TINT = vec3(0.37, 0.36, 0.34),
    { cell, joint } = joints(from, WIDE, HIGH, 0.004, 0),
    { age, salt, stain, crack } = wear(noise, cell, from, 0.1),
    pebbles = evenly(grain),
    stone = TINT.mul(mix(1, pebbles, 0.5))
      .mul(age)
      .mul(stain)
      .mul(crack.oneMinus().mul(0.5).add(0.5))
      .mul(joint.mul(0.45).oneMinus()) as unknown as V3;
  return {
    stone,
    form: {
      r: float(0.9).sub(crack.mul(0.25)),
      g: float(0.8).add(salt.mul(0.25)).add(crack.mul(0.3)).clamp(0.25, 1),
      b: mix(0.25, 0.5, pebbles) as unknown as F,
    },
  };
};
