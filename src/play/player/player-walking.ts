import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { paceAt } from "../flying/flight-physics.ts";
import { kneels } from "../flying/landing-stages.ts";
import { trained } from "../skills/index.ts";
import type { rig } from "./camera-rig.ts";
import { crouch, rises as gotUp, slid } from "./crouch.ts";
import { icy, SEATED as SAT_BY, glide as slipped, slips, heads as veers } from "./glide.ts";
import { rumble } from "./haptics.ts";
import type { Moment } from "./moment.ts";
import { rows, type Wish, walk } from "./move.ts";
import { GLIDE } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import { rules as able, powers } from "./powers.ts";
import { swimPace } from "./swim.ts";

const AIRS = { ...rows.walk, gain: 1.5, ease: 0.2 };

interface Needs {
  m: Motion;
  view: ReturnType<typeof rig>;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
  headroom: () => number;
}

export const playerWalking = (state: PlayerState, needs: Needs) => {
  const { m, view, barred, drowned, headroom } = needs;
  let slipping = 0;
  const sledges = (dt: number, wish: Wish, grounded: boolean): void => {
    const ice = grounded ? icy.at(me.x, me.y) : null,
      was = slipping;
    slipping =
      ice && slips(ice, slipping)
        ? slipped(
            state.squat.slide || !was ? Math.max(was, Math.cos(ice.way) * m.vx + Math.sin(ice.way) * m.vy) : 0,
            ice,
            dt,
          )
        : 0;
    icy.rides = ice && slipping ? veers(ice, wish.side) : null;
    if (ice && icy.rides !== null) {
      if (!was) {
        input.walks();
        rumble("landing", 0.25, 0.35, 400);
      }
      state.squat = {
        ...state.squat,
        down: true,
        flat: false,
        press: null,
        slide: { t: Math.min(SAT_BY, state.squat.slide?.t ?? 0), way: icy.rides, from: slipping },
      };
    } else if (was) state.squat = gotUp({ ...state.squat, slide: null }, { room: headroom() });
  };
  const walks = ({ dt, wish, room, ride, perch }: Moment): void => {
    const swims =
        ride === null && !room && !state.flying && !state.aloft && barred() && me.lift <= 0 && drowned(me.x, me.y),
      high = !room && !perch && state.aloft && me.lift > 0.5,
      airs = !state.aloft && state.fall !== 0,
      top = airs
        ? Math.max(state.pace, Math.hypot(m.vx, m.vy))
        : high
          ? paceAt(me.lift, wish.hurry, state.boost) * trained("flying", "pace")
          : THREE.MathUtils.lerp(
              THREE.MathUtils.lerp(state.pace, crouch.pace, state.squat.much),
              crouch.flat.pace,
              state.squat.lies,
            );
    sledges(dt, wish, !room && !perch && !high && !airs);
    if (state.squat.slide) {
      const { way } = state.squat.slide,
        v = slipping || slid(state.squat.slide);
      m.vx = Math.cos(way) * v;
      m.vy = Math.sin(way) * v;
      m.face = way;
    } else
      walk(
        high ? GLIDE : airs ? AIRS : rows.walk,
        m,
        kneels(state.stage) ? { ...wish, ahead: 0, side: 0 } : wish,
        swims ? swimPace(wish.hurry) : top * (powers.holds ? able.lifts.pace : 1),
        view.away() > 0.5,
        dt,
      );
  };
  return { walks, sliding: () => slipping };
};
