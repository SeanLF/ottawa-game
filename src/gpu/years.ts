import { Vector4 } from "three/webgpu";
import type { Node } from "three/webgpu";
import { bool, mix, positionWorld, renderGroup, smoothstep, step, uniform, vec2, vec3 } from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { uFront, uOld } from "../core/values.ts";
import { blend } from "../draw/wave.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import { CITIES } from "../cities/city.ts";
import type { Layer } from "../cities/sets.ts";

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
  mix(
    mix(ends.y, ends.z, smoothstep(0, blend, front.z.sub(at.distance(front.xy)))),
    ends.x,
    step(front.w.abs(), 0.5),
  ) as unknown as F;
export const oldHere = (): F => oldAt(vec2(positionWorld.x, positionWorld.z.negate()));

export const flameHere = (colour: V3): V3 =>
  mix(colour, colour.mul(vec3(0.66, 0.44, 0.24)), oldHere().mul(now.night)) as unknown as V3;

export const shownHere = (layer: Layer): Node<"bool"> => {
  let mask = bool(true) as Node<"bool">;
  if (CITIES.old.sets[layer] === "none") mask = mask.and(oldHere().lessThan(0.5)) as unknown as Node<"bool">;
  if (CITIES.solarpunk.sets[layer] === "none")
    mask = mask.and(
      dreamAt(vec2(positionWorld.x, positionWorld.z.negate()) as unknown as Node<"vec2">).lessThan(0.5),
    ) as unknown as Node<"bool">;
  return mask;
};
