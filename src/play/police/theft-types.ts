import type { Folk, Person } from "../../life/people/person.ts";
import type { BusOffer } from "../../life/public-transport/bus-takeover.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import type { Stage } from "../games/index.ts";
import type { Stay } from "./despawn-rules.ts";
import type { Spot } from "./vehicle-theft.ts";

export type Site = Pick<
  Stage,
  | "yard"
  | "water"
  | "built"
  | "crowd"
  | "player"
  | "free"
  | "street"
  | "vehicles"
  | "pose"
  | "turn"
  | "stands"
  | "ground"
  | "posts"
  | "view"
  | "rolling"
  | "throws"
  | "thrownOut"
  | "pushes"
  | "rises"
  | "brings"
  | "open"
  | "loaded"
  | "docks"
  | "machines"
  | "lends"
  | "above"
  | "under"
  | "house"
>;
export type Loose = Folk["herd"][number];
export interface Left extends Stay {
  says: string;
  there: () => boolean;
  clear: () => void;
  held: number;
  told: boolean;
}
export type Prize = Spot & {
  bus?: BusOffer;
  ride?: Ride;
  stands?: Parked;
  rider?: Person;
  loose?: Loose;
  small?: Small;
};
