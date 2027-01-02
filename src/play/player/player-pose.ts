import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { sky } from "../flying/balloon-controls.ts";
import type { Fly } from "../flying/flight-physics.ts";
import { waits } from "../rides/surface-needs.ts";
import { tricks } from "../tricks/index.ts";
import type { rig } from "./camera-rig.ts";
import { UPRIGHT } from "./crouch.ts";
import { taken } from "./current-vehicle.ts";
import type { dogTeam } from "./dog-team.ts";
import type { Air } from "./leaps.ts";
import { rows, type Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { LOW } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { powers, sneezing } from "./powers.ts";
import type { rideFooting } from "./ride-footing.ts";
import { type seating, sunk } from "./seating.ts";
import { satAt, small } from "./shrink-state.ts";
import { STEP } from "./treads.ts";
import { flat, gets as upAgain } from "./tumble.ts";

interface Needs {
  m: Motion;
  view: ReturnType<typeof rig>;
  camera: Ways["camera"];
  footing: ReturnType<typeof rideFooting>;
  dogs: ReturnType<typeof dogTeam>;
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  surface: (x: number, y: number, z: number) => number;
  riding: () => Vehicle | null;
  indoors: () => Inside | null;
  rest: () => number;
  balloon: () => boolean;
}

export const playerPose = (state: PlayerState, needs: Needs) => {
  const { m, view, camera, footing, dogs, sitting, photo, surface, riding, indoors, rest, balloon } = needs;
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
  const pose = () => ({
    trips: state.trip !== null,
    sat: satAt(small.sat),
    led: small.led,
    power: {
      floats: !photo.left && state.aloft && balloon(),
      holds: powers.holds,
      ...sneezing(powers.sneeze),
    },
    squat: photo.left ? UPRIGHT : state.squat,
    air: leaps(),
    flat: flat(state.fling),
    flung: state.fling?.thrown ?? null,
    gets: upAgain(state.fling),
    way: state.fling?.way ?? 0,
    x: photo.left?.x ?? me.x,
    y: photo.left?.y ?? me.y,
    z: photo.left ? photo.left.eye + photo.left.lift : (state.eye ?? 0) + me.lift + state.hop,
    face: photo.left?.face ?? m.face,
    lean: m.lean,
    down: m.down,
    jolt: m.jolt,
    drift: m.drift,
    grinds: Math.max(0, ...state.touches.map((c) => c.along)),
    beat: m.beat,
    stop: m.stop,
    on: footing.now,
    bend: m.bend,
    joint: taken.now?.joint,
    line: dogs.line,
    under: (x: number, y: number) => surface(x, y, (state.eye ?? 0) + me.lift + 1),
    ride: photo.left ? null : riding(),
    trick: photo.left ? null : tricks.now(),
    lost: photo.left ? null : state.spilt,
    laced: laced(),
    speed: photo.left ? 0 : Math.hypot(state.vx, state.vy),
    goes: photo.left ? { x: 0, y: 0 } : { x: state.vx, y: state.vy },
    ahead: m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face),
    high: !photo.left && me.lift - rest() > LOW,
    stands: !photo.left && !state.flying && !state.aloft && me.lift - rest() < STEP.down,
    rise: photo.left ? 0 : state.rise,
    drop: photo.left ? null : state.drop,
    fly: (!photo.left && balloon() && !state.drop
      ? null
      : state.drop && !photo.left
        ? "arms"
        : state.flying
          ? world.get().fly
          : ((sky.up && (state.flew || state.aloft || state.trip)) ||
                (state.stage && (state.flew || state.stage.act !== "lands"))) &&
              !photo.left
            ? "arms"
            : null) as Fly | null,
    stage: photo.left ? null : state.stage,
    sits:
      sitting.now && !photo.left && (!sitting.now.seat.on || sunk(sitting.now) > 0)
        ? {
            down: sunk(sitting.now),
            low: sitting.now.low,
            z: THREE.MathUtils.lerp(sitting.now.low, sitting.now.seat.z, sunk(sitting.now)),
            high: sitting.now.seat.high ?? sitting.now.seat.z - sitting.now.low,
          }
        : null,
    falls: sky.up && !state.flying && !state.stage && !state.trip && !photo.left && !state.drop,
    far: photo.left ? Math.hypot(me.x - photo.left.x, me.y - photo.left.y) : view.away(),
    eyes: photo.left ? null : camera.position,
    known: state.eye !== null && state.blown === null,
  });
  return { laced, leaps, pose };
};
