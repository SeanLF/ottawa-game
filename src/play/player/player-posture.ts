import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { strides } from "../character/current-character.ts";
import { lands } from "../flying/landing-stages.ts";
import { feet } from "../skills/index.ts";
import type { playerBalloonAndParachute } from "./balloon-and-parachute.ts";
import { crouch } from "./crouch.ts";
import { taken } from "./current-vehicle.ts";
import { PULL } from "./leaps.ts";
import type { Moment } from "./moment.ts";
import { build, rows, type Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { LOW, STEP_UP } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import { NEAR, reaches, STEP, strolls } from "./treads.ts";

const FALLING = 4,
  GUARDS = { ...rows.walk, ...rows.skates.guards };

interface Needs {
  m: Motion;
  photo: ReturnType<typeof photography>;
  headroom: () => number;
  rest: () => number;
  indoors: () => Inside | null;
  riding: () => Vehicle | null;
  falls: (dt: number, base: number) => void;
  drops: ReturnType<typeof playerBalloonAndParachute>["drops"];
  climbs: ReturnType<typeof playerBalloonAndParachute>["climbs"];
  balloon: () => boolean;
  laced: () => boolean;
}

export const playerPosture = (state: PlayerState, needs: Needs) => {
  const { m, photo, headroom, rest, indoors, riding, falls, drops, climbs, balloon, laced } = needs;
  const measures = (moment: Moment): void => {
    const { wish } = moment;
    const room = indoors(),
      ride = riding(),
      articulated = ride === "articulated" ? taken.now : null,
      from = articulated ? { x: me.x, y: me.y, face: m.face } : null,
      going = Math.min(1, Math.hypot(wish.ahead, wish.side)),
      lift0 = me.lift;
    const floor0 = room || state.trip || photo.left ? 0 : rest(),
      perch = floor0 > 0 && !state.aloft && !state.fall && me.lift < floor0 + STEP.down;
    state.roofed = perch;
    state.strolled = strolls(
      state.strolled,
      Boolean(state.aloft || state.hop || state.fall > 0),
      !state.fall && me.lift <= 0,
    );
    state.takes = perch
      ? ride
        ? STEP_UP
        : reaches(perch, state.strolled)
      : !ride && !state.aloft && state.fall < 0
        ? STEP.holds
        : NEAR;
    moment.room = room;
    moment.ride = ride;
    moment.articulated = articulated;
    moment.from = from;
    moment.going = going;
    moment.lift0 = lift0;
    moment.perch = perch;
  };
  const hops = (moment: Moment): void => {
    const { dt, wish, room, ride } = moment;
    let { up } = moment;
    if (room || (up > 0 && state.squat.down && headroom() < crouch.stands)) up = 0;
    if (state.hop && up > 0) {
      me.lift += state.hop;
      state.hop = 0;
    }
    if (state.hop) {
      state.hop = Math.max(0, state.hop + state.leap * dt);
      state.leap -= PULL * dt;
    }
    if (!ride) m.jolt = 0;
    if (state.drop && (state.aloft || room || ride || state.trip || state.fling)) {
      state.drop = null;
      m.lean = 0;
    }
    if (room) {
      state.aloft = false;
      if (photo.left || state.trip) me.lift = 0;
      else if (!ride) falls(dt, 0);
    } else if (state.drop && !photo.left) drops(state.drop, dt, wish, up);
    else if (!ride) climbs(dt, up);
    moment.up = up;
  };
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
  return (moment: Moment): void => {
    const { dt, wish } = moment;
    measures(moment);
    hops(moment);
    soars(moment);
    const { going } = moment;
    state.pace = build(laced() ? GUARDS : strides(feet(rows.walk)), state.pace, wish.hurry && going > 0.5, dt);
  };
};
