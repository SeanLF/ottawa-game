import type { Person } from "../../life/people/person.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import type { BoatOffer } from "../../place/nature/water/boaters.ts";
import type { Vehicle } from "../player/move.ts";
import type { Sort } from "./despawn-rules.ts";
import { whistle } from "./sounds.ts";
import type { Left, Prize, Site } from "./theft-types.ts";
import { owners } from "./theft-victims.ts";
import type { armed } from "./weapon-reactions.ts";

export interface TheftState {
  robbed: ReturnType<typeof owners>;
  locked: Map<string, Parked>;
  gone: Set<string>;
  left: Left[];
  sound: ReturnType<typeof whistle>;
  near: Prize | null;
  lately: { prize: Prize; t: number } | null;
  began: number;
  said: number;
  last: ReturnType<Site["pose"]>;
  gun: ReturnType<typeof armed> | null;
  alighted: WeakMap<Person, number>;
  nearBoat: BoatOffer | null;
  rolling: { one: Parked; ride: Vehicle; vx: number; vy: number }[];
  suffered: WeakMap<Parked, number>;
  flats: WeakSet<Parked>;
  wrecks: Map<Parked, number>;
  steed: number | null;
  sort: Sort;
  his: Small | null;
  wagon: Ride | null;
  rode: ReturnType<Site["pose"]>["ride"];
}

export const startState = (site: Site): TheftState => ({
  robbed: owners(),
  locked: new Map(),
  gone: new Set(),
  left: [],
  sound: whistle(),
  near: null,
  lately: null,
  began: -99,
  said: 0,
  last: site.pose(),
  gun: null,
  alighted: new WeakMap(),
  nearBoat: null,
  rolling: [],
  suffered: new WeakMap(),
  flats: new WeakSet(),
  wrecks: new Map(),
  steed: null,
  sort: "took",
  his: null,
  wagon: null,
  rode: site.pose().ride,
});
