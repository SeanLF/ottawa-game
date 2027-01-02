import { wrap } from "../../base/core/angle-wrap.ts";
import type { Rush } from "./fast-travel.ts";

import rows from "./trip.json" with { type: "json" };

export const directLine = (street: boolean, wall: boolean, water: boolean): boolean => street && !wall && !water;
export const away = (trips: boolean, indoors: boolean, lift: number, lofty = 3): boolean =>
  trips || indoors || lift > lofty;

export interface Trip {
  x0: number;
  y0: number;
  l0: number;
  x: number;
  y: number;
  l1: number;
  t: number;
  long: number;
  arc: number;
  look0: number;
  tilt0: number;
  face: number | null;
  then: (() => void) | null;
  firm?: true;
  z0?: number;
  z1?: number;
  rush?: Rush;
}

interface Position {
  x: number;
  y: number;
  lift: number;
}

type TripBase = Omit<Trip, "long" | "firm" | "rush" | "z0" | "z1">;

export const tripBase = (
  from: Position & { look: number; tilt: number },
  to: Position,
  face: Trip["face"],
  then: Trip["then"],
): TripBase => ({
  x0: from.x,
  y0: from.y,
  l0: from.lift,
  x: to.x,
  y: to.y,
  l1: to.lift,
  t: 0,
  arc: 0,
  look0: from.look,
  tilt0: from.tilt,
  face,
  then,
});

export const ambleTrip = (base: TripBase): Trip => ({
  ...base,
  long: rows.walk.lead + Math.hypot(base.x - base.x0, base.y - base.y0) / rows.walk.pace,
});

export const roomTrip = (base: TripBase, z0: number, z1: number): Trip => ({
  ...base,
  long: Math.min(rows.room.most, rows.room.lead + Math.hypot(base.x - base.x0, base.y - base.y0) * rows.room.pace),
  z0,
  z1,
});

export const airTrip = (base: TripBase, distance: number, over: number, seen: boolean): Trip => ({
  ...base,
  long: Math.min(rows.air.most, rows.air.lead + Math.sqrt(distance) * rows.air.pace),
  arc: Math.max(0, over > rows.air.over && !seen ? over + rows.air.clear - Math.min(base.l0, base.l1) : 0),
});

export const tripFrame = (trip: Trip, heading: number, dt: number) => {
  const t = Math.min(1, trip.t + dt / trip.long),
    e = trip.firm ? t : t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
    dx = trip.x - trip.x0,
    dy = trip.y - trip.y0;
  return {
    t,
    position: {
      x: trip.x0 + dx * e,
      y: trip.y0 + dy * e,
      lift: trip.l0 + (trip.l1 - trip.l0) * e + Math.sin(Math.PI * e) * trip.arc,
    },
    velocity: trip.firm ? { vx: dx / trip.long, vy: dy / trip.long } : null,
    face:
      Math.hypot(dx, dy) > rows.view.far
        ? wrap(heading + wrap(Math.atan2(dy, dx) - heading) * (1 - Math.exp(-rows.view.turn * dt)))
        : null,
    sight:
      trip.face === null
        ? null
        : {
            look: trip.look0 + wrap(trip.face - trip.look0) * e,
            tilt: trip.tilt0 + (rows.view.tilt - trip.tilt0) * e,
          },
  };
};
