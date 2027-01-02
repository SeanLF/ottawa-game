import { outdoorStep } from "../../base/core/frame-phases.ts";
import type { System } from "../../base/core/system.ts";
import { ground } from "../../place/ground/city-blocks/port.ts";
import { walkers } from "../people/port.ts";
import { bulk } from "../people/runaway-horses.ts";
import { line } from "../public-transport/bus-port.ts";
import { birds, driven, loose, others, type Street, street, swept, takers } from "./system-ports.ts";
import type { Traffic } from "./traffic.ts";

const needs = {
  ground,
  walkers,
  line,
  birds,
  takers,
  driven,
  loose,
  swept,
  others,
};
const NONE: never[] = [];

export const motoring = (
  traffic: typeof import("./traffic").traffic,
  life: Parameters<typeof import("./traffic").traffic>[0],
): System<typeof needs, Traffic, Street> => ({
  name: "wheels",
  after: 500,
  kept: "the streets are part of the city and are never let go",
  needs,
  gives: street,
  offer: (made) => ({
    rides: () => made.now?.rides ?? NONE,
    parked: () => made.now?.parked ?? NONE,
    stands: () => made.now?.stands() ?? NONE,
    posts: (x, y) => made.now?.posts(x, y) ?? NONE,
    lights: () => made.now?.lights ?? null,
    limit: (x, y) => made.now?.limit(x, y) ?? null,
    named: (box) => made.now?.named(box) ?? null,
    dims: (spots) => made.now?.dims(spots),
    step: (dt) => made.now?.step(dt),
  }),
  make: (got) =>
    traffic(life, {
      ...got.ground,
      ...got.takers,
      ...got.driven,
      loose: got.loose,
      swept: got.swept,
      people: () => {
        if (!got.walkers.here()) return NONE;
        const people = got.walkers.people(),
          herd = got.walkers.herd(),
          crossing = got.birds();
        return herd.length || crossing.length ? [...people, ...herd.flatMap(bulk), ...crossing] : people;
      },
      buses: () => [...got.line.rides(), ...got.others()],
    }),
  steps: (road) => [outdoorStep("wheels", ({ calm }) => road.step(calm))],
});
