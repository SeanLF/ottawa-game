import {
  attribute,
  float,
  fwidth,
  max,
  mix,
  normalMap,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { named } from "../draw/blocks/named.ts";
import { Stuff } from "./light.ts";
import { floors } from "./floors.ts";
import { todayOnly } from "../draw/blocks/dream.ts";
import { lying, spots, type World } from "../draw/blocks/weather.ts";
import { chanceNode } from "../core/chance.ts";
import { oldHere } from "./years.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const GAP = 36;
const line = (wide: number, at: F, soft: F): F =>
  smoothstep(float(wide), soft.add(wide), at).oneMinus() as unknown as F;
const cycle = (across: F, along: F, soft: F): F => {
  const x = across.abs(),
    y = along.mul(0.55),
    wheel = line(0.03, vec2(x.sub(0.27), y).length().sub(0.17).abs() as unknown as F, soft),
    frame = line(0.03, y.sub(0.02).sub(float(0.24).sub(x).mul(0.8)).abs() as unknown as F, soft).mul(step(x, 0.27)),
    tip = along.sub(1.5).add(x.mul(0.8)).abs(),
    arrow = step(tip, 0.13).mul(step(x, 0.42));
  return max(wheel.max(frame).mul(step(along.abs(), 0.9)), arrow) as unknown as F;
};
export const laneSkin = (world: World): Stuff => {
  const { cycle: laying, share } = floors,
    tarred = share.oneMinus(),
    way = varying(attribute<"vec4">("way", "vec4")),
    half = way.y,
    across = way.x.mul(half) as unknown as F,
    along = way.z as unknown as F,
    soft = fwidth(across).add(0.004) as unknown as F,
    rim = half.sub(across.abs()) as unknown as F,
    code = way.w.add(0.01).mod(4),
    own = step(0.9, code.mod(2)),
    cross = step(1.9, code.add(0.49).sub(own)),
    both = own.mul(step(way.w.mod(16), 7.5)),
    shared = both.greaterThan(0.5),
    middle = shared.select(across.abs().sub(half.mul(0.5)), across),
    ahead = along.mod(GAP).sub(GAP / 2),
    facing = shared.and(across.lessThan(0)).select(ahead.negate(), ahead),
    plain = cross.oneMinus(),
    sign = cycle(middle as unknown as F, facing as unknown as F, soft).mul(plain),
    blocks = cross.mul(step(along.div(0.9).fract(), 0.5)).mul(line(0.22, rim, soft)),
    edge = own
      .oneMinus()
      .mul(line(0.1, rim, soft))
      .mul(tarred)
      .mul(plain),
    dash = both.mul(step(along.div(3).fract(), 0.36)).mul(line(0.05, across.abs() as unknown as F, soft)),
    kerb = own.mul(plain).mul(line(0.2, rim, soft)),
    at = positionWorld.xz.div(laying.wide),
    grain = laying.c.sample(at).rgb.div(laying.mean),
    base = mix(laying.tint, vec3(0.06, 0.2, 0.09), cross.mul(tarred)).mul(grain),
    cracks = smoothstep(0.0, 0.022, spots(world.noise, 4.2, positionWorld.xz).r.sub(0.5).abs()).oneMinus(),
    cell = positionWorld.xz.div(3.1).floor(),
    patch = step(0.84, chanceNode(cell)).mul(
      step(0.08, spots(world.noise, 1.7, positionWorld.xz).a)
        .oneMinus()
        .mul(0.5),
    ),
    ground = mix(base, base.mul(0.72), cracks.mul(0.55).mul(tarred)).add(patch.mul(0.012).mul(tarred)),
    mark = mix(vec3(0.56, 0.38, 0.1), vec3(0.58), dash),
    worn = smoothstep(0.12, 0.78, spots(world.noise, 0.9, positionWorld.xz).g)
      .mul(0.34)
      .add(0.66),
    ruled = mix(mix(ground, mark.mul(worn), dash), vec3(0.6).mul(worn), max(sign, blocks, edge)),
    laid = mix(ruled, vec3(0.42, 0.41, 0.385), kerb),
    top = lying(world, {
      as: "lane",
      colour: laid as unknown as V3,
      rough: float(0.85) as unknown as F,
      high: laying.s.sample(at).b as unknown as F,
      normal: normalMap(laying.n.sample(at), vec2(1)) as unknown as V3,
    }),
    m = new Stuff();
  named("lane", m);
  m.maskNode = oldHere().lessThan(0.5).and(todayOnly());
  m.colorNode = top.colour;
  m.roughnessNode = top.rough;
  m.normalNode = top.normal;
  return m;
};
