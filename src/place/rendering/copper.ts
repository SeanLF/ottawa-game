import {
  bumpMap,
  float,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { sineNode } from "../../base/core/hash-noise.ts";
import type { World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import rows from "./copper.json" with { type: "json" };
import { copperOf } from "./copper-rows.ts";
import { Stuff } from "./light.ts";
import { line } from "./pitched-roof.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
interface Patina {
  bare: V3;
  green: F;
}
const triple = (colour: readonly number[]): V3 => vec3(...(colour as [number, number, number])) as V3;
export const aged = (age: number): Patina => {
  const { colour, green } = copperOf(age);
  return { bare: uniform(new THREE.Vector3(...colour)), green: uniform(green) };
};
export const patinaOf = (tone: V3): Patina => ({
  bare: tone,
  green: smoothstep(rows.greenFrom[0]!, rows.greenFrom[1]!, tone.g.div(max(tone.r, float(0.001)))) as F,
});
export const copperSkin = (world: World, { bare, green }: Patina): Stuff => {
  const m = new Stuff({ roughness: rows.rough, metalness: rows.metal }),
    n = normalWorldGeometry,
    side = vec2(n.z, n.x.negate()).div(max(n.xz.length(), float(0.05))),
    along = positionWorld.xz.dot(side) as F,
    down = positionWorld.y.div(max(n.xz.length(), float(0.35))) as F,
    panAt = along.div(rows.pan) as F,
    panHash = sineNode(panAt.floor().mul(12.9898)) as F,
    sheetAt = down.div(rows.sheet).add(panHash.mul(0.5)) as F,
    seam = line(panAt, rows.seamWidth) as F,
    crease = line(panAt, rows.creaseWidth) as F,
    cross = line(sheetAt, rows.crossWidth) as F,
    facing = n.y as F,
    under = smoothstep(0.2, -0.4, facing) as F,
    steep = smoothstep(0.65, 0.15, facing) as F,
    height = smoothstep(78, 112, positionWorld.y) as F,
    streak = texture(world.noise, vec2(along.div(0.17), down.div(2.8))).g as F,
    broad = texture(world.noise, vec2(along.div(2.3), down.div(3.6))).r as F,
    wash = steep
      .mul(0.55)
      .add(height.mul(0.35))
      .add(streak.sub(0.5).mul(0.28))
      .add(broad.sub(0.5).mul(0.18))
      .clamp(0, 1) as F,
    exposure = wash.mul(under.mul(0.85).oneMinus()).clamp(0, 1) as F,
    patina = mix(triple(rows.shade), triple(rows.washed), exposure) as V3,
    old = mix(triple(rows.shelter), patina, smoothstep(0.04, 0.55, exposure)) as V3,
    roof = mix(bare, old, green) as V3,
    seamPale = mix(triple(rows.seam), triple(rows.washed).mul(1.15), green) as V3,
    shaded = roof.mul(panHash.mul(0.1).add(0.9)) as V3,
    joined = mix(shaded, seamPale.mul(panHash.mul(0.15).add(0.85)), seam.mul(green.mul(0.5).add(0.28))) as V3,
    marked = joined
      .mul(crease.mul(0.18).oneMinus())
      .mul(cross.mul(0.16).oneMinus())
      .mul(streak.mul(0.14).add(0.94))
      .mul(broad.mul(0.1).add(0.95)) as V3;
  m.name = "copper";
  m.colorNode = marked;
  m.roughnessNode = mix(float(rows.rough - 0.12), float(rows.rough + 0.06), green)
    .add(seam.mul(-0.08))
    .clamp(0.25, 0.95) as F;
  m.metalnessNode = float(rows.metal);
  m.normalNode = bumpMap(seam.mul(0.6).add(crease.mul(0.4)), float(0.008));
  return m;
};
