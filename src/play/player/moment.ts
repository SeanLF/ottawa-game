import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { taken } from "./current-vehicle.ts";
import type { Vehicle, Wish } from "./move.ts";

export interface Moment {
  dt: number;
  wish: Wish;
  up: number;
  most: number;
  room: Inside | null;
  ride: Vehicle | null;
  articulated: (typeof taken)["now"];
  from: { x: number; y: number; face: number } | null;
  going: number;
  lift0: number;
  perch: boolean;
}

export const startMoment = (): Moment => ({
  dt: 0,
  wish: { hand: false, ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  up: 0,
  most: 0,
  room: null,
  ride: null,
  articulated: null,
  from: null,
  going: 0,
  lift0: 0,
  perch: false,
});
