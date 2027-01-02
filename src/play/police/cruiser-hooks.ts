import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { dents } from "../../life/damage/dents-and-panes.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import type { Vehicle } from "../player/move.ts";
import type { cruisers } from "./cruisers.ts";
import { wears } from "./ram.ts";
import { build } from "./ride-build.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";

interface Needs {
  suffers: (much: number, into?: number) => void;
}

const SHOVED = 0.6;

export const cruiserHooks = (state: TheftState, { suffers }: Needs): Parameters<typeof cruisers>[1] => ({
  pops: () => {
    if (worn.flat) return;
    worn.flat = true;
    if (taken.now) taken.now.flat = true;
    note({ symbol: "", says: "Flat tires. Find another car" }, SHOW * 2);
  },
  driver: state.robbed.driver,
  enlist: state.robbed.enlist,
  dents: (ride: Ride, into: number) => {
    dents(ride, me, into);
  },
  hurts: (into: number) => {
    const { ride } = state.last;
    if (ride) suffers(wears(build(ride as Vehicle), into) * SHOVED, into);
  },
});
