import type * as THREE from "three";
import type { growth } from "../city/growth";
import { tumbling } from "../physics/city.ts";
import { constrained, spare, tablet } from "../detail/settings";
import { fineTrees } from "../green/plants";
import { stonework } from "../stone/stone";
import { quietWork } from "../visit/idle";
import limits from "../visit/limits.json" with { type: "json" };
import { type Job, nextJob } from "./wanted.ts";

export const warming = ({
  scene,
  city,
  rest,
  open,
  trees,
  hangs,
}: {
  scene: THREE.Scene;
  city: Pick<ReturnType<typeof growth>, "grow">;
  rest: () => boolean;
  open: () => boolean;
  trees: () => boolean;
  hangs: () => void;
}) => {
  let pictureAt = Infinity,
    pavedAsked = false,
    treesAsked = false,
    physicsAsked = false;
  const settled = (): boolean => open() && performance.now() - pictureAt > limits.afterPictureMs && !document.hidden;
  const quiet = (): boolean => settled() && rest() && !constrained();
  const background = quietWork(quiet),
    urgent = quietWork(settled);
  const jobs: Record<Job, () => undefined | Promise<unknown>> = {
    trees: () => {
      treesAsked = true;
      return fineTrees(scene).catch((e) => {
        setTimeout(() => {
          treesAsked = false;
        }, limits.askAgainMs);
        throw e;
      });
    },
    paving: () => {
      pavedAsked = true;
      return stonework();
    },
    physics: () => {
      physicsAsked = true;
      tumbling.warm();
      return undefined;
    },
    city: () => {
      city.grow(rest(), true);
      return undefined;
    },
  };
  return {
    opened: (now: number): void => {
      pictureAt = now;
    },
    quiet,
    background,
    next: (): void => {
      hangs();
      const [job, when] = nextJob({
        asked: (one) => ({ trees: treesAsked, paving: pavedAsked, physics: physicsAsked })[one],
        trees,
        physics: !spare || tablet.warmPhysics,
      });
      (when === "urgent" ? urgent : background)(jobs[job]);
    },
  };
};
