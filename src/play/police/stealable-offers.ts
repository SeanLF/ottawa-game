import { cityOf } from "../../base/city-styles/city.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { rowOf } from "../../life/people/clothes.ts";
import { type BusOffer, busTake } from "../../life/public-transport/bus-takeover.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { workModel } from "../../place/street/street-life/works.ts";
import type { TheftState } from "./theft-state.ts";
import type { Prize, Site } from "./theft-types.ts";
import { beside, rides, type Spot } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  buses: (x: number, y: number) => Iterable<BusOffer>;
  motorOf: (model: string) => NonNullable<ReturnType<Traffic["make"]>> | null;
}

const side = (at: Spot, dx: number, dy: number, body: { front: number; rear: number; wide: number } | null): Spot =>
  body ? beside(at, dx, dy, body, me) : { x: at.x, y: at.y };
const open = (model: string): boolean => model in rides.takes && (!workModel(model) || cityOf(world.get().style).works);

const onStreet = (state: TheftState, needs: Needs, street: Traffic): Prize[] => [
  ...street.rides
    .filter(
      (r) =>
        open(r.model) && (r.rider ? !r.rider.child && !rowOf(street.who(r)).spared : r.yard !== null && !r.team?.gone),
    )
    .map((ride) => ({
      ...side(ride, ride.dx, ride.dy, ride.rider ? null : ride),
      ride,
      ...(ride.team && { reach: rides.kerb }),
    })),
  ...street.parked
    .filter((s) => open(s.model) && !state.wrecks.has(s))
    .map((stands) => ({
      ...side(stands, Math.cos(stands.face), Math.sin(stands.face), needs.motorOf(stands.model)),
      stands,
    })),
];

export const stealableOffers = (state: TheftState, needs: Needs) => (): Prize[] => {
  const { site, buses } = needs,
    street = site.street();
  return [
    ...(street?.ready(busTake.coach.id) ? Array.from(buses(me.x, me.y), (bus) => ({ x: bus.x, y: bus.y, bus })) : []),
    ...(street ? onStreet(state, needs, street) : []),
    ...site
      .machines()
      .filter((m) => typeof m.his !== "function" && open(m.fleet))
      .map((small) => ({ ...side(small, small.dx, small.dy, small), small })),
    ...(site.crowd()?.herd ?? []).map((loose) => ({ x: loose.x, y: loose.y, loose })),
  ];
};
