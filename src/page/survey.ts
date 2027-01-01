import { me } from "../core/core";
import type { Frame } from "../core/steps.ts";
import { askAgain, type Sight } from "../player/again.ts";

const EVERY = 60;

export const surveying = ({ survey, stray }: { survey: () => Generator<void>; stray: () => void }) => {
  let awake = 0,
    surveyed: Sight | null = null,
    work: Generator<void> | undefined;
  return {
    due: ({ now, count }: Frame): void => {
      if (now <= awake) return;
      awake = now + EVERY;
      stray();
      const sight: Sight = { x: me.x, y: me.y, look: me.look, frame: count };
      if (!work && askAgain(surveyed, sight)) {
        surveyed = sight;
        work = survey();
      }
    },
    advance: (): void => {
      if (work?.next().done) work = undefined;
    },
    whole: (): void => {
      work = undefined;
      const all = survey();
      while (!all.next().done);
    },
  };
};
