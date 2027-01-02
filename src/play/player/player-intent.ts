import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { me, still, uni, wrap } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { glass } from "../drinking/drink-state.ts";
import { aims, drifts } from "../drinking/rules.ts";
import { emotes } from "../emotes/index.ts";
import { flyers } from "../flying/flight-physics.ts";
import { tricks } from "../tricks/index.ts";
import { aces, NONE as RESTS } from "./aerobatics.ts";
import type { Smash } from "./camera-subject.ts";
import { crouched } from "./crouch.ts";
import { leaving } from "./dismount-request.ts";
import type { dogTeam } from "./dog-team.ts";
import { hold } from "./held-item.ts";
import { crowdPace, steered, steps, type Vehicle, type Wheels } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import { LOW, steady } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { seating } from "./seating.ts";
import { small } from "./shrink-state.ts";
import type { Stride } from "./stride.ts";
import { pilot, wished } from "./vehicle-input.ts";

const SURE: readonly [number, number] = [0, 0];

interface Needs {
  m: Motion;
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  own: (ride: Vehicle) => Wheels;
  bound: () => boolean;
  dwells: () => Smash | null;
  dogs: ReturnType<typeof dogTeam>;
  nearby: ReturnType<typeof nearbyScene>["current"];
  gather: ReturnType<typeof nearbyScene>["gather"];
  upright: () => number;
  lowers: (dt: number, runs: boolean) => void;
}

export const playerIntent = (state: PlayerState, needs: Needs) => {
  const { m, sitting, photo, own, bound, dwells, dogs, nearby, gather, upright, lowers } = needs;
  const steer = pilot();
  const wavers = { side: 0, up: 0 };
  const reads = (stride: Stride): void => {
    const { dt, ride } = stride;
    const driven = input.read(still || hold.down);
    const controls = steer(driven, Boolean(ride && own(ride).whip), dt, () => {
        const pad = input.device() === "pad",
          steers =
            jet.now && !photo.left
              ? jet.run.craft === "rotor"
                ? "rotor"
                : "plane"
              : ride
                ? "ride"
                : state.flying && !state.drop && !photo.left && !flyers[world.get().fly].buoy
                  ? "air"
                  : "feet",
          means = ride || jet.now || sitting.now?.seat.on ? "drives" : "flies";
        return { pad, steers, means, lift: me.lift };
      }),
      { side, ahead } = controls,
      helpless =
        state.fling !== null ||
        small.sat !== null ||
        small.led !== null ||
        bound() ||
        tricks.holds() ||
        emotes.stands() ||
        dwells() !== null,
      going = Math.min(1, Math.hypot(ahead, side)),
      calm = photo.left ? photo.lookSpeed : (hold.now?.calm?.() ?? 1),
      x0 = me.x,
      y0 = me.y,
      z0 = (state.eye ?? 0) + me.lift;
    stride.controls = controls;
    stride.helpless = helpless;
    stride.going = going;
    stride.calm = calm;
    stride.x0 = x0;
    stride.y0 = y0;
    stride.z0 = z0;
    const [strays, nods] = hold.now && !steady() ? aims(glass.had(), uni.uT.value) : SURE,
      soon = 1 - Math.exp(-4 * dt),
      { hand } = crouched(),
      drags = (strays * hand - wavers.side) * soon,
      bobs = (nods * hand - wavers.up) * soon;
    stride.drags = drags;
    stride.bobs = bobs;
  };
  const looks = (stride: Stride): void => {
    const { dt, ride, going, calm, drags, bobs, deaf } = stride,
      { lookX, lookY, hurry } = stride.controls;
    wavers.side += drags;
    wavers.up += bobs;
    state.wrote += drags;
    me.look += drags - (deaf ? 0 : lookX) * 1.9 * dt * calm;
    me.tilt = THREE.MathUtils.clamp(me.tilt + bobs + (deaf ? 0 : lookY) * 1.3 * dt * calm, -1.45, 1.45);
    state.quiet =
      lookX || (ride && hold.now?.aims()) || Math.abs(wrap(me.look - state.wrote)) > 1e-4 ? 0 : state.quiet + dt;
    state.boost = hurry && going > 0.8 && me.lift > 6 ? state.boost + dt : 0;
  };
  const wishes = (stride: Stride): void => {
    const { dt, room, ride, helpless, going, wheel, controls } = stride,
      { side, pushed, lookY, heldTrigger, hurry } = controls;
    gather(me, m, { room, eye: state.eye, roofed: state.roofed, hop: state.hop, bodyHeight: upright() }, dt);
    lowers(dt, hurry && going > 0.5);
    const drives = ride !== null && (own(ride).engine !== undefined || own(ride).motor === true);
    state.ace =
      jet.now && !photo.left && !helpless
        ? aces.hands({
            side,
            along: pushed,
            look: lookY,
            trigger: heldTrigger,
            tilt: me.tilt,
            lift: me.lift,
            t: uni.uT.value,
          })
        : RESTS;
    const wish = wished(
      controls,
      { helpless, drives, wheel },
      {
        hand: () => input.hold("jump"),
        side: (trick) =>
          trick || ride
            ? steered(glass.steers(side))
            : jet.now
              ? glass.steers(side)
              : me.lift > LOW || photo.left
                ? side
                : THREE.MathUtils.clamp(side + drifts(glass.had(), uni.uT.value) * going, -1, 1),
        look: () => me.look,
      },
    );
    if (ride && leaving.brake === ride) {
      const gas = wish.go > 0.2 || wish.ahead > 0.2;
      if (gas && !leaving.gas) leaving.brake = null;
      else {
        leaving.gas = gas;
        wish.go = 0;
        wish.brake = 1;
        wish.ahead = 0;
      }
    }
    const speed = Math.hypot(m.vx, m.vy),
      most = ride
        ? Math.min(
            hurry ? Infinity : crowdPace(own(ride), m, me.x, me.y, nearby.people),
            dogs.pulled(own(ride), wish, dt),
          )
        : Infinity,
      n = dt ? steps(dt, speed, me.lift > LOW ? 1 : 0.3) : 0;
    stride.wish = wish;
    stride.most = most;
    stride.n = n;
  };
  return { reads, looks, wishes };
};
