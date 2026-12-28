import type { Node } from "three/webgpu";
import { step } from "three/tsl";

type F = Node<"float">;
export const shown = (when: F, snow: F): F =>
  step(when, 0.5)
    .add(step(1.5, when).mul(step(when, 2.5)))
    .add(step(6.5, when).mul(step(snow, 0.3)))
    .add(step(2.5, when).mul(step(when, 4.5)).mul(step(0.9, snow)))
    .add(step(4.5, when).mul(step(when, 5.5)).mul(step(0.6, snow))) as unknown as F;
