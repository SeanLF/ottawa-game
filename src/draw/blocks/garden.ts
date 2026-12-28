import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { mix, smoothstep, step, uniform, vec2, vec3 } from "three/tsl";
import { uni } from "../../core/core.ts";
import { chanceNode, glintNode } from "../../core/chance.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const garden = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const { x, y, z, w } = uni.uGarden.value;
  self.value.set(x, y, z, w);
});
export const hash1 = (n: F): F => glintNode(n.mul(91.3458));
export const noise2 = (p: V2): F => {
  const i = p.floor(),
    f = p.fract(),
    u = f.mul(f).mul(f.mul(-2).add(3)),
    a = chanceNode(i),
    b = chanceNode(i.add(vec2(1, 0))),
    c = chanceNode(i.add(vec2(0, 1))),
    d = chanceNode(i.add(vec2(1, 1)));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) as unknown as F;
};
const wintered = (share: F, seed: F): F => step(hash1(seed.add(23)).mul(0.98).add(0.01), share) as F;
const lightOf = (leaf: V3): F => leaf.dot(vec3(0.3, 0.6, 0.1)) as F;
export const vineBare = (seed: F): F => wintered(garden.w as F, seed);
export const boxed = (leaf: V3, petal: V3, bloom: F, at: V2, seed: F): V3 => {
  const l = lightOf(leaf),
    n = noise2(at.mul(13).add(seed.mul(3.1)) as V2),
    red = mix(vec3(0.17, 0.36, 0.2).mul(l), vec3(0.3, 0.035, 0.028).mul(l.mul(3).add(0.5)), step(0.7, n)),
    dry = mix(red, vec3(0.36, 0.25, 0.12).mul(l.mul(3).add(0.4)), step(0.82, n)),
    cold = mix(dry, vec3(0.4, 0.03, 0.02), step(0.86, noise2(at.mul(24).sub(seed) as V2)).mul(0.9));
  return mix(mix(leaf, petal, bloom), cold, wintered(garden.z as F, seed)) as V3;
};
export const vined = (leaf: V3, petal: V3, bloom: F, seed: F): V3 =>
  mix(mix(leaf, petal, bloom), vec3(0.105, 0.068, 0.042).mul(lightOf(leaf).mul(2).add(0.7)), vineBare(seed)) as V3;
export const stems = (at: V2, seed: F, px: F): F => {
  const a = at.x
      .mul(4)
      .add(noise2(at.mul(vec2(1.3, 1.9)).add(seed) as V2).mul(1.1))
      .fract()
      .sub(0.5)
      .abs()
      .div(4),
    b = at.x
      .mul(7)
      .sub(noise2(at.mul(vec2(2.1, 3.1)).sub(seed) as V2).mul(1.9))
      .fract()
      .sub(0.5)
      .abs()
      .div(7)
      .add(step(0.55, noise2(at.mul(2.3).add(seed) as V2)).mul(0.02));
  return mix(smoothstep(0.006, px.add(0.007), a.min(b.add(0.002))).oneMinus(), 0.12, smoothstep(0.02, 0.07, px)) as F;
};
