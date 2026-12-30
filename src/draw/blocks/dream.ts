import * as THREE from "three";
import type { Node } from "three/webgpu";
import { clamp, mix, positionWorld, renderGroup, uniform, vec2 } from "three/tsl";
import { uWave } from "../../core/values.ts";
import { blend } from "../wave.ts";

type F = Node<"float">;
const wave = uniform(new THREE.Vector4())
  .setGroup(renderGroup)
  .onRenderUpdate((_, self) => self.value.copy(uWave.value));
export const dreamAt = (p: Node<"vec2">): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1) as F,
    smooth = w.mul(w).mul(w.mul(-2).add(3)) as F;
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as F;
};
export const low = (h: F): F => h.lessThan(13.2).select(h, h.sub(13.2).mul(0.2).add(13.2)) as F;
export const settled = (h: F, dream: F): F => mix(h, low(h), dream) as unknown as F;
export const todayOnly = (): Node<"bool"> =>
  dreamAt(vec2(positionWorld.x, positionWorld.z.negate()) as unknown as Node<"vec2">).lessThan(0.5);
