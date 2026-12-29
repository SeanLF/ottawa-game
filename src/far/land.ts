import { farLandCover, frostCover } from "../draw/blocks/weather.ts";
import {
  attribute,
  cameraPosition,
  float,
  Fn,
  interleavedGradientNoise,
  ivec2,
  mix,
  modelWorldMatrix,
  positionGeometry,
  positionWorld,
  screenCoordinate,
  smoothstep,
  step,
  texture,
  textureLoad,
  transformNormalToView,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Texture } from "three";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { Surface } from "../draw/blocks/surface.ts";
import { evenly } from "../gpu/sets.ts";
import { uSeason, uWet } from "../core/values.ts";
import { LEVEL, REGION } from "./plan.ts";
import type { Files } from "./files.ts";
import { type Plans, tilled } from "./tilled.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type F = Node<"float">;
const CELL = 128,
  CELLS = 128,
  WIDE = 32768,
  NEAR = 3072;
export const season = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const { x, y, z, w } = uSeason.value;
  self.value.set(x, y, z, w);
});
const wet = uniform(0).onRenderUpdate(() => uWet.value);
const square = (p: V2, half: number): V2 => p.div(2 * half).add(0.5) as unknown as V2;
export const ownerAt = (cells: Texture, at: V2): V4 =>
  textureLoad(cells, ivec2(at.div(CELL).floor().mod(CELLS))) as unknown as V4;
export const goneOf = (owner: V4, close: F): F => varying(owner.r.mul(close)) as unknown as F;
export const holeOf = (gone: F): F =>
  step(gone, interleavedGradientNoise(screenCoordinate.xy).mul(0.998).add(0.001)) as unknown as F;
export const heightOf =
  (high: Texture, wide: Texture) =>
  (p: V2): F => {
    const size = vec2(REGION.w, REGION.h),
      q = p.sub(vec2(REGION.x, REGION.y)).div(size),
      rim = q.min(q.oneMinus()).mul(size),
      inner = smoothstep(200, 1200, rim.x.min(rim.y)),
      fine = (texture(high, vec2(q)).level(float(0)) as unknown as V4).r.add(LEVEL),
      coarse = (texture(wide, square(p, WIDE)).level(float(0)) as unknown as V4).r;
    return mix(coarse, fine, inner) as unknown as F;
  };
export const land = (
  { photos, heights }: Files,
  drawn: Plans & { high: { value: Texture } },
  cells: Texture,
): Surface =>
  new Surface("far land", () => {
    const origin = modelWorldMatrix.mul(vec4(0, 0, 0, 1)) as unknown as V4,
      node = attribute<"vec3">("node", "vec3"),
      home = origin.xz.mul(vec2(1, -1)),
      rel = node.xy.add(positionGeometry.xy.mul(node.z)),
      up = heightOf(drawn.high.value, heights[0].map),
      middle = home.add(node.xy).add(CELL / 2),
      owner = ownerAt(cells, middle),
      eye = vec2(cameraPosition.x, cameraPosition.z.negate()),
      apart = middle.sub(eye).abs(),
      close = step(node.z, CELL + 1).mul(step(apart.x.max(apart.y), 3000)),
      gone = goneOf(owner, close),
      p = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2,
      off = p.sub(eye).length(),
      far = p.abs(),
      shot = mix(
        texture(photos[0].map, square(p, NEAR)) as unknown as V4,
        texture(photos[1].map, square(p, WIDE)) as unknown as V4,
        smoothstep(2760, 3000, far.x.max(far.y)),
      ) as unknown as V4,
      seen = shot.rgb,
      grey = seen.dot(vec3(0.3, 0.6, 0.1)),
      plan = tilled(drawn, p),
      { known } = plan,
      hard = plan.road.max(plan.walk).mul(known),
      shotLeaf = smoothstep(
        0.02,
        0.14,
        seen.g.mul(2).sub(seen.r).sub(seen.b).div(seen.r.add(seen.g).add(seen.b).add(0.004)),
      ),
      wood = mix(shotLeaf.mul(smoothstep(0.1, 0.19, grey).oneMinus()), plan.wood, known),
      water = mix(smoothstep(0.35, 0.65, shot.a.oneMinus()), plan.water, known),
      ice = frostCover("far-land", season.x),
      built = mix(vec3(grey), seen, 0.35).mul(0.5),
      grown = mix(vec3(0.66, 0.92, 0.42).mul(grey), seen, 0.35).mul(0.4),
      summer = mix(mix(built, grown, shotLeaf), plan.colour, known),
      light = evenly(summer).mul(2),
      autumn = mix(summer, vec3(1.95, 0.95, 0.3).mul(light), wood.mul(season.y).mul(0.8)),
      bare = mix(autumn, vec3(0.105, 0.086, 0.072).mul(light.mul(5).add(0.6)), wood.mul(season.w).mul(0.85)),
      white = farLandCover(season.x, wood, hard),
      ground = mix(bare, vec3(0.7, 0.75, 0.83), white),
      damp = hard.mul(wet).mul(white.oneMinus()),
      deep = mix(vec3(0.022, 0.034, 0.036), vec3(0.62, 0.67, 0.74), ice),
      step1 = off.mul(0.02).clamp(16, 128),
      slope = Fn(() => {
        const e = step1.toVar(),
          x = vec2(e, 0),
          y = vec2(0, e),
          h = (at: unknown): F => up(at as V2);
        return vec3(h(p.sub(x)).sub(h(p.add(x))), e.mul(2), h(p.add(y)).sub(h(p.sub(y)))).normalize();
      })() as unknown as V3;
    return {
      look: "cloth",
      pixel: mix(ground.mul(damp.mul(0.4).oneMinus()), deep, water) as unknown as V3,
      rough: mix(mix(0.95, 0.3, damp), mix(0.14, 0.5, ice), water) as unknown as F,
      normal: transformNormalToView(mix(slope, vec3(0, 1, 0), water) as unknown as V3) as unknown as V3,
      hole: holeOf(gone),
      shape: () => ({
        at: vec3(
          rel.x,
          up(home.add(rel) as unknown as V2).sub(positionGeometry.z.mul(node.z.mul(0.05).add(3))),
          rel.y.negate(),
        ) as unknown as V3,
        up: vec3(0, 1, 0) as unknown as V3,
      }),
    };
  });
