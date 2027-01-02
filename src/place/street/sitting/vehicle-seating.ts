import { wrap } from "../../../base/core/angle-wrap.ts";
import { type Aboard, type Seat, SITS } from "./seat-registry.ts";

export interface Car {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  rise: number;
  v: number;
}
export interface Berth {
  x: number;
  z: number;
  stepX: number;
  stepZ: number;
  floor: number;
  road: number;
  turn: number;
  sits?: number;
}
const TURNS = 2.6;
export const placed = (seat: Seat, on: Aboard, { x, y, z, dx, dy, rise, v }: Car, at: Berth, dt: number): void => {
  const way = Math.atan2(dy, dx) + (at.turn * Math.PI) / 2,
    turn = wrap(way - seat.face);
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
