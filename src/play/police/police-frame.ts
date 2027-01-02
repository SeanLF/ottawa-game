import { world } from "../../base/core/world-settings.ts";
import type { Folk } from "../../life/people/person.ts";
import { taken } from "../player/current-vehicle.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";

export interface Turn {
  dt: number;
  out: boolean;
  crowd: Folk | null;
  pose: ReturnType<Site["pose"]>;
  own: typeof taken.now;
  here: ReturnType<Site["player"]>;
  ready: boolean;
  roofed: boolean;
}

export const roams = (): boolean => world.get().game === "none";

export const startTurn = (state: TheftState): Turn => ({
  dt: 0,
  out: false,
  crowd: null,
  pose: state.last,
  own: null,
  here: null,
  ready: false,
  roofed: false,
});

export const beginTurn = (turn: Turn, site: Site, dt: number, out: boolean): void => {
  turn.dt = dt;
  turn.out = out;
  turn.crowd = site.crowd();
  turn.pose = site.pose();
  turn.own = taken.now;
  turn.here = site.player();
};
