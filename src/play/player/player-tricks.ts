import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { lost as loses, slides } from "../tricks/bail-slide.ts";
import { tricks } from "../tricks/index.ts";
import { stops, type Trick, thrownBy } from "../tricks/rules.ts";
import { deeds as stunts } from "../tricks/trick-rewards.ts";
import type { playerJumpingAndCrouching } from "./jumping-and-crouching.ts";
import { G, type Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import type { PlayerState } from "./player-state.ts";
import type { Stride } from "./stride.ts";
import { gets as upAgain } from "./tumble.ts";

const TAP = 0.25,
  TAPPED = 0.3,
  SPRINGS = 1.5;

interface Needs {
  m: Motion;
  photo: ReturnType<typeof photography>;
  stunt: ReturnType<typeof playerJumpingAndCrouching>["stunt"];
  bounds: ReturnType<typeof playerJumpingAndCrouching>["bounds"];
  rest: () => number;
  surface: (x: number, y: number, z: number) => number;
  throws: (sx: number, sy: number, up: number, lies?: number, shaped?: boolean, trips?: boolean) => boolean;
}

export const playerTricks = (state: PlayerState, needs: Needs) => {
  const { m, photo, stunt, bounds, rest, surface, throws } = needs;
  let mute = false;
  const spills = (row: Trick, ride: Vehicle): void => {
    const [keeps, up] = thrownBy(row),
      { vx: sx, vy: sy } = m;
    state.spilt = loses(
      ride,
      { x: me.x, y: me.y, z: (state.eye ?? 0) + rest(), face: m.face, vx: sx, vy: sy },
      m.lean < 0 ? -1 : 1,
    );
    if (!throws(sx * keeps, sy * keeps, up, undefined, false, true)) state.spilt = null;
  };
  return (stride: Stride): void => {
    const { dt, ride } = stride;
    if (state.spilt)
      state.spilt = state.fling
        ? slides(state.spilt, upAgain(state.fling), me, (x, y) => surface(x, y, (state.eye ?? 0) + me.lift + 1), dt)
        : null;
    if (state.taps !== null && !input.pushed("jump")) {
      if (ride && uni.uT.value - state.taps < TAP) bounds(TAPPED);
      state.taps = null;
    }
    const now = ride && !photo.left && !state.trip && !m.down ? stunt(ride) : null,
      { began, end } = now ? tricks.step(dt, now) : {},
      deaf =
        tricks.now() !== null ||
        (now !== null && now.hop && now.air) ||
        (mute && Math.hypot(...input.stick("look")) > 0.3),
      wheel = tricks.row()?.holds;
    stride.deaf = deaf;
    stride.wheel = wheel;
    if (!now) tricks.stops();
    if (began?.up && state.fall > 0)
      state.fall = Math.max(
        state.fall,
        Math.min(state.fall + SPRINGS, Math.sqrt(2 * G * Math.max(0, began.up - me.lift + rest()))),
      );
    mute = deaf;
    if (tricks.holds()) {
      const less = Math.exp(-stops * dt);
      m.vx *= less;
      m.vy *= less;
    }
    if (end?.how === "landed") stunts.landed(end.row, end.t);
    else if (end && ride) {
      spills(end.row, ride);
      stunts.missed();
    }
  };
};
