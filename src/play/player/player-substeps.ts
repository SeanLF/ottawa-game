import * as THREE from "three";
import { happen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { later } from "../flying/landing-stages.ts";
import type { Footing as FallFooting } from "./fall-detection.ts";
import { fell as fallFrom } from "./fall-detection.ts";
import type { Vehicle, Wish } from "./move.ts";
import type { PlayerState } from "./player-state.ts";
import seatingRows from "./seating.json" with { type: "json" };
import type { seating } from "./seating.ts";
import type { Stride } from "./stride.ts";

interface Needs {
  sitting: ReturnType<typeof seating>;
  footingAt: () => FallFooting | null;
  once: (dt: number, wish: Wish, up: number, most: number) => void;
  settle: (dt: number, room: Inside | null, ride: Vehicle | null) => void;
}

export const playerSubsteps = (state: PlayerState, needs: Needs) => {
  const { sitting, footingAt, once, settle } = needs;
  const stopFalling = (): void => {
    state.fall = 0;
  };
  const falling = ({ dt, n, wish, helpless, most, controls: { up } }: Stride): void => {
    for (let k = 0; k < n; k += 1) {
      wish.look = me.look;
      const was = footingAt();
      once(dt / n, wish, helpless ? 0 : up, most);
      const now = footingAt();
      if (!was || !now || (up > 0.1 && state.aloft && !state.drop)) {
        state.descent = null;
        continue;
      }
      const { from, event } = fallFrom(state.descent, was, now);
      state.descent = from;
      if (event) happen("fell", event.kind, event.much);
    }
  };
  const moves = (stride: Stride): void => {
    const { dt, room, ride, going, n, controls } = stride,
      { pad, side, ahead, up } = controls;
    state.touches = [];
    state.stage = later(state.stage, going > 0.2, dt);
    const drove = sitting.now?.seat.on;
    if (drove?.steer !== undefined) drove.steer = side;
    if (drove?.wish !== undefined) drove.wish = THREE.MathUtils.clamp(ahead + (pad ? up : 0), -1, 1);
    if (sitting.now)
      sitting.step(
        dt,
        drove?.wish === undefined && (going > seatingRows.rise || (up > 0.1 && !drove?.rings)),
        stopFalling,
      );
    else falling(stride);
    offered.within = sitting.now !== null && sitting.now.seat.on !== undefined && sitting.now.way.foot === 1;
    offered.boards = sitting.now !== null && sitting.now.seat.on !== undefined && !sitting.now.up && !offered.within;
    if (!n && !sitting.now) settle(1, room, ride);
  };
  const measures = ({ dt, x0, y0, z0 }: Stride): void => {
    if (dt) {
      const k = 1 - Math.exp(-6.3 * dt),
        own = sitting.now?.seat.on && sitting.now.way.foot === 1 ? 0 : 1 / dt;
      state.vx += ((me.x - x0) * own - state.vx) * k;
      state.vy += ((me.y - y0) * own - state.vy) * k;
      state.rise += (((state.eye ?? 0) + me.lift - z0) / dt - state.rise) * k;
    }
    state.wrote = me.look;
  };
  return { moves, measures };
};
