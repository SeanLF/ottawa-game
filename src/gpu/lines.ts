import { Vector4 } from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  Fn,
  fwidth,
  max,
  mix,
  positionWorld,
  renderGroup,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { uni } from "../core/core";
import { blend } from "../draw/wave";
import type { World } from "./skins";
import { oldHere } from "./years";

type F = Node<"float">;
const KINDS = 16,
  SLAB = 3,
  wave = uniform(new Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uni.uWave.value));
const dreamed = (): F => {
  const near = smoothstep(0, blend, wave.z.sub(vec2(positionWorld.x, positionWorld.z.negate()).distance(wave.xy)));
  return mix(near.oneMinus(), near, step(0.5, wave.w)) as unknown as F;
};
const num = (n: F | number): F => (typeof n === "number" ? float(n) : n);
const band = (low: F | number, high: F | number, at: F, soft: F): F => {
  const near = soft.mul(0.5);
  return smoothstep(num(low).sub(near), num(low).add(near), at).mul(
    smoothstep(num(high).sub(near), num(high).add(near), at).oneMinus(),
  ) as unknown as F;
};

export const roadLines = ({ snow }: World, worn: Node<"vec3">): Node<"vec4"> =>
  Fn(() => {
    const row = varying(attribute<"vec4">("mark", "vec4")),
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
      here = mix(dream.oneMinus(), dream, dreamt),
      bare = smoothstep(0.1, 0.7, snow ?? float(0))
        .mul(0.85)
        .oneMinus(),
      seen = ink
        .mul(here)
        .mul(bare)
        .mul(mix(oldHere().oneMinus(), float(1), step(7.5, kind)));
    return vec4(mix(worn.mul(yellow), concrete, slab), seen);
  })() as unknown as Node<"vec4">;
