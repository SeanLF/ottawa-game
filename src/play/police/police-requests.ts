import { world } from "../../base/core/world-settings.ts";
import type { Person } from "../../life/people/person.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import { young } from "../character/current-character.ts";
import { taken } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import type { leavingVehicles } from "./leaving-vehicles.ts";
import type { Body } from "./ram.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { vehicleImpacts } from "./vehicle-impacts.ts";

type Leaving = ReturnType<typeof leavingVehicles>;
interface Needs {
  site: Site;
  leave: Leaving["leave"];
  parks: Leaving["parks"];
  clears: Leaving["clears"];
  parkedOwn: Leaving["parkedOwn"];
  bodyOf: ReturnType<typeof vehicleImpacts>["bodyOf"];
}

const NOSED = 0.5;

export const policeRequests = (state: TheftState, { site, leave, parks, clears, parkedOwn, bodyOf }: Needs) => ({
  spills: (vx: number, vy: number, up: number): boolean => {
    if (young()) return false;
    if (taken.now) leave();
    world.set({ ride: "walk" });
    return site.throws(vx, vy, up);
  },
  thrownOut: (vx: number, vy: number, speed: number): boolean => site.thrownOut?.(vx, vy, speed) ?? false,
  rises: (p: Person): void => {
    state.gun?.rises(p);
  },
  high: (p: Person): number => state.gun?.high(p) ?? 0,
  drives: (r: Ride): string | null => (r.rider || r.team ? null : state.robbed.driver(r.model, r.own)),
  enlist: state.robbed.enlist,
  body: (ride: string | null): Body & { steel: boolean } => {
    const kind = (ride ?? "walk") as Vehicle,
      own = bodyOf(kind);
    return { ...own, front: Math.max(NOSED, own.front), steel: Boolean(rows[kind].engine) };
  },
  his: (w: Omit<Parked, "kind" | "draw" | "yard" | "z">): boolean => {
    const z = site.ground(w.x, w.y),
      was = parkedOwn(w);
    if (!site.street()?.ready(w.model) || z === null) return false;
    if (was) clears(was);
    return parks({ ...w, z }, "own") !== null;
  },
});
