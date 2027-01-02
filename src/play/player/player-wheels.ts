import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { backing, heading, looksBack } from "./backing.ts";
import { gripOn, onto } from "./grip.ts";
import { rumble } from "./haptics.ts";
import { roll, type Vehicle, type Wheels, type Wish } from "./move.ts";
import type { PlayerState } from "./player-state.ts";
import { turned as spun, type Twist } from "./shoved.ts";

const SWUNG = 0.75;

interface Needs {
  m: Motion;
  twist: Twist;
  surface: (x: number, y: number, z: number) => number;
  onIce: (x: number, y: number) => boolean;
  own: (ride: Vehicle) => Wheels;
  rest: () => number;
  falls: (dt: number, base: number) => void;
}

export const playerWheels = (state: PlayerState, needs: Needs) => {
  const { m, twist, surface, onIce, own, rest, falls } = needs;
  let since = 0;
  return (dt: number, ride: Vehicle, wish: Wish, most: number): void => {
    const row: Wheels = own(ride),
      base = rest(),
      face = m.face,
      c = Math.cos(face),
      s = Math.sin(face);
    state.skated = ride === "skates" ? chute.skates(m, me, wish, (state.eye ?? 0) + me.lift, dt) : null;
    if (state.skated !== null) {
      state.fall = 0;
      me.look += wrap(m.face - face);
      if (state.quiet > 0.9) me.look += wrap(m.face - me.look) * (1 - Math.exp(-1.6 * dt));
      return;
    }
    if (me.lift > base + 0.02 || state.fall > 0) {
      falls(dt, base);
      return;
    }
    me.lift = base;
    state.fall = 0;
    const z = (state.eye ?? 0) + me.lift,
      slope =
        base || state.eye === null
          ? 0
          : THREE.MathUtils.clamp(
              (surface(me.x + c * 0.9, me.y + s * 0.9, z) - surface(me.x - c * 0.9, me.y - s * 0.9, z)) / 1.8,
              -0.25,
              0.25,
            );
    const upright = !m.down;
    const hold = gripOn({
      snow: uni.uSeason.value.x,
      wet: uni.uWet.value,
      ice: onIce(me.x, me.y),
      glaze: uni.uIce.value,
      speed: Math.hypot(m.vx, m.vy),
    });
    roll(row.engine ? { ...row, engine: onto(row.engine, hold) } : row, m, wish, { slope, most }, dt);
    spun(m, twist, dt);
    if (upright && m.down) rumble("tip", 1, 1, 320);
    const turned = wrap(m.face - face),
      speed = Math.hypot(m.vx, m.vy);
    const swung = ride && own(ride).engine && speed > 3 ? m.drift * SWUNG : 0;
    me.look += turned * (1 - swung);
    since =
      row.engine && world.get().camera !== "eyes"
        ? backing(since, m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face), dt)
        : 0;
    if ((speed > 1.2 || since) && (state.quiet > 0.9 || swung))
      me.look +=
        wrap(m.face + looksBack(since) + wrap(heading(m.vx, m.vy, m.face) - m.face) * swung - me.look) *
        (1 - Math.exp(-(state.quiet > 0.9 ? 2.4 : 1.2) * dt));
  };
};
