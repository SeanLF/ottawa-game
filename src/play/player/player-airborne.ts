import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { lands } from "../flying/landing-stages.ts";
import type { Moment } from "./moment.ts";
import type { photography } from "./photo.ts";
import { LOW } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";

const FALLING = 4;

interface Needs {
  photo: ReturnType<typeof photography>;
  rest: () => number;
  balloon: () => boolean;
}

export const playerAirborne = (state: PlayerState, needs: Needs) => {
  const { photo, rest, balloon } = needs;
  const soars = ({ dt, room, ride, lift0 }: Moment): void => {
    state.flying =
      state.aloft &&
      !ride &&
      !room &&
      (state.flying || state.rises !== null || state.stage?.act === "off" || me.lift - rest() > LOW);
    if (ride || room || photo.left || state.trip || state.fling) {
      state.soars = false;
      state.stage = null;
    } else if (me.lift > rest() + 0.02) {
      state.soars = state.flying
        ? world.get().fly === "arms" && !balloon()
        : !balloon() && state.flew && (state.soars || (me.lift - rest() > LOW && state.fall < -FALLING));
      state.sank = (lift0 - me.lift) / dt;
    } else if (state.soars && !state.aloft) {
      state.soars = false;
      state.shoots = 0;
      state.stage = lands(state.sank);
    }
    if (state.flying) state.flew = true;
    else if (!state.stage && me.lift <= rest() + 0.02) state.flew = false;
    if (!state.hop && me.lift <= rest() + 0.02) state.jumped = false;
  };
  return soars;
};
