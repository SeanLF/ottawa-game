import { markingBare, spots } from "../draw/blocks/weather.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  Fn,
  fwidth,
  max,
  mix,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { World } from "./skins";
import { floors } from "./floors";
import { oldHere } from "./years";

type F = Node<"float">;
const KINDS = 16,
  SLAB = 3;
const dreamed = (): F => dreamAt(vec2(positionWorld.x, positionWorld.z.negate()) as unknown as Node<"vec2">);
const num = (n: F | number): F => (typeof n === "number" ? float(n) : n);
const band = (low: F | number, high: F | number, at: F, soft: F): F => {
  const near = soft.mul(0.5);
  return smoothstep(num(low).sub(near), num(low).add(near), at).mul(
    smoothstep(num(high).sub(near), num(high).add(near), at).oneMinus(),
  ) as unknown as F;
};

export const roadLines = ({ snow, noise }: World, worn: Node<"vec3">): Node<"vec4"> =>
  Fn(() => {
    const row = varying(attribute<"vec4">("mark", "vec4")),
      way = varying(attribute<"float">("way", "float")) as unknown as F,
      onWay = smoothstep(-0.05, 0.05, way.sub(0.502).mul(15.94)) as unknown as F,
      side = row.x,
      half = row.y,
      along = row.z,
      kind = row.w.add(0.5).floor().mod(KINDS),
      soft = max(fwidth(side), 0.004) as unknown as F,
      long = max(fwidth(along), 0.004) as unknown as F,
      is = (k: number): F => step(k - 0.5, kind).mul(step(kind, k + 0.5)) as unknown as F,
      only = (k: number, ink: F): F => mix(float(1), ink, is(k)) as unknown as F,
      slab = step(11.5, kind),
      dreamt = step(7.5, kind).mul(slab.oneMinus()),
      seam = max(
        band(float(0.015).sub(half), half.sub(0.015), side, soft).oneMinus(),
        band(0.015, SLAB - 0.015, along.div(SLAB).fract().mul(SLAB) as unknown as F, long).oneMinus(),
      ).mul(smoothstep(0.05, 0.25, max(soft, long)).oneMinus()),
      ink = band(half.negate(), half, side, soft)
        .mul(only(2, band(0, 3, along.div(9).fract().mul(9) as unknown as F, long)))
        .mul(only(5, band(0, 0.6, along.div(1.2).fract().mul(1.2) as unknown as F, long)))
        .mul(only(6, step(half.sub(0.3), side.abs()) as unknown as F))
        .mul(is(7).oneMinus()),
      yellow = mix(vec3(1), vec3(1.16, 0.82, 0.2), is(3)),
      concrete = vec3(0.34, 0.33, 0.305).mul(seam.mul(0.45).oneMinus()),
      dream = dreamed(),
      here = mix(dream.oneMinus(), dream.mul(onWay), dreamt),
      bare = markingBare(snow),
      rubbed = spots(noise, 0.45).a.mul(0.55).add(spots(noise, 4.3).r.mul(0.45)),
      kept = mix(smoothstep(0.36, 0.54, rubbed).mul(0.62).add(0.38), 1, slab),
      seen = ink
        .mul(here)
        .mul(bare)
        .mul(kept)
        .mul(mix(floors.lined, float(1), step(3.5, kind)))
        .mul(mix(oldHere().oneMinus(), float(1), step(7.5, kind)));
    return vec4(mix(worn.mul(yellow), concrete, slab), seen);
  })() as unknown as Node<"vec4">;
