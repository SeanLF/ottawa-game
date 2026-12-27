import { Vector4 } from "three/webgpu";
import type { Node } from "three/webgpu";
import { mix, positionWorld, renderGroup, smoothstep, step, uniform, vec2 } from "three/tsl";
import { uni } from "../core/core";
import { blend } from "../draw/wave";

type F = Node<"float">;
const front = uniform(new Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uni.uFront.value)),
  ends = uniform(new Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const { x, y, z } = uni.uOld.value;
      return self.value.set(x, y, z, 0);
    });
export const oldAt = (at: Node<"vec2">): F =>
  mix(
    mix(ends.y, ends.z, smoothstep(0, blend, front.z.sub(at.distance(front.xy)))),
    ends.x,
    step(front.w.abs(), 0.5),
  ) as unknown as F;
export const oldHere = (): F => oldAt(vec2(positionWorld.x, positionWorld.z.negate()));
