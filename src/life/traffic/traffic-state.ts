import type { teams } from "../../place/buildings/old-town/horse-teams.ts";
import type { Parked } from "./ride.ts";
import type { Yard } from "./vehicle-renderer.ts";

export interface TrafficState {
  clock: number;
  tractor: Parked | null;
  tractorTaken: boolean;
  depot: Yard | null;
  stable: { yard: Yard; drives: Awaited<ReturnType<typeof teams>> } | null;
  stalled: Set<number>;
  feast: boolean;
  wished: boolean;
  bumped: number;
}

export const startState = (): TrafficState => ({
  clock: 0,
  tractor: null,
  tractorTaken: false,
  depot: null,
  stable: null,
  stalled: new Set<number>(),
  feast: false,
  wished: false,
  bumped: -99,
});
