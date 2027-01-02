import type { Walkers } from "../../life/people/port.ts";
import type { runaway } from "../../place/street/street-life/runaway.ts";
import { taken } from "../player/current-vehicle.ts";
import { sirens } from "../player/horn-and-siren.ts";
import type { player } from "../player/player.ts";
import { signal } from "../rides/horn-signals.ts";
import type { taking } from "./index.ts";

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
