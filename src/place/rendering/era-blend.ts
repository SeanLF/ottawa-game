import { bool, mix, positionWorld, renderGroup, smoothstep, step, uniform, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { Vector4 } from "three/webgpu";
import { CITIES } from "../../base/city-styles/city.ts";
import type { Layer } from "../../base/city-styles/layer-variants.ts";
import { uFront, uOld } from "../../base/core/shared-uniforms.ts";
import { dreamAt } from "../../base/drawing/shader-nodes/dream-height-shader.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { blend } from "../../base/drawing/wave.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const front = uniform(new Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uFront.value)),
  ends = uniform(new Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const { x, y, z } = uOld.value;
      return self.value.set(x, y, z, 0);
    });
export const oldAt = (at: Node<"vec2">): F =>
  mix(mix(ends.y, ends.z, smoothstep(0, blend, front.z.sub(at.distance(front.xy)))), ends.x, step(front.w.abs(), 0.5));
export const oldHere = (): F => oldAt(vec2(positionWorld.x, positionWorld.z.negate()));

export const flameHere = (colour: V3): V3 => mix(colour, colour.mul(vec3(0.66, 0.44, 0.24)), oldHere().mul(now.night));

export const shownHere = (layer: Layer): Node<"bool"> => {
  let mask = bool(true) as Node<"bool">;
  if (CITIES.old.sets[layer] === "none") mask = mask.and(oldHere().lessThan(0.5));
  if (CITIES.solarpunk.sets[layer] === "none")
    mask = mask.and(dreamAt(vec2(positionWorld.x, positionWorld.z.negate())).lessThan(0.5));
  return mask;
};
