import type * as THREE from "three";
import type { Motion as Driven } from "../../base/contracts/vehicle-motion.ts";
import type { cells } from "../../base/core/spatial-hash-cells.ts";
import type { Team } from "../../place/buildings/old-town/horse-teams.ts";
import type { Boxes, Gate } from "../../place/ground/roads/junctions.ts";
import type { Net } from "../../place/ground/roads/road-network.ts";
import type { Nerve } from "../../place/street/street-life/driver-panic.ts";
import type { Leg } from "../../place/street/street-life/rescue.ts";
import type { Pose } from "../../place/street/street-life/u-turn-path.ts";
import type { Collection } from "../../place/street/street-life/works.ts";
import type { Harm } from "../damage/dents-and-panes.ts";
import type { Standing } from "../damage/parked-damage.ts";
import { footing } from "../people/footing.ts";
import type { Motion } from "../people/motion.ts";
import type { Shy } from "../people/walking-together.ts";
import type { Box } from "../public-transport/bus-sightlines.ts";
import type { Rider } from "./cyclists.ts";
import type { blank, Path } from "./lane-paths.ts";
import type { Gear } from "./snow-blower.ts";
import { AHEAD, WHOLE } from "./traffic-limits.ts";
import type { Yard } from "./vehicle-renderer.ts";

export interface Way {
  ends: [number, number];
  lanes: [forth: number, back: number];
  wide: number;
  pace: number;
  rank: number;
  up: boolean;
  bike: number;
  at: number[];
  far: number[];
  long: number;
  later: boolean | null;
  unbuilt: boolean | null;
  shut?: boolean;
}
type Fleet = "cars" | "bikes" | "buses" | "ploughs" | "carts";
export interface Rule {
  accelerate: number;
  brake: number;
  gap: number;
  headway: number;
  pace?: number;
  turn?: number;
}
export interface Crew {
  route: [way: number, forth: boolean][];
  gang: Ride[];
}
export interface Sunk {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  gone: boolean;
}
export interface Ride {
  collection?: Collection;
  sunk?: Sunk;
  kept?: boolean;
  harm?: Harm;
  calls?: number;
  waited?: number;
  nods?: boolean;
  blinks?: number;
  urged?: number;
  halt?: {
    until: number;
    as: "stopped" | "patrol" | "bumped" | "aside" | "called";
  };
  call?: {
    route: readonly Leg[];
    x: number;
    y: number;
    stops: number;
    rest: number | null;
    held: number;
    there: boolean;
  };
  after?: Ride;
  free?: Free;
  wails?: number;
  meek?: boolean;
  blind?: number;
  rise?: number;
  fleet: Fleet;
  kind: number;
  path: Path;
  s: number;
  v: number;
  way: number;
  forth: boolean;
  lane: number;
  paint: THREE.Color;
  front: number;
  rear: number;
  wide: number;
  tall: number;
  model: string;
  gap: number;
  lead: number;
  wait: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  move: Motion;
  rider: Rider | null;
  team?: Team;
  draw: number;
  look: number;
  yard: Yard | null;
  crew: Crew | null;
  gear?: Gear;
  leg: number;
  file: number;
  off: number;
  slide: number;
  goal: number;
  calm: number;
  peek: number;
  turned: number;
  rang: number;
  gates: Gate[];
  seen: number;
  by: unknown;
  legs: { key: number; lane: number; end: number }[];
  own: number;
  nerve: Nerve;
  escape?: boolean;
  turn: Turning | null;
  over: number;
  left: boolean;
  open: number;
  eyes?: { since: number; last: number; slow: number; honks: boolean };
  him?: boolean;
  stuck?: boolean;
  hit?: {
    until: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
  };
  lost?: boolean;
  braking?: boolean;
}
export interface Free {
  x: number;
  y: number;
  m: Driven;
}
export interface Turning {
  way: Pose[];
  k: number;
  to: number;
  forth: boolean;
  line: number[];
  home?: number;
}
export interface Post {
  x: number;
  y: number;
  r: number;
  vx?: number;
  vy?: number;
}
export interface Taken {
  own: number;
  harm?: Harm;
  model: string;
  paint: string;
  x: number;
  y: number;
  z: number;
  face: number;
  rider: string;
  people: string[];
  wagon?: Ride;
}
export interface Parked {
  joint?: number;
  tail?: Standing;
  driver?: number;
  harm?: Harm;
  model: string;
  paint: string;
  x: number;
  y: number;
  z: number;
  face: number;
  kind: number;
  draw: number;
  yard: Yard;
  lies?: boolean;
  bare?: boolean;
  car?: Standing;
}
export interface Disc {
  x: number;
  y: number;
  z: number;
  r: number;
  who: Ride | Box | null;
  walks: Walker | null;
  stuck: boolean;
  him: boolean;
}
interface His {
  joint?: number;
  face: number;
  front: number;
  rear: number;
  wide: number;
  serves: boolean;
  halts?: number;
}
export interface Walker {
  x: number;
  y: number;
  z: number;
  kind?: number;
  shy?: Shy;
}
export interface Ground {
  solid: (x: number, y: number) => boolean;
  posts: (x: number, y: number, room: number) => { x: number; y: number; r: number }[];
  height: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  people: () => Walker[];
  buses?: () => Box[];
  his?: () => His | null;
  loose?: () => readonly {
    x: number;
    y: number;
    z: number;
    r: number;
    stuck: boolean;
  }[];
  drives?: (r: Ride) => string | null;
  alight?: (
    id: string,
    at: { x: number; y: number; z: number; face: number },
    from: { x: number; y: number },
    model: string,
  ) => void;
  swept?: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => void;
}
export type Discs = ReturnType<typeof cells<Disc>>;
export type Spot = ReturnType<typeof blank>;
export type Counts = (who: Ride | Box, g: Gate, left: number) => boolean;
export interface ParkingLot {
  ready: (model: string) => boolean;
  park: (at: Omit<Parked, "kind" | "draw" | "yard">, his?: boolean) => Parked | null;
  unpark: (one: Parked) => void;
  take: (ride: Ride) => Taken | null;
}

export const unknown = ({ path: { far }, s, gates }: Ride): boolean => {
  const end = far[far.length - 1],
    last = gates.at(-1);
  return end - s < AHEAD + 20 || (last !== undefined && end - last.b < 2 && end - s < WHOLE);
};
export const heightOf = (world: Ground, x: number, y: number, up: boolean) =>
  up ? (world.deck(x, y) ?? world.height(x, y)) : footing(world.height(x, y), world.deck(x, y));

export interface Roads {
  ways: Way[];
  near: Map<string, Set<number>>;
  crossings: Boxes;
  net: Net;
  arms: Map<number, number[]>;
}
