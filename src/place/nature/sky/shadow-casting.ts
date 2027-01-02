import type { Step } from "../../../base/core/frame-phases.ts";
import { stepIn } from "../../../base/core/frame-phases.ts";
import type { shade } from "./shadows.ts";

type Shadows = ReturnType<typeof shade>;

export const casting = ({
  shadows,
  shadowMap,
  eye,
  aloft,
  ground,
  marks,
  look,
  unshaded,
}: {
  shadows: Shadows;
  shadowMap: { needsUpdate: boolean };
  eye: () => number;
  aloft: () => boolean;
  ground: () => number;
  marks: () => string;
  look: (eye: number) => boolean;
  unshaded: () => boolean;
}): { view: { up: number; cast: ReturnType<Shadows["step"]>; out: boolean }; step: Step } => {
  const view = { up: 0, cast: { x: 0, y: 0, r: 0 } as ReturnType<Shadows["step"]>, out: true };
  return {
    view,
    step: stepIn("world", "shadows", ({ now }) => {
      view.up = aloft() ? eye() - ground() : 0;
      view.cast = shadows.step(now, eye(), marks(), view.up);
      view.out = look(eye());
      if (unshaded()) shadowMap.needsUpdate = false;
    }),
  };
};
