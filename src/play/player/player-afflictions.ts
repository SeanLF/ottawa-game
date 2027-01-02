import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { tiny, young } from "../character/current-character.ts";
import { hold } from "./held-item.ts";
import type { Vehicle } from "./move.ts";
import { rules as able, powers, sneezed, still as unpowered } from "./powers.ts";
import { SITS, small } from "./shrink-state.ts";

interface Needs {
  m: Motion;
  riding: () => Vehicle | null;
  rest: () => number;
}

export const playerAfflictions = (needs: Needs) => {
  const { m, riding, rest } = needs;
  return (dt: number): void => {
    if (hold.down && young()) small.sat = Math.min(small.sat ?? 0, 1);
    if (small.sat !== null && (small.sat += dt) > SITS) small.sat = null;
    if (tiny() ? sneezed(dt) : powers.sneeze !== null) {
      if (!tiny()) unpowered();
      else if (!hallowed(me, able.quiet)) {
        powers.blows?.(me, m.face);
        if (me.lift <= rest() + 0.02 && !riding()) {
          m.vx -= Math.cos(m.face) * able.sneezes.back;
          m.vy -= Math.sin(m.face) * able.sneezes.back;
        }
      }
    }
    if (small.led) {
      m.face = small.led.face;
      m.vx = m.vy = 0;
    }
  };
};
