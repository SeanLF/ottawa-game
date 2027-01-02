import { outdoorStep } from "../../base/core/frame-phases.ts";
import type { System } from "../../base/core/system.ts";
import { ground } from "../../place/ground/city-blocks/port.ts";
import { walkers } from "../people/port.ts";
import { street } from "../traffic/system-ports.ts";
import { type Line, line } from "./bus-port.ts";
import type { Transit } from "./index.ts";

const needs = { ground, walkers, street };
const NONE: never[] = [];

export const bussing = (
  transit: typeof import("./index").transit,
  scene: Parameters<typeof import("./index").transit>[0],
): System<typeof needs, Transit, Line> => ({
  name: "buses",
  after: 0,
  kept: "the timetable runs whether he rides or not",
  needs,
  gives: line,
  offer: (made) => ({
    rides: () => made.now?.rides ?? NONE,
    posts: (x, y) => made.now?.posts(x, y) ?? NONE,
    offers: (x, y) => made.now?.offers(x, y) ?? NONE,
    step: (dt) => made.now?.step(dt),
  }),
  make: (got) =>
    transit(scene, {
      ...got.ground,
      crowd: () => (got.walkers.here() ? got.walkers.people() : null),
      cars: got.street.rides,
      lights: got.street.lights,
    }),
  steps: (buses) => [outdoorStep("buses", ({ calm }) => buses.step(calm))],
});
