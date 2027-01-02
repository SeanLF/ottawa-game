import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { input } from "../../base/core/controls.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { glass } from "../drinking/drink-state.ts";
import { drifts } from "../drinking/rules.ts";
import { aces, NONE as RESTS } from "./aerobatics.ts";
import { leaving } from "./dismount-request.ts";
import type { dogTeam } from "./dog-team.ts";
import { crowdPace, steered, steps, type Vehicle, type Wheels } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import { LOW } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Stride } from "./stride.ts";
import { wished } from "./vehicle-input.ts";

interface Needs {
  m: Motion;
  photo: ReturnType<typeof photography>;
  own: (ride: Vehicle) => Wheels;
  dogs: ReturnType<typeof dogTeam>;
  nearby: ReturnType<typeof nearbyScene>["current"];
  gather: ReturnType<typeof nearbyScene>["gather"];
  upright: () => number;
  lowers: (dt: number, runs: boolean) => void;
}

export const playerWishes = (state: PlayerState, needs: Needs) => {
  const { m, photo, own, dogs, nearby, gather, upright, lowers } = needs;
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
  return wishes;
};
