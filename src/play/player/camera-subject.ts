import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import type { Lying } from "../../life/physics/player-ragdoll.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Shot } from "./camera-rig.ts";
import { overrideShot, seatedShot, travelShot } from "./camera-shot.ts";
import { hold } from "./held-item.ts";
import { rows, type Vehicle, type Wheels } from "./move.ts";
import type { photography } from "./photo.ts";
import { brow, LOW } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { type seating, sunk } from "./seating.ts";
import { satAt, small } from "./shrink-state.ts";
import type { Trip } from "./trip.ts";
import { gets as upAgain } from "./tumble.ts";

const SEATED = 0.78,
  OVER = 0.3,
  LOW_HEAD = 0.24;

export interface Smash {
  t: number;
  x: number;
  y: number;
  z: number;
  tilt: number;
  shot: Shot;
}

export interface Subject {
  dt: number;
  room: Inside | null;
  ride: Vehicle | null;
  top: number;
  up3: boolean;
  rush: Trip["rush"];
  wide: number;
  wreckage: Smash | null;
  fallen: boolean;
  shot: Shot;
  body: ReturnType<typeof tumbling.his.now> | null;
  inside: Lying["eyes"] | null;
  home: number;
  seen: number | null;
}

interface Needs {
  ways: Ways;
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  own: (ride: Vehicle) => Wheels;
  rest: () => number;
  laced: () => boolean;
  shotOf: (ride: Vehicle) => Shot;
  dwells: () => Smash | null;
  full: (rush: NonNullable<Trip["rush"]>) => number;
}

export const cameraSubject = (state: PlayerState, needs: Needs) => {
  const { ways, sitting, photo, own, rest, laced, shotOf, dwells, full } = needs;
  const { mall } = ways;
  const subject: Subject = {
    dt: 0,
    room: null,
    ride: null,
    top: 0,
    up3: false,
    rush: undefined,
    wide: 0,
    wreckage: null,
    fallen: false,
    shot: "eyes",
    body: null,
    inside: null,
    home: 0,
    seen: null,
  };
  const heightOf = (ride: Vehicle | null): number =>
    sitting.now
      ? THREE.MathUtils.lerp(sitting.now.low + brow(), sitting.now.seat.z + SEATED, sunk(sitting.now))
      : (state.eye ?? 0) +
        brow() * (1 - 0.55 * satAt(small.sat)) +
        me.lift +
        state.hop -
        photo.low +
        (ride ? own(ride).hover : laced() ? rows.skates.hover : 0);
  const chooses = (): void => {
    const { room, ride, up3 } = subject,
      { camera: chosen } = world.get(),
      rush = state.trip?.rush,
      wide = rush ? full(rush) : 0,
      wreckage = dwells(),
      fallen = state.fling?.lies === Infinity && !wreckage;
    subject.rush = rush;
    subject.wide = wide;
    subject.wreckage = wreckage;
    subject.fallen = fallen;
    subject.shot =
      overrideShot(Boolean(photo.left), state.blown !== null, wreckage?.shot ?? null, fallen) ??
      (rush || hold.down || (sitting.now?.seat.on && sitting.now.way.foot === 1)
        ? seatedShot(chosen === "shoulder", (sitting.now?.seat.on?.camera ?? null) as Shot | null)
        : travelShot(
            chosen === "shoulder",
            Boolean(room || mall()?.close(me.x, me.y)),
            state.flying || up3,
            ride ? shotOf(ride) : null,
            Boolean(state.fling?.thrown),
          ));
  };
  const rides = (): void => {
    const { top, shot, fallen } = subject,
      body = state.fling?.thrown ? tumbling.his.now() : null,
      inside = body && shot === "eyes" && !fallen ? body.eyes : null,
      home = upAgain(state.fling);
    subject.body = body;
    subject.inside = inside;
    subject.home = home;
    subject.seen = inside
      ? THREE.MathUtils.lerp(Math.max(inside.z, body!.z + LOW_HEAD), top, home ** 4)
      : body
        ? THREE.MathUtils.lerp(body.z + body.chest + OVER, top, home)
        : null;
  };
  return (dt: number, room: Inside | null, ride: Vehicle | null): Subject => {
    subject.dt = dt;
    subject.room = room;
    subject.ride = ride;
    subject.top = heightOf(ride);
    subject.up3 =
      !ride && (state.aloft || state.flew || state.trip !== null) && me.lift > LOW && Math.abs(me.lift - rest()) > 0.5;
    chooses();
    rides();
    return subject;
  };
};
