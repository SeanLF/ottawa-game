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
  texture,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { cleared } from "../winter/cleared.ts";
import { Stuff } from "./light.ts";
import { scan } from "./sets.ts";
import { lying, type World } from "./weather.ts";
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
  const way = varying(attribute<"vec4">("way", "vec4")),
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
      .mul(plain),
    dash = both.mul(step(along.div(3).fract(), 0.36)).mul(line(0.05, across.abs() as unknown as F, soft)),
    kerb = own.mul(plain).mul(line(0.2, rim, soft)),
    tar = scan("asphalt"),
    at = positionWorld.xz.div(3),
    grain = texture(tar.c, at).rgb.div(vec3(...(tar.mean as [number, number, number]))),
    ground = mix(vec3(0.078, 0.077, 0.076), vec3(0.06, 0.2, 0.09), cross).mul(grain),
    ruled = mix(mix(ground, vec3(0.62, 0.4, 0.06), dash), vec3(0.66), max(sign, blocks, edge)),
    laid = mix(ruled, vec3(0.42, 0.41, 0.385), kerb),
    earth = mix(laid, vec3(0.215, 0.176, 0.13), oldHere()),
    { bare, fresh } = cleared(),
    top = lying(world, {
      share: float(0.42).mul(bare.oneMinus()) as unknown as F,
      colour: earth as unknown as V3,
      rough: float(0.85) as unknown as F,
      high: texture(tar.s, at).b as unknown as F,
      open: true,
      normal: normalMap(texture(tar.n, at), vec2(1)) as unknown as V3,
    }),
    m = new Stuff();
  m.name = "lane";
  m.colorNode = top.colour.mul(mix(1, 0.55, fresh.mul(world.snow ?? 0)));
  m.roughnessNode = top.rough;
  m.normalNode = top.normal;
  return m;
};
