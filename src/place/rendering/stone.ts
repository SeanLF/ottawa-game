import {
  abs,
  bumpMap,
  float,
  fwidth,
  max,
  min,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import type { Lies } from "../../base/contracts/surfaces.ts";
import { chanceNode } from "../../base/core/hash-noise.ts";
import type { World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { Stuff } from "./light.ts";
import rows from "./stone.json" with { type: "json" };

type F = Node<"float">;
type V3 = Node<"vec3">;
interface Bands {
  bandY: number;
  bandX: number;
  splitY: readonly number[];
  splitX: readonly number[];
}
const { palette, wall, dressed } = rows,
  TOTAL = palette.reduce((sum, row) => sum + row.share, 0),
  CUT = palette.reduce<number[]>((list, row) => {
    list.push((list.at(-1) ?? 0) + row.share / TOTAL);
    return list;
  }, []);
const splitOf = (raw: F, low: number, high: number, salt: number): F =>
  chanceNode(vec2(raw, float(salt)))
    .mul(high - low)
    .add(low) as F;
const courses = (u: F, v: F, cfg: Bands) => {
  const by = v.div(cfg.bandY).floor(),
    fy = v.div(cfg.bandY).fract(),
    sy = splitOf(by, cfg.splitY[0]!, cfg.splitY[1]!, 3.1),
    row2 = step(sy.div(cfg.bandY), fy),
    rowKey = by.mul(2).add(row2),
    ly = row2.select(fy.mul(cfg.bandY).sub(sy), fy.mul(cfg.bandY)) as F,
    h = row2.select(float(cfg.bandY).sub(sy), sy) as F,
    shift = chanceNode(vec2(rowKey, float(7.3))).mul(cfg.bandX),
    ub = u.add(shift).div(cfg.bandX),
    bx = ub.floor(),
    fx = ub.fract(),
    sx = splitOf(rowKey.add(bx.mul(0.731)), cfg.splitX[0]!, cfg.splitX[1]!, 11.7),
    col2 = step(sx.div(cfg.bandX), fx),
    key = rowKey.mul(71.3).add(bx.mul(2)).add(col2),
    lx = col2.select(fx.mul(cfg.bandX).sub(sx), fx.mul(cfg.bandX)) as F,
    w = col2.select(float(cfg.bandX).sub(sx), sx) as F;
  return { key, lx, ly, w, h };
};
const hueOf = (roll: F): V3 => {
  let out = vec3(...(palette[0]!.colour as [number, number, number])) as V3;
  for (let k = 1; k < palette.length; k += 1)
    out = mix(out, vec3(...(palette[k]!.colour as [number, number, number])), step(CUT[k - 1]!, roll)) as V3;
  return out;
};
export const stoneWall = (world: World, base: V3, _as: Lies, dress = false): Stuff => {
  const cfg = dress ? dressed : wall,
    n = normalWorldGeometry,
    side = vec2(n.z, n.x.negate()).normalize(),
    flat = smoothstep(0.72, 0.8, abs(n.y)) as F,
    u = mix(positionWorld.xz.dot(side), positionWorld.x, flat) as F,
    v = mix(positionWorld.y, positionWorld.z, flat) as F,
    { key, lx, ly, w, h } = courses(u, v, cfg),
    dist = min(min(lx, w.sub(lx)), min(ly, h.sub(ly))) as F,
    soft = max(fwidth(dist), float(0.0015)) as F,
    joint = smoothstep(soft.add(cfg.joint), soft.add(cfg.joint * 0.35), dist).mul(smoothstep(0.14, 0.015, soft)) as F,
    bevel = smoothstep(float(0), float(cfg.bevel), dist) as F,
    roll = chanceNode(vec2(key, float(19.1))) as F,
    lift = chanceNode(vec2(key, float(31.7))) as F,
    grain = texture(world.noise, vec2(u.div(0.42), v.div(0.42))).a as F,
    height = bevel.mul(lift.mul(0.65).add(0.35)).add(grain.sub(0.5).mul(0.08)) as F,
    vertical = smoothstep(0.5, 0.08, abs(n.y)) as F,
    streak = texture(world.noise, vec2(u.div(0.35), v.div(3.4))).g.sub(0.5) as F,
    wash = vertical.mul(streak.max(0)).mul(0.45) as F,
    stain = texture(world.noise, vec2(u.div(5.5), v.div(3.2)))
      .r.sub(0.5)
      .mul(0.3) as F,
    soot = smoothstep(0.62, 0.95, abs(n.y)).mul(0.42) as F,
    pale = dress
      ? mix(hueOf(roll), vec3(...(dressed.paleColour as [number, number, number])), float(dressed.pale))
      : hueOf(roll),
    tinted = pale.mul(mix(vec3(1), base.mul(2), float(0.35))).mul(lift.mul(0.22).add(0.89)) as V3,
    red = smoothstep(1.35, 1.75, base.r.div(base.g.max(0.01))) as F,
    own = mix(tinted, base.mul(lift.mul(0.3).add(0.85)), red) as V3,
    weathered = own.mul(wash.add(1)).mul(stain.add(1)).mul(soot.oneMinus()) as V3,
    mortar = vec3(0.68, 0.63, 0.53).mul(mix(vec3(1), base.mul(1.8), float(0.25))) as V3,
    m = new Stuff({ side: THREE.DoubleSide });
  m.name = dress ? "dressed stone" : "coursed stone";
  m.colorNode = mix(weathered, mortar, joint) as V3;
  m.roughnessNode = mix(float(cfg.rough), float(0.78), joint) as F;
  m.metalnessNode = float(0);
  m.normalNode = bumpMap(height, float(cfg.bump));
  m.aoNode = bevel.mul(0.35).add(0.65) as F;
  return m;
};
