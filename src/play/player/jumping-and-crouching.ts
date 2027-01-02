import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { HEAD, tall } from "../../base/core/solid-registry.ts";
import { hush, note } from "../../base/core/ui-store.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { lidAt } from "../../place/buildings/passages/index.ts";
import { roofAt } from "../../place/ground/underground/index.ts";
import { offered, type Seat } from "../../place/street/sitting/seat-registry.ts";
import { years } from "../character/current-character.ts";
import { emotes } from "../emotes/index.ts";
import { opened } from "../flying/parachute-rules.ts";
import { trained } from "../skills/index.ts";
import { tricks } from "../tricks/index.ts";
import type { Now } from "../tricks/rules.ts";
import { aces } from "./aerobatics.ts";
import { type Facts as Afoot, crouch, rises as gotUp, next as lowered, tapped } from "./crouch.ts";
import { rumble } from "./haptics.ts";
import { PULL } from "./leaps.ts";
import { G, type Vehicle, type Wheels } from "./move.ts";
import type { photography } from "./photo.ts";
import { SAYS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { seating } from "./seating.ts";
import { NEAR } from "./treads.ts";

interface Needs {
  m: Motion;
  riding: () => Vehicle | null;
  own: (ride: Vehicle) => Wheels;
  photo: ReturnType<typeof photography>;
  sitting: ReturnType<typeof seating>;
  afoot: (runs?: boolean) => Afoot;
  rest: () => number;
  indoors: () => Inside | null;
}

const LEAP = Math.sqrt(2 * PULL * 1.2);

export const playerJumpingAndCrouching = (state: PlayerState, needs: Needs) => {
  const { m, riding, own, photo, sitting, afoot, rest, indoors } = needs;
  const sit = (to: Seat | null): boolean => {
    if (
      to &&
      (sitting.now || photo.left || state.trip || state.fling || riding() || state.eye === null || me.lift > 0.5)
    )
      return false;
    const sat = sitting.sit(to);
    if (to && sat) state.hop = 0;
    return sat;
  };
  const headroom = (): number => {
    const z = (state.eye ?? 0) + me.lift,
      lids = indoors() ? [] : [lidAt(me.x, me.y, z), roofAt(me.x, me.y, z)];
    return Math.min(tall.under(me.x, me.y, z) + HEAD - z, ...lids.map((lid) => (lid === null ? Infinity : lid - z)));
  };
  const crouches = (): boolean => {
    const was = state.squat;
    state.squat = tapped(state.squat, afoot(), m);
    if (state.squat.down && !was.down) input.walks();
    if (state.squat.slide) rumble("landing", 0.25, 0.35, crouch.slide.lasts * 600);
    return was.down || state.squat.down;
  };
  const lowers = (dt: number, runs: boolean): void => {
    const was = state.squat,
      facts = afoot(runs);
    state.squat = lowered(state.squat, facts, dt);
    if (!was.press || state.squat.press || !state.squat.down || state.squat.flat) return;
    if (!facts.holds && was.press.up) note({ symbol: "", says: "Too low to stand up here" }, SAYS);
    if (facts.holds && emotes.now() === null && !facts.lies)
      note({ symbol: "", says: "Too steep to lie down here" }, SAYS);
  };
  const stunt = (ride: Vehicle): Now => {
    const [ax, ay] = input.stick("look"),
      [bx, by] = input.stick("walk"),
      pad = input.device() === "pad",
      brakes = pad ? input.hold("sink") > 0.5 : by < -0.3,
      way: [number, number] = Math.hypot(ax, ay) > 0.3 ? [ax, ay] : [bx, brakes ? 1 : pad ? Math.min(0, by) : 0];
    return { ride, speed: Math.hypot(m.vx, m.vy), air: me.lift > rest() + 0.03, hop: input.hold("jump") > 0.5, way };
  };
  const hops = (): void => {
    if (!state.hop && !state.trip) {
      state.hop = 0.001;
      state.jumped = true;
      if (state.stage?.act === "crouch") state.stage = null;
      state.leap = LEAP * Math.sqrt(trained("running", "jump") * years().hop);
      happen("jumped");
    }
  };
  const bounds = (high: number): void => {
    if (me.lift > rest() + 0.02 || m.down) return;
    state.fall = Math.sqrt(2 * G * high);
    me.lift += 0.01;
    rumble("jump", 0.1, 0.25, 60);
  };
  const jump = () => {
    if (state.blown !== null) return true;
    const ride = riding();
    if (jet.now && !photo.left) return aces.hops(input.stick("walk")[0]);
    if (photo.left) return false;
    if (state.drop) {
      if (state.drop.act === "falls") {
        state.drop = opened(state.drop);
        hush();
        rumble("wind", 1, 1, 420);
      }
      return true;
    }
    if (sitting.now?.seat.on?.rings && offered.within) {
      sitting.now.seat.on.rings();
      return true;
    }
    if (sitting.now) {
      if (sitting.now.seat.on?.open === false && offered.within) sitting.now.seat.on.tries = true;
      else sit(null);
      return true;
    }
    if (ride && !m.down && tricks.press(stunt(ride))) return true;
    if (ride && (own(ride).engine || own(ride).motor)) {
      state.taps = own(ride).motor ? uni.uT.value : null;
      return true;
    }
    if (ride) {
      bounds(own(ride).hop);
      return true;
    }
    if (me.lift > rest() + NEAR) return false;
    if (state.squat.flat) {
      state.squat = gotUp(state.squat, { room: headroom() });
      return true;
    }
    if (state.squat.down && headroom() < crouch.stands) return true;
    hops();
    return true;
  };

  return { headroom, crouches, lowers, sit, stunt, hops, bounds, jump };
};
