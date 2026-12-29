import type { Node } from "three/webgpu";
import {
  abs,
  bumpMap,
  float,
  mix,
  normalView,
  positionView,
  positionViewDirection,
  smoothstep,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { chanceNode } from "../core/chance.ts";
import type { Placed } from "../draw/blocks/surface.ts";
import type { World } from "../draw/blocks/weather.ts";
import RULES from "./coachwork.json" with { type: "json" };

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const DUST = vec3(0.19, 0.17, 0.145);
const near = ([from, to]: number[]): F => smoothstep(from, to, positionView.z.negate()).oneMinus() as unknown as F;
const flatOn = ({ at, up }: Placed): V2 => {
  const way = abs(up);
  return way.y
    .greaterThan(way.x.max(way.z))
    .select(at.xz, way.x.greaterThan(way.z).select(at.zy, at.xy)) as unknown as V2;
};
const beads = (on: V2): F => {
  const cell = on.div(RULES.drops.wide),
    chance = chanceNode(cell.floor()),
    size = chance.mul(0.3).add(0.08),
    spot = vec2(chance.mul(13.7).fract(), chance.mul(29.3).fract()).mul(0.4).add(0.3),
    off = cell.fract().sub(spot).length().div(size);
  return off.mul(off).oneMinus().max(0).sqrt().mul(size) as unknown as F;
};
export const coachwork = (
  world: World,
  { colour, rough, body, panel }: { colour: V3; rough: F; body: F; panel: Placed },
): { colour: V3; rough: F; coat: F; coatNormal: V3 } => {
  const { flop, flake, dirt, drops } = RULES,
    on = flatOn(panel),
    facing = normalView.dot(positionViewDirection).clamp(0, 1),
    glint = chanceNode(on.div(flake.wide).floor())
      .sub(0.5)
      .mul(flake.much)
      .mul(near(flake.fades))
      .mul(facing)
      .mul(
        colour
          .dot(vec3(1 / 3))
          .mul(2)
          .oneMinus()
          .max(0),
      ),
    painted = colour.mul(mix(flop[0], flop[1], facing).add(glint)),
    splash = texture(world.noise, on.div(vec2(1.9, 1.1))).g,
    low = smoothstep(dirt.foot, dirt.top, panel.at.y.add(splash.sub(0.5).mul(0.7))).oneMinus(),
    soiled = low.mul(dirt.much).mul(body),
    wet = world.wet ?? (float(0) as unknown as F),
    bead = beads(on).mul(near(drops.fades)).mul(wet);
  return {
    colour: mix(mix(colour, painted, body), DUST, soiled) as unknown as V3,
    rough: rough.add(soiled.mul(dirt.rough)) as unknown as F,
    coat: soiled.mul(wet.mul(0.7).oneMinus()).oneMinus() as unknown as F,
    coatNormal: bumpMap(bead, float(drops.high)) as unknown as V3,
  };
};
