import type { Node } from "three/webgpu";
import { step } from "three/tsl";
import { lieOf } from "../../contracts/surfaces.ts";

type F = Node<"float">;
export const shown = (when: F, snow: F): F =>
  step(when, 0.5)
    .add(step(1.5, when).mul(step(when, 2.5)))
    .add(step(6.5, when).mul(step(snow, lieOf("snow-prop").appearAt)))
    .add(
      step(2.5, when)
        .mul(step(when, 4.5))
        .mul(step(lieOf("ice").freezeAt, snow)),
    )
    .add(
      step(4.5, when)
        .mul(step(when, 5.5))
        .mul(step(lieOf("frost").freezeAt, snow)),
    ) as unknown as F;
