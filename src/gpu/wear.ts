import type { Node } from "three/webgpu";
import {
  abs,
  float,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import type { World } from "../draw/blocks/weather.ts";
import WEAR from "./wear.json" with { type: "json" };

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type F = Node<"float">;
const SOIL = vec3(0.16, 0.135, 0.105);
export const across = (): V2 => {
  const n = normalWorldGeometry,
    flat = abs(n.y).greaterThan(0.75),
    side = vec2(n.z, n.x.negate()).normalize();
  return flat.select(positionWorld.xz, vec2(positionWorld.xz.dot(side), positionWorld.y));
};
const riseOver = ({ land }: World): F =>
  land
    ? positionWorld.y.sub(
        texture(land.map, positionWorld.xz.sub(vec2(land.x, land.z)).div(land.wide)).level(float(0)).r,
      )
    : float(9);
export interface Ledges {
  eave: F;
  sill: F;
}
const dripped = ({ eave, sill }: Ledges): F => {
  const fades = (below: F, reach: number): F => step(0, below).mul(smoothstep(0, reach, below).oneMinus());
  return max(fades(eave, WEAR.under.eave), fades(sill, WEAR.under.sill));
};
export const weathered = (
  world: World,
  colour: V3,
  dirt: number | F,
  foot = true,
  ledges: Ledges | null = null,
): { colour: V3; rough: F } => {
  const at = across(),
    seen = (wide: number, high = wide) => texture(world.noise, at.div(vec2(wide, high))),
    wall = smoothstep(0.72, 0.8, abs(normalWorldGeometry.y)).oneMinus(),
    age = seen(WEAR.broad),
    runs = seen(WEAR.runs[0], WEAR.runs[1]).r.sub(0.5).mul(wall),
    grain = seen(WEAR.fine).a.sub(0.5),
    low = foot
      ? smoothstep(0.05, 0.6, age.g.mul(1.6).add(0.2).add(runs).sub(riseOver(world)))
          .mul(WEAR.foot)
          .mul(dirt)
      : float(0),
    worn = age.r
      .sub(0.5)
      .mul(WEAR.stain)
      .add(grain.mul(WEAR.grain))
      .add(ledges ? dripped(ledges).mul(runs.mul(WEAR.streak).sub(WEAR.under.dark)) : float(0))
      .mul(dirt),
    kept = worn.add(1).clamp(0.45, 1.25);
  return {
    colour: mix(colour.mul(kept), SOIL.mul(0.7), low) as unknown as V3,
    rough: low.mul(0.12).sub(worn.mul(0.25)) as unknown as F,
  };
};
