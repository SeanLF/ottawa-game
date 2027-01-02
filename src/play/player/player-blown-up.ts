import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { row as blast } from "../../life/aircraft/crash-explosions.ts";
import type { Vehicle } from "./move.ts";
import type { PlayerState } from "./player-state.ts";
import { mayEnter } from "./swim.ts";
import { thrown } from "./tumble.ts";

interface Needs {
  m: Motion;
  dry: (x: number, y: number) => boolean;
  drowned: (x: number, y: number) => boolean;
  barred: () => boolean;
  riding: () => Vehicle | null;
}

export const playerBlownUp = (state: PlayerState, needs: Needs) => {
  const { m, dry, drowned, barred, riding } = needs;
  const laid = (): void => {
    for (let d = 0; d < 90; d += 3)
      for (let k = 0; k < 12; k += 1) {
        const a = m.face + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6),
          x = me.x + Math.cos(a) * d,
          y = me.y + Math.sin(a) * d;
        if (dry(x, y) && !(barred() && drowned(x, y) && !mayEnter(riding() === null, barred()))) {
          me.x = x;
          me.y = y;
          return;
        }
      }
  };
  const watches = (): void => {
    if (state.blown === null || uni.uT.value - state.blown < blast.watches) return;
    state.blown = null;
    me.lift = 0;
    laid();
    state.fling = thrown(0, 0);
    happen("blown");
  };
  return watches;
};
