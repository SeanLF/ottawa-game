import { joined } from "../../base/core/append-all.ts";
import { outdoorStep } from "../../base/core/frame-phases.ts";
import type { System } from "../../base/core/system.ts";
import { ground } from "../../place/ground/city-blocks/port.ts";
import { inPool } from "../../place/sport/rinks/pool-layouts.ts";
import { lure, nooks } from "../../place/street/daily-schedule/index.ts";
import { line } from "../public-transport/bus-port.ts";
import { street } from "../traffic/system-ports.ts";
import type { Folk } from "./person.ts";
import { chill, loads, riding, signed, still, uncovered, type Walkers, walkers } from "./port.ts";
import { bulk } from "./runaway-horses.ts";

const needs = { ground, street, line, still, loads, riding, signed, chill, uncovered };
const NONE: never[] = [];

export const peopling = (
  folk: typeof import("./crowd").folk,
  life: Parameters<typeof import("./crowd").folk>[0],
): System<typeof needs, Folk, Walkers> => {
  let made: { readonly now: Folk | null } = { now: null };
  return {
    name: "crowd",
    after: 0,
    kept: "the city is never without its people",
    needs,
    gives: walkers,
    offer: (here) => {
      made = here;
      return {
        here: () => here.now !== null,
        people: () => here.now?.people ?? NONE,
        herd: () => here.now?.herd ?? NONE,
        alight: (...to) => here.now?.alight(...to) ?? null,
        step: (dt) => here.now?.step(dt),
      };
    },
    make: (got) =>
      folk(life, {
        ...got.ground,
        variety: got.uncovered,
        at: (x: number, y: number) => (inPool(x, y) ? { wet: () => 0 } : got.ground.at(x, y)),
        posts: (x, y) =>
          joined(
            got.still(x, y),
            got.street.posts(x, y),
            got.line.posts(x, y),
            got.loads(x, y),
            made.now?.herd.flatMap(bulk),
          ),
        lure: lure(got.signed, got.chill),
        nooks: nooks(got.signed),
        rush: got.riding,
      }),
    steps: (people) => [outdoorStep("crowd", ({ calm }) => people.step(calm))],
  };
};
