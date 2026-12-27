import { type Aboard, type Seat, SITS } from "./places.ts";

/** Where a car, or one part of it, is now: `dx`, `dy` the way it points, `rise` how it climbs. */
export interface Car {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  rise: number;
  v: number;
}
/** A place in it, in metres to the left of its middle line and ahead: the place itself, the step he comes up by, how high its floor and the ground before that step are over its wheels, and how many quarter turns to the left he looks. */
export interface Berth {
  x: number;
  z: number;
  stepX: number;
  stepZ: number;
  floor: number;
  road: number;
  turn: number /** How high the seat is over that floor, when it is lower than the others. */;
  sits?: number;
}
const TURNS = 2.6;
/** Brings the seat to where the car is, and ties it to the car. He turns with it, never at once. */
export const placed = (seat: Seat, on: Aboard, { x, y, z, dx, dy, rise, v }: Car, at: Berth, dt: number): void => {
  const way = Math.atan2(dy, dx) + (at.turn * Math.PI) / 2,
    turn = Math.atan2(Math.sin(way - seat.face), Math.cos(way - seat.face));
  seat.x = x + dx * at.z - dy * at.x;
  seat.y = y + dy * at.z + dx * at.x;
  seat.face += Math.abs(turn) < TURNS * dt ? turn : Math.sign(turn) * TURNS * dt;
  on.mid.x = x + dx * at.stepZ;
  on.mid.y = y + dy * at.stepZ;
  on.step.x = on.mid.x - dy * at.stepX;
  on.step.y = on.mid.y + dx * at.stepX;
  on.road = z + rise * at.stepZ + at.road;
  on.floor = z + rise * at.z + at.floor;
  seat.z = on.floor + (on.stands ? 0 : (at.sits ?? SITS));
  on.dx = dx;
  on.dy = dy;
  on.v = v;
  seat.on = on;
};
