import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { waits } from "../rides/surface-needs.ts";
import type { Air } from "./leaps.ts";
import { rows, type Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import type { PlayerState } from "./player-state.ts";
import type { rideFooting } from "./ride-footing.ts";
import type { seating } from "./seating.ts";

interface Needs {
  footing: ReturnType<typeof rideFooting>;
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  riding: () => Vehicle | null;
  indoors: () => Inside | null;
  rest: () => number;
}

export const playerStance = (state: PlayerState, needs: Needs) => {
  const { footing, sitting, photo, riding, indoors, rest } = needs;
  const laced = (): boolean => {
    const { ride } = world.get();
    return (
      ride === "skates" &&
      footing.now === null &&
      !photo.left &&
      !indoors() &&
      waits(rows.skates.needs, uni.uSeason.value.x) === null
    );
  };
  const leaps = (): Air | null => {
    if (
      photo.left ||
      state.trip ||
      sitting.now ||
      state.fling ||
      state.flying ||
      state.flew ||
      state.aloft ||
      riding() ||
      (state.stage && state.stage.act !== "lands") ||
      state.drop
    )
      return null;
    const over = me.lift - rest(),
      falls = over > 0.02;
    return state.hop || falls
      ? {
          up: (state.hop ? state.leap : 0) + (falls ? state.fall : 0),
          over: state.hop + Math.max(0, over),
          jumped: state.jumped,
        }
      : null;
  };
  return { laced, leaps };
};
