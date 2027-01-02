import type { Shut } from "../../place/ground/roads/road-closures.ts";
import type { folk } from "./crowd.ts";
import type { DogAct } from "./dogs.ts";
import type { Fear, Nerves } from "./fright.ts";
import type { Gait } from "./gait.ts";
import type { Member } from "./habits.ts";
import type { Nook, Sort } from "./nooks.ts";
import type { Asks } from "./reporter-animations.ts";
import type { Track } from "./veer.ts";
import type { Shore } from "./walking-ground.ts";
import type { Keeps, Shy } from "./walking-together.ts";

interface Seen {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  act?: Fear;
}
export interface Rush {
  x: number;
  y: number;
  vx: number;
  vy: number;
  berth?: { from: number; wide: number; ahead: number };
  dread?: number;
  down?: boolean;
}
type Hooves = "stand" | "walk" | "trot" | "gallop";

export interface Person {
  drawn?: string;
  kind: number;
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  pace: number;
  way: number;
  forth: boolean;
  s: number;
  side: number;
  act: number[];
  own: number;
  shy?: Shy;
  about?: Iterable<Near>;
}
export interface Near {
  x: number;
  y: number;
  r: number;
  moving?: boolean;
  vx?: number;
  vy?: number;
}
export interface Part {
  owes?: number;
  habit: string;
  does: Member;
  shown: string;
  lead?: Person;
  mate?: Person;
  rolled: number;
  look: number;
  dog?: Dog;
  kid: boolean;
  nerves: Nerves;
  seen?: Seen;
  plays: string;
  told?: Order;
  stood?: { at: Person; what: string };
  track?: Track;
  gait: Gait;
  lag: number;
  keeps?: Keeps;
  asks?: Asks;
  hoofs?: { now: Hooves; was: Hooves; turns: number };
  here: number;
}
export interface Order {
  act: string;
  since?: number;
  pace?: number;
  to?: [dx: number, dy: number];
  from?: { x: number; y: number };
  backs?: boolean;
  ill?: number;
  keep?: boolean | number;
  gone?: boolean;
  by?: Person;
  into?: boolean;
  lies?: boolean;
  rate?: number;
  row?: number;
  high?: number;
  mount?: { kind: number };
}
export interface Rule {
  least: number;
  begin: (people: Person[], dt: number) => void;
  of: (p: Person) => Order | null;
  pet?: (d: Dog) => PetOrder | null;
  placed?: () => void;
  shut?: () => boolean;
}
export interface PetOrder {
  act: DogAct;
  since?: number;
  back?: boolean;
  pace?: number;
  to?: [dx: number, dy: number];
  ill?: number;
  gone?: boolean;
}
export interface Dog {
  x: number;
  y: number;
  z: number;
  face: number;
  breed: number;
  own: number;
  size: number;
  act: "walk" | "run" | "stand" | "sniff";
  from?: { x: number; y: number };
}
export interface World extends Shore {
  variety?: () => boolean;
  height: (x: number, y: number) => number | null;
  low?: (x: number, y: number) => number | null;
  shut?: Shut;
  on?: (x: number, y: number, z: number) => number | null;
  solid: (x: number, y: number) => unknown;
  track?: (x: number, y: number, room: number) => boolean;
  posts?: (x: number, y: number) => Iterable<{ x: number; y: number; r: number; moving?: boolean; slides?: boolean }>;
  rush?: () => Rush | null;
  nooks?: (x: number, y: number, far: number, sort: Sort) => Nook[];
  lure?: (
    chance: () => number,
    x: number,
    y: number,
    stand: (far: number) => number,
    fit: (x: number, y: number) => boolean,
  ) => { x: number; y: number } | null;
}

export type Folk = Awaited<ReturnType<typeof folk>>;
