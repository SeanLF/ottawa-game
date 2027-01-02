import { me } from "../../base/core/runtime-globals.ts";
import type { layers } from "../../base/core/world-settings.ts";
import type { drives as shaken } from "../../place/street/street-life/driver-panic.ts";
import { blank, type Path } from "./lane-paths.ts";
import type { Ride, Rule, Spot } from "./ride.ts";
import rules from "./traffic.json" with { type: "json" };
import type { Vehicle } from "./vehicle-renderer.ts";

export interface Turn {
  ride: Ride;
  k: number;
  bike: boolean;
  team: NonNullable<Ride["team"]> | null;
  drawn: NonNullable<Vehicle["drawn"]> | null;
  rule: Rule;
  path: Path;
  far: number;
  hit: Ride["hit"];
  nerve: Ride["nerve"] | null;
  wild: ReturnType<typeof shaken> | null;
  mid: Spot;
  soon: Spot;
  tail: Spot;
  head: Spot;
  a: Spot;
  b: Spot;
  clear: boolean;
  workPace: number;
  rest: number;
  asked: number | null;
  stops: boolean;
  eased: number;
  pull: number;
  lx: number;
  ly: number;
  za: number;
  zb: number;
}

export interface Demand {
  on: ReturnType<typeof layers>;
  full: boolean;
  want: Record<Ride["fleet"], number>;
  have: Record<Ride["fleet"], number>;
}

export interface Moment {
  dt: number;
  now: number;
  awake: boolean;
  impatientHorns: boolean;
  serves: boolean;
  demand: Demand;
}

const blankTurn = (ride: Ride): Turn => {
  const tail = blank(),
    head = blank();
  return {
    ride,
    k: 0,
    bike: false,
    team: null,
    drawn: null,
    rule: rules[ride.fleet],
    path: ride.path,
    far: 0,
    hit: undefined,
    nerve: null,
    wild: null,
    mid: blank(),
    soon: blank(),
    tail,
    head,
    a: tail,
    b: head,
    clear: false,
    workPace: Infinity,
    rest: Infinity,
    asked: null,
    stops: false,
    eased: 0,
    pull: 0,
    lx: 0,
    ly: 0,
    za: 0,
    zb: 0,
  };
};

export const vehicleTurns = () => {
  let turn: Turn | null = null;
  return (ride: Ride, k: number): Turn => {
    turn ??= blankTurn(ride);
    turn.ride = ride;
    turn.k = k;
    turn.bike = ride.fleet === "bikes";
    turn.team = ride.team ?? null;
    turn.drawn = turn.team ? (ride.yard?.list[ride.kind].drawn ?? null) : null;
    turn.rule = rules[ride.fleet];
    turn.path = ride.path;
    turn.far = Math.hypot(ride.x - me.x, ride.y - me.y);
    turn.hit = undefined;
    turn.nerve = null;
    turn.wild = null;
    return turn;
  };
};
