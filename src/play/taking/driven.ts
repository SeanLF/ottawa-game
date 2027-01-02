import { sirens } from "../player/calls";
import type { player } from "../player/player";
import { taken } from "../player/taken";
import { signal } from "../rides/call";
import type { runaway } from "../../place/street/runaway";
import type { Walkers } from "../../life/people/port.ts";
import type { taking } from "./index";

type Takes = ReturnType<typeof taking>;

export const driven = (walker: () => Pick<ReturnType<typeof player>, "pose">, takes: () => Takes) => ({
  his: () => {
    const { ride, face } = walker().pose();
    return ride && taken.now
      ? {
          ...takes().body(ride),
          joint: taken.now.joint,
          face,
          serves: taken.now.model in sirens || signal.halts > 0,
          halts: signal.halts,
        }
      : null;
  },
});

type World = Parameters<typeof import("../../life/traffic/traffic").traffic>[1];

export const handing = (
  takes: () => Takes,
  people: Pick<Walkers, "alight">,
  flees: typeof runaway.from,
): Pick<World, "drives" | "alight"> => ({
  drives: (r) => takes().drives(r),
  alight: (id, at, from, model) => {
    const p = people.alight(id, at);
    if (p && !takes().enlist(p, model)) flees(p, from);
  },
});
