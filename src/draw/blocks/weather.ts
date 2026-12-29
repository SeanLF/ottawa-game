import type { Season } from "../../core/calendar.ts";
import { chanceNode } from "../../core/chance.ts";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  bumpMap,
  float,
  mix,
  normalWorldGeometry,
  positionWorld,
  reference,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { now } from "./now.ts";
import { lieOf, type Lies } from "../../contracts/surfaces.ts";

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
  cleared?: () => { bare: F; fresh: F };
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
export const spots = (noise: THREE.Texture, metres: number, at: Node<"vec2"> = positionWorld.xz) =>
  texture(noise, at.div(metres));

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
      0.44,
      0.68,
      low.add(
        float(0.5)
          .sub(on.high ?? 0.5)
          .mul(0.14),
      ),
    ).mul(level),
    much = wet.mul(snow.oneMinus()),
    flat = smoothstep(0.55, 0.95, up),
    still = pool.mul(much) as unknown as F,
    waves = open && rain ? (ringsOn(0.34, 0).add(ringsOn(0.68, 1)).mul(rain).mul(level) as unknown as F) : NONE;
  return {
    colour: colour.mul(much.mul(flat.mul(0.3).add(pool.mul(0.25)).add(0.18)).oneMinus()),
    rough: mix(rough, mix(rough.mul(0.35), float(0.07), pool), much.mul(flat.mul(0.75).add(0.25))) as unknown as F,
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
  const { snow, source, swept, wet, freeze } = lieOf(on.as),
    climate = {
      ...world,
      snow: source === "fresh" ? world.snow : undefined,
      wet: wet === "rings" || wet === "pools" || wet === "submerged" ? world.wet : undefined,
      ice: freeze === "glaze" ? world.ice : undefined,
    },
    { bare, fresh } = (swept ? world.cleared?.() : null) ?? { bare: NONE, fresh: NONE },
    share = (on.share ?? float(snow)).mul(bare.oneMinus()) as unknown as F,
    top = covered(climate, on, share, wet === "rings");
  if (!swept) return top;
  const slush = fresh.mul(world.snow ?? 0);
  return {
    colour: top.colour.mul(mix(1, 0.55, slush)),
    rough: mix(top.rough, 0.3, slush.mul(0.7)) as unknown as F,
    normal: top.normal,
  };
};

type Ramped = { [K in Lies]: ReturnType<typeof lieOf<K>> extends { ramp: number[] } ? K : never }[Lies];
export const snowCover = (kind: Ramped, amount: F): F => {
  const [from, to] = lieOf(kind).ramp;
  return smoothstep(from, to, amount) as F;
};

type Frosted = "chalk" | "far-land" | "water";
export const frostCover = (kind: Frosted, season: F): F => {
  const [from, to] = lieOf(kind).frost;
  return smoothstep(from, to, season) as F;
};

export const freshSnow = (season: F): F => season.add(now.fresh.mul(0.35)).min(1) as F;

export const roofCover = (season: F): { tint: F; depth: F } => ({
  tint: snowCover("far-roof", season).mul(lieOf("far-roof").snow),
  depth: snowCover("far-roof", season),
});

export const plantCover = (kind: "shrub" | "low-plant", season: F, exposed: F): F => {
  const mask = snowCover(kind, exposed),
    amount = lieOf(kind).snow;
  return (kind === "shrub" ? season.mul(mask).mul(amount) : season.mul(amount).mul(mask)) as F;
};

export const treeCover = (season: F, crown: F, evergreen: Node<"bool">): F => {
  const tree = lieOf("far-tree");
  return season.mul(snowCover("far-tree", crown)).mul(evergreen.select(float(tree.evergreen), float(tree.snow))) as F;
};

export const plantSnow = (colour: V3, amount: F): V3 => mix(colour, vec3(0.6, 0.65, 0.72), amount) as V3;

export const farLandCover = (season: F, wood: F, hard: F): F => {
  const land = lieOf("far-land");
  return snowCover("far-land", season).mul(mix(mix(land.snow, land.wood, wood), land.hard, hard)) as F;
};

export const chalkFade = (season: F): F => {
  const [from, to] = lieOf("chalk").fade;
  return smoothstep(from, to, season).oneMinus() as F;
};

export const markingBare = (snow = NONE): F => snowCover("marking", snow).mul(lieOf("marking").snow).oneMinus() as F;

export const partGrassBare = (season: F): F => float(lieOf("part-grass").snow).sub(season.clamp(0, 1)) as F;

export const fountainWet = (
  on: Pick<Seen, "colour" | "rough">,
  basin: F,
  season: F,
): Pick<Seen, "colour" | "rough"> => {
  const { dark, rough } = lieOf("fountain"),
    under = basin.mul(season.oneMinus());
  return {
    colour: on.colour.mul(mix(float(1), float(dark), under)),
    rough: mix(on.rough, float(rough), under) as F,
  };
};

export const brollySheen = (cloth: F, wet: { value: number }): F =>
  cloth.mul(reference("value", "float", wet)).mul(lieOf("brolly").shine) as F;

export const plantVisible = (season: F): F => {
  const [from, to] = lieOf("low-plant").fade;
  return smoothstep(from, to, season).oneMinus() as F;
};

export const logFrozen = (): F => step(lieOf("ice").freezeAt, now.snow) as F;

export const bankSnow = (): F => snowCover("snow-bank", now.snow);
export const hideSnowProp = (season: F): F => step(season, lieOf("snow-prop").appearAt) as F;

export const waterFreeze = (season: F): { colour: V3; rough: F } => {
  const { dryRough, frozenRough } = lieOf("water");
  return {
    colour: mix(vec3(0.018, 0.03, 0.026), vec3(0.6, 0.66, 0.7), frostCover("water", season)) as V3,
    rough: mix(float(dryRough), float(frozenRough), season) as F,
  };
};

export const skatingFlag = (): Node<"bool"> => now.snow.greaterThan(lieOf("ice").freezeAt - 0.001);

export const winterLoad = (season: () => Season): F =>
  uniform(0).onRenderUpdate(() => Number(season() === lieOf("truck-load").season));

export const loadSnow = (base: V3, tag: F, grain: F, winter: F, stock: { tag: number; tint: THREE.Color }): V3 => {
  const { grain: scale, shade } = lieOf("truck-load"),
    { r, g, b } = stock.tint,
    snow = vec3(r, g, b).mul(grain.mul(scale).add(shade)),
    cover = step(tag.sub(stock.tag / 255).abs(), 0.001).mul(winter);
  return mix(base, snow, cover) as V3;
};
