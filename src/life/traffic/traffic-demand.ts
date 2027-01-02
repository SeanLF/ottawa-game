import { me, uni } from "../../base/core/runtime-globals.ts";
import { layers } from "../../base/core/world-settings.ts";
import { much } from "../../place/street/daily-schedule/index.ts";
import { quiet } from "./passing.ts";
import { type Ride, unknown } from "./ride.ts";
import type { routePlanning } from "./route-planning.ts";
import { due } from "./snow-plough.ts";
import rules from "./traffic.json" with { type: "json" };
import { peak, REACH } from "./traffic-limits.ts";
import type { Season } from "./traffic-season.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Turn } from "./vehicle-turn.ts";

const STAYS = 90,
  WEARY = 60,
  LITTER = 60;

export const one = (r: Ride) => (r.crew && r.crew.gang[0] !== r ? 0 : 1);
const rushed = (level: number): number => level * (1 + (rules.cars.rush - 1) * peak(level));
const unseen = (r: Ride, far: number): boolean =>
  far > 60 && me.lift < 20 && (r.x - me.x) * Math.cos(me.look) + (r.y - me.y) * Math.sin(me.look) < far * 0.3;

export interface Demand {
  on: ReturnType<typeof layers>;
  full: boolean;
  want: Record<Ride["fleet"], number>;
  have: Record<Ride["fleet"], number>;
}

interface Needs {
  season: Season;
  lanesHere: ReturnType<typeof routePlanning>["lanesHere"];
  extend: ReturnType<typeof routePlanning>["extend"];
  gone: (k: number) => void;
}

export const trafficDemand = (state: TrafficState, needs: Needs) => {
  const { season, lanesHere, extend, gone } = needs;
  const wantedCarts = (full: boolean): number =>
    season.era && state.stable && full
      ? Math.round(
          Math.min(rules.carts.most, (lanesHere() / rules.carts.room) * (0.3 + rushed(much("cars", me.x, me.y)))),
        )
      : 0;
  const wantedCars = (full: boolean): number =>
    full && !season.era
      ? Math.round(Math.min(rules.cars.most, (lanesHere() / rules.cars.room) * rushed(much("cars", me.x, me.y))))
      : 0;
  const wantedBikes = (allowed: boolean): number =>
    allowed && me.lift < 90
      ? Math.round(
          rules.bikes.most * much("bikes", me.x, me.y) * (me.dream ? 1.6 : season.era ? rules.bikes.old.share : 1),
        )
      : 0;
  const measure = (): Demand => {
    const on = layers(),
      high = me.lift > 150,
      full = on.cars && !high,
      want = {
        carts: wantedCarts(full),
        cars: wantedCars(full),
        bikes: wantedBikes(on.bikes),
        buses: 0,
        ploughs: due(rules.ploughs, uni.uSeason.value.x, full && !season.era && !me.dream),
      },
      have = { carts: 0, cars: 0, bikes: 0, buses: 0, ploughs: 0 };
    return { on, full, want, have };
  };
  const doneWithStreets = (turn: Turn, { on, want, have }: Demand, left: number): boolean => {
    const { ride: r, far, bike } = turn;
    return r.sunk
      ? r.sunk.gone
      : r.lost
        ? unseen(r, far) && far > STAYS
        : r.free
          ? false
          : r.call
            ? season.era || !on.cars || (!r.turn && left < r.front + 0.5)
            : !r.kept &&
              (far > (bike ? 220 : REACH * 1.12) ||
                (!r.turn && left < r.front + 0.5) ||
                (r.left && quiet() > LITTER && unseen(r, far)) ||
                !want[r.fleet] ||
                (have[r.fleet] > want[r.fleet] * 1.2 && far > 90) ||
                (r.wait > WEARY && !r.crew && unseen(r, far)));
  };
  const leaves = (turn: Turn, demand: Demand): boolean => {
    const { ride: r, path } = turn;
    let open = !r.turn && !r.free;
    while (open && unknown(r)) open = extend(r);
    if (!doneWithStreets(turn, demand, path.far[path.far.length - 1] - r.s)) return false;
    if (!r.call) demand.have[r.fleet] -= one(r);
    gone(turn.k);
    return true;
  };
  return { measure, leaves };
};
