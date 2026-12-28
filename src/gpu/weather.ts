import { chanceNode } from "../core/chance.ts";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { bumpMap, float, mix, normalWorldGeometry, positionWorld, sin, smoothstep, step, vec2, vec3 } from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { cleared } from "../winter/cleared.ts";
import { lieOf, type Lies } from "../contracts/surfaces.ts";
import { spots } from "./sets.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
export interface World {
  noise: THREE.Texture;
  land: { map: THREE.Texture; x: number; z: number; wide: number } | null;
  night: F;
  snow?: F;
  wet?: F;
  ice?: F;
  rain?: F;
  old?: () => F;
}
interface Seen {
  colour: V3;
  rough: F;
  normal: V3;
}
interface Under extends Seen {
  as: Lies;
  share?: F;
  high?: F;
}
export type { Lies };
const WHITE = vec3(0.8, 0.835, 0.88),
  NONE = float(0) as unknown as F,
  RING = 0.42;
const bumped = (height: F, much: number): V3 => bumpMap(height, float(much)) as unknown as V3;
const ringsOn = (wide: number, late: number): F => {
  const at = positionWorld.xz.div(wide).add(late * 7.3),
    cell = at.floor(),
    chance = chanceNode(cell),
    age = now.time.mul(1.3).add(chance.mul(9)).fract(),
    spot = vec2(chance, chance.mul(17.3).fract()).mul(0.4).add(0.3),
    off = at.fract().sub(spot).length().sub(age.mul(RING));
  return sin(off.mul(55))
    .mul(smoothstep(0, 0.09, off.abs()).oneMinus())
    .mul(age.oneMinus()) as unknown as F;
};
const rained = ({ noise, wet, rain }: World, on: Under, snow: F, up: F, open: boolean): Seen => {
  const { colour, rough, normal } = on;
  if (!wet) return on;
  const at = positionWorld.xz,
    level = step(0.985, up),
    low = spots(noise, 17, at)
      .g.mul(0.65)
      .add(spots(noise, 4, at).r.mul(0.35)),
    pool = smoothstep(
      0.52,
      0.78,
      low.add(
        float(0.5)
          .sub(on.high ?? 0.5)
          .mul(0.14),
      ),
    ).mul(level),
    much = wet.mul(snow.oneMinus()),
    flat = smoothstep(0.55, 0.95, up),
    still = pool.mul(much) as unknown as F,
    waves = open && rain ? (ringsOn(0.34, 0).add(ringsOn(0.52, 1)).mul(rain).mul(level) as unknown as F) : NONE;
  return {
    colour: colour.mul(much.mul(flat.mul(0.3).add(pool.mul(0.25)).add(0.18)).oneMinus()),
    rough: mix(rough, mix(rough.mul(0.5), float(0.12), pool), much.mul(flat.mul(0.75).add(0.25))) as unknown as F,
    normal: mix(normal, bumped(waves, 0.05), still.mul(0.9)).normalize() as unknown as V3,
  };
};
const snowed = ({ noise, snow }: World, share: F | number, high: F, on: Seen, up: F): Seen => {
  if (!snow) return on;
  const at = positionWorld.xz,
    fine = spots(noise, 0.9, at).a,
    drift = spots(noise, 13, at)
      .g.mul(0.6)
      .add(spots(noise, 2.6, at).a.mul(0.4)),
    deep = snow
      .mul(1.3)
      .min(1)
      .mul(share)
      .sub(drift.mul(0.5).add(high.mul(0.26)).add(fine.mul(0.08)).add(0.06)),
    holds = smoothstep(0.45, 0.8, up),
    lies = smoothstep(0, 0.09, deep).mul(holds) as unknown as F,
    dust = smoothstep(-0.22, 0.02, deep)
      .mul(smoothstep(0.05, 0.3, snow))
      .mul(holds)
      .mul(0.38),
    soft = WHITE.mul(spots(noise, 5, at).r.mul(0.12).add(0.92)),
    heaped = bumped(drift.mul(0.7).add(fine.mul(0.3)) as unknown as F, 0.55);
  return {
    colour: mix(on.colour, soft, lies.max(dust)),
    rough: mix(on.rough, float(0.88), lies.max(dust)),
    normal: mix(on.normal, heaped, lies.mul(0.85)).normalize() as unknown as V3,
  };
};
const frozen = ({ noise, ice, snow }: World, on: Seen, up: F): Seen => {
  if (!ice) return on;
  const at = positionWorld.xz,
    cloudy = spots(noise, 3.1, at).r,
    flat = smoothstep(0.3, 0.9, up),
    lies = ice.mul(flat.mul(0.6).add(0.4)) as unknown as F,
    crust = smoothstep(0.3, 0.6, on.colour.y).mul(snow ?? NONE),
    glass = bumped(spots(noise, 1.7, at).a as unknown as F, 0.16);
  return {
    colour: on.colour.mul(lies.mul(mix(0.42, 0.1, crust)).oneMinus()),
    rough: mix(on.rough, cloudy.mul(0.12).add(0.04).add(crust.mul(0.1)), lies.mul(0.95)) as unknown as F,
    normal: mix(on.normal, glass, lies.mul(flat).mul(0.8)).normalize() as unknown as V3,
  };
};
const covered = (world: World, on: Under, share: F, open: boolean): Seen => {
  const up = normalWorldGeometry.y as unknown as F,
    wet = rained(world, on, world.snow ?? NONE, up, open);
  return frozen(world, snowed(world, share, on.high ?? (float(0.5) as unknown as F), wet, up), up);
};
export const lying = (world: World, on: Under): Seen => {
  const { snow, swept, rain: open } = lieOf(on.as),
    { bare, fresh } = swept ? cleared() : { bare: NONE, fresh: NONE },
    share = (on.share ?? float(snow)).mul(bare.oneMinus()) as unknown as F,
    top = covered(world, on, share, open);
  if (!swept) return top;
  const slush = fresh.mul(world.snow ?? 0);
  return {
    colour: top.colour.mul(mix(1, 0.55, slush)),
    rough: mix(top.rough, 0.3, slush.mul(0.7)) as unknown as F,
    normal: top.normal,
  };
};
