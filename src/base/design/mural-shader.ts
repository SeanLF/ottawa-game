import { float, mix, sin, smoothstep, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { hash1, noise2 } from "../drawing/shader-nodes/garden-shader.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
export const box1 = (lo: number, hi: number, x: F, soft: F): F =>
  smoothstep(float(lo).sub(soft), float(lo).add(soft), x).mul(
    smoothstep(float(hi).sub(soft), float(hi).add(soft), x).oneMinus(),
  ) as unknown as F;
export const mural = (uvB: V2, seedF: F): V3 => {
  const a3 = hash1(seedF.add(1)),
    b3 = hash1(seedF.add(2)),
    sky3 = a3
      .lessThan(0.35)
      .select(vec3(0.66, 0.5, 0.3), a3.lessThan(0.7).select(vec3(0.3, 0.46, 0.5), vec3(0.66, 0.36, 0.24))) as V3,
    far3 = b3.lessThan(0.5).select(vec3(0.16, 0.3, 0.27), vec3(0.44, 0.24, 0.3)) as V3,
    near3 = b3.lessThan(0.5).select(vec3(0.55, 0.3, 0.1), vec3(0.12, 0.24, 0.16)) as V3,
    q3 = uvB.div(vec2(3.6, 3.3)) as V2,
    dist = uvB.sub(vec2(a3.mul(1.5).add(0.9), 2.35)).length(),
    hill = sin(q3.x.mul(5).add(seedF)).mul(0.13).add(0.46) as F,
    hill2 = sin(q3.x.mul(7).sub(seedF.mul(2)))
      .mul(0.1)
      .add(0.28) as F,
    wave = sin(q3.x.mul(22).add(seedF)).mul(0.03).add(0.12) as F,
    soft = float(0.004),
    base = mix(sky3, sky3.mul(1.35), q3.y) as V3,
    sun = mix(base, vec3(0.8, 0.58, 0.2), smoothstep(0.42, 0.435, dist).oneMinus()) as V3,
    ring = mix(sun, vec3(0.8, 0.7, 0.52), box1(0.47, 0.5, dist as F, float(0.006))) as V3,
    hills = mix(
      mix(ring, far3, smoothstep(hill.sub(soft), hill.add(soft), q3.y).oneMinus()),
      near3,
      smoothstep(hill2.sub(soft), hill2.add(soft), q3.y).oneMinus(),
    ) as V3,
    sea = mix(hills, vec3(0.13, 0.32, 0.38), smoothstep(wave.sub(soft), wave.add(soft), q3.y).oneMinus()) as V3;
  return sea.mul(
    noise2(uvB.mul(6))
      .mul(0.22)
      .add(noise2(uvB.mul(40)).mul(0.08))
      .add(0.82),
  ) as V3;
};
