import type * as THREE from "three";
import { quietWork } from "../../base/idle-work/idle-scheduler.ts";
import limits from "../../base/idle-work/limits.json" with { type: "json" };
import { constrained, spare, tablet } from "../../base/quality/settings.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import type { growth } from "../../place/ground/city-blocks/block-streaming.ts";
import { fineTrees } from "../../place/nature/plants/plants.ts";
import { type Job, nextJob } from "./system-demand.ts";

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
        asked: (one) => ({ trees: treesAsked, physics: physicsAsked })[one],
        trees,
        physics: !spare || tablet.warmPhysics,
      });
      (when === "urgent" ? urgent : background)(jobs[job]);
    },
  };
};
