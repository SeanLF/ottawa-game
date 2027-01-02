import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import type { Slides } from "../crashes/car-collisions.ts";
import { sitsFor } from "../crashes/rail-return.ts";
import { parkedSpan } from "../damage/parked-damage.ts";
import { rearOf } from "../public-transport/articulation.ts";
import { type Ground, heightOf, type Parked, type Ride, type Sunk } from "./ride.ts";
import { ONE } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import { heft } from "./vehicle-weight.ts";

interface Needs {
  standing: (face?: number) => Motion;
  rides: Ride[];
  parked: Parked[];
  lays: (one: Parked) => boolean;
  unpark: (one: Parked) => void;
  place: THREE.Matrix4;
  world: Ground;
}

export const knockedVehicles = (state: TrafficState, needs: Needs) => {
  const { standing, rides, parked, lays, unpark, place, world } = needs;
  const GIVES = 1.2,
    ALONG = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const shove = (r: Ride, vx: number, vy: number, stands: number): void => {
    if (!r.free) r.hit = { x: r.hit?.x ?? 0, y: r.hit?.y ?? 0, vx, vy, until: state.clock + stands };
  };
  const nudge = (r: Ride, dx: number, dy: number): void => {
    if (r.free) {
      r.free.x += dx;
      r.free.y += dy;
      r.x += dx;
      r.y += dy;
      return;
    }
    const back = Math.min(0, dx * r.dx + dy * r.dy),
      gives = Math.min(-back, Math.max(0, r.s + r.rear));
    r.s -= gives;
    dx += r.dx * gives;
    dy += r.dy * gives;
    r.hit = {
      x: (r.hit?.x ?? 0) + dx,
      y: (r.hit?.y ?? 0) + dy,
      vx: 0,
      vy: 0,
      until: Math.max(r.hit?.until ?? 0, state.clock + GIVES),
    };
    r.x += dx - r.dx * gives;
    r.y += dy - r.dy * gives;
  };
  const settles = (r: Ride): void => {
    if (!r.free) return;
    const until = state.clock + sitsFor(r.own);
    Object.assign(r, {
      v: 0,
      wait: 0,
      over: 0,
      off: 0,
      lost: true,
      free: { ...r.free, m: standing(r.free.m.face) },
      halt: r.halt?.as === "bumped" && r.halt.until > until ? r.halt : { until, as: "bumped" },
    });
  };
  const astray = (r: Ride): void => {
    Object.assign(r, {
      free: { x: r.x, y: r.y, m: standing(Math.atan2(r.dy, r.dx)) },
      turn: null,
      lost: true,
      v: 0,
      wait: 0,
    });
  };
  const sinking: Sunk = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false },
    tilted = (
      one: Sunk,
      at: readonly [number, number, number],
      turn: readonly [number, number, number, number],
    ): void => {
      one.at.set(...at);
      one.turn.set(...turn).multiply(ALONG);
    };
  const slides = (box: object): Slides | null => {
    const r = rides.find((one) => one === box);
    if (r) {
      if (r.fleet !== "cars" || r.team || r.crew || (r.free && !r.lost)) return null;
      const { model, front, rear, wide, x, y, z } = r,
        face = Math.atan2(r.dy, r.dx);
      return {
        model,
        heavy: heft(r),
        front,
        rear,
        wide,
        x,
        y,
        z,
        face,
        vx: r.dx * r.v,
        vy: r.dy * r.v,
        begins: () => {
          r.free = { x, y, m: standing(face) };
          r.hit = undefined;
          r.lost = undefined;
          r.turn = null;
          r.over = 0;
        },
        moves: (nx, ny, turn, vx, vy) => {
          if (r.free) {
            Object.assign(r.free, { x: nx, y: ny });
            Object.assign(r.free.m, { face: turn, vx, vy });
          }
        },
        rests: () => {
          r.sunk = undefined;
          settles(r);
        },
        sinks: (at, turn) => {
          r.sunk ??= { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false };
          tilted(r.sunk, at, turn);
          if (r.free) Object.assign(r.free, { x: at[0], y: -at[2] });
        },
        drowns: () => {
          if (r.sunk) r.sunk.gone = true;
        },
      };
    }
    const p = parked.find((one) => one.car === box || one.tail === box),
      car = p?.car;
    if (!p || !car) return null;
    const { model, front, rear, wide, x, y, z } = car,
      { face } = p;
    return {
      model,
      heavy: heft({ fleet: "cars", model }),
      front,
      rear,
      wide,
      x,
      y,
      z,
      face,
      vx: 0,
      vy: 0,
      begins: () => {
        if (p === state.tractor) {
          state.tractorTaken = true;
          state.tractor = null;
        }
      },
      moves: (nx, ny, turn) => {
        const up = height(nx, ny, (world.deck(nx, ny) ?? -99) > p.z - 1);
        Object.assign(p, { x: nx, y: ny, face: turn, z: up ?? p.z });
        Object.assign(car, { x: nx, y: ny, z: p.z, face: turn, dx: Math.cos(turn), dy: Math.sin(turn) });
        if (p.tail && p.joint !== undefined) Object.assign(p.tail, rearOf(p, p.joint), { z: p.z });
        lays(p);
      },
      rests: () => {
        lays(p);
      },
      sinks: (at, turn) => {
        tilted(sinking, at, turn);
        Object.assign(p, { x: at[0], y: -at[2], z: at[1] });
        Object.assign(car, { x: p.x, y: p.y, z: p.z });
        p.yard.cars.setMatrixAt(p.draw, place.compose(sinking.at, sinking.turn, ONE));
        if (p.joint === undefined) car.span = parkedSpan(car, place);
      },
      drowns: () => {
        unpark(p);
      },
    };
  };
  const moves = (one: Parked, nx: number, ny: number, face: number): void => {
    const z = height(nx, ny, (world.deck(nx, ny) ?? -99) > one.z - 1) ?? one.z;
    Object.assign(one, { x: nx, y: ny, face, z });
    if (one.car) Object.assign(one.car, { x: nx, y: ny, z, face, dx: Math.cos(face), dy: Math.sin(face) });
    lays(one);
  };
  return { slides, moves, shove, nudge, astray };
};
