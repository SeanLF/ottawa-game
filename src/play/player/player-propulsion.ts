import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { windAt } from "../flying/balloon-physics.ts";
import { flown, flyers, paceAt } from "../flying/flight-physics.ts";
import { trained } from "../skills/index.ts";
import type { Moment } from "./moment.ts";
import { rows, type Vehicle, type Wish, walk } from "./move.ts";
import type { photography } from "./photo.ts";
import { GLIDE, HIGH } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import { rules as able } from "./powers.ts";

const LENS = { ...rows.walk, gain: 2.2, ease: 3 };

interface Needs {
  m: Motion;
  photo: ReturnType<typeof photography>;
  wheels: (dt: number, ride: Vehicle, wish: Wish, most: number) => void;
  rest: () => number;
  balloon: () => boolean;
  walks: (moment: Moment) => void;
  tumblesAlong: (dt: number) => void;
}

export const playerPropulsion = (state: PlayerState, needs: Needs) => {
  const { m, photo, wheels, rest, balloon, walks, tumblesAlong } = needs;
  const flies = ({ dt, wish }: Moment): void => {
    const base = rest(),
      f = flyers[world.get().fly],
      { turned, climbed } = flown(
        f,
        m,
        wish,
        {
          lift: me.lift - base,
          tilt: me.tilt,
          pace: paceAt(me.lift, wish.hurry && !f.buoy, state.boost) * trained("flying", "pace"),
          wind: f.buoy && windAt(f.buoy, me.lift, uni.uT.value),
        },
        dt,
      );
    me.look += turned;
    me.lift = THREE.MathUtils.clamp(me.lift + climbed, base, HIGH);
  };
  const propels = (moment: Moment): void => {
    const { dt, wish, most, ride, going } = moment;
    if (state.trip) {
      if (!state.trip.rush && !state.trip.firm && (going > 0.2 || (ride && (wish.go > 0.2 || wish.brake > 0.2))))
        state.trip = null;
    } else if (ride) wheels(dt, ride, wish, most);
    else if (state.fling) tumblesAlong(dt);
    else if (photo.left) walk(LENS, m, wish, photo.pace(wish.hurry), false, dt);
    else if (state.drop) state.stage = null;
    else if (state.flying && balloon()) walk(GLIDE, m, wish, able.floats.pace, false, dt);
    else if (state.flying) flies(moment);
    else walks(moment);
  };
  return propels;
};
