import { me } from "../../base/core/runtime-globals.ts";
import { quality } from "../../base/quality/settings.ts";
import { works } from "../../place/street/street-life/works.ts";
import type { parkedVehicles } from "./parked-vehicles.ts";
import type { Ground, Parked } from "./ride.ts";
import type { streetQueries } from "./street-queries.ts";
import type { Demand } from "./traffic-demand.ts";
import { REACH } from "./traffic-limits.ts";
import type { Season } from "./traffic-season.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { vehiclesEntering } from "./vehicles-entering.ts";

interface Needs {
  season: Season;
  parked: Parked[];
  world: Ground;
  free: ReturnType<typeof streetQueries>["free"];
  park: ReturnType<typeof parkedVehicles>["park"];
  apronParks: ReturnType<typeof parkedVehicles>["apronParks"];
  arrive: ReturnType<typeof vehiclesEntering>["arrive"];
}

export const trafficArrivals = (state: TrafficState, needs: Needs) => {
  const { season, parked, world, free, park, apronParks, arrive } = needs;
  let worksAgain = 0;
  const parksTractor = (serves: boolean, full: boolean): void => {
    if (serves && full && !state.tractor && !state.tractorTaken) {
      const { x, y, face, paint } = works.tractor,
        z = world.height(x, y);
      if (z !== null && Math.hypot(x - me.x, y - me.y) < REACH && !world.solid(x, y) && free(x, y, 3))
        state.tractor = park({ model: "farm-tractor", x, y, z, paint, face, driver: 0 });
    }
  };
  const fillStreets = ({ want, have }: Demand): void => {
    for (const f of ["cars", "bikes", "carts"] as const) want[f] = Math.round(want[f] * quality().traffic);
    for (const f of ["cars", "bikes", "carts"] as const)
      for (let k = 0; k < (season.eager > 0 ? 5 : 1) && have[f] + k < want[f]; k += 1) arrive(f, season.eager > 0);
    if (season.eager > 0) season.eager -= 1;
  };
  const sendsPloughs = ({ want, have }: Demand): void => {
    if (state.depot) {
      state.depot.cars.visible = have.ploughs > 0 || parked.some((p) => p.yard === state.depot);
      if (have.ploughs < want.ploughs) arrive("ploughs", season.fresh > 0 && !have.ploughs);
      if (season.fresh > 0) season.fresh -= 1;
    }
  };
  const enterStreets = (demand: Demand, serves: boolean, shift: boolean): void => {
    parksTractor(serves, demand.full);
    apronParks();
    if (shift && demand.want.cars && state.clock >= worksAgain) {
      worksAgain = state.clock + works.garbage.retry;
      if (arrive("cars", true, "garbage-truck")) demand.have.cars += 1;
    }
    fillStreets(demand);
    sendsPloughs(demand);
  };
  return { enterStreets };
};
