import { port } from "../../base/core/system.ts";
import type { Traffic } from "./traffic.ts";

type World = Parameters<typeof import("./traffic").traffic>[1];

export interface Street {
  rides: () => Traffic["rides"];
  parked: () => Traffic["parked"];
  stands: () => ReturnType<Traffic["stands"]> | readonly never[];
  posts: (x: number, y: number) => ReturnType<Traffic["posts"]>;
  lights: () => Traffic["lights"] | null;
  limit: (x: number, y: number) => number | null;
  named: (box: Parameters<Traffic["named"]>[0]) => ReturnType<Traffic["named"]> | null;
  dims: (spots: Parameters<Traffic["dims"]>[0]) => void;
  step: (dt: number) => void;
}
export const street = port<Street>("street");
export const takers = port<Pick<World, "drives" | "alight">>("takers");
export const driven = port<Pick<World, "his">>("driven");
export const loose = port<NonNullable<World["loose"]>>("loose");
export const swept = port<World["swept"]>("swept");
export const others = port<() => NonNullable<ReturnType<NonNullable<World["buses"]>>>>("others");
export const birds = port<() => ReturnType<NonNullable<World["people"]>>>("birds");
