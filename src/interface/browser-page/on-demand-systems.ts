import { toLocal } from "../../base/core/map-frame.ts";
import { past } from "../../base/core/old-city-check.ts";
import { PUBLIC } from "../../base/core/public-paths.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { gameOf } from "../../base/core/world-state-schema.ts";
import { spare, tablet } from "../../base/quality/settings.ts";
import { helis } from "../../life/aircraft/helicopter-kinds.ts";
import { FIELD, jet } from "../../life/aircraft/parked-aircraft.ts";
import type { terrain } from "../../place/ground/city-blocks/terrain.ts";
import type { Sands } from "../../place/nature/beach/sand-areas.ts";
import type { TrailCells } from "../../place/sport/ski-slopes/trail-cells.ts";
import { pages as wheelPages } from "../command-wheel/slots.ts";
import type { demand as demandOf } from "./lazy-loading.ts";
import { type System, wanted } from "./system-demand.ts";

type Demand = <T>(name: string, make: () => Promise<T>) => ReturnType<typeof demandOf<T>>;

export const asking = ({
  demand,
  json,
  systems,
  land,
  snow,
  inDoors,
  open,
  background,
}: {
  demand: Demand;
  json: <T>(path: string) => Promise<T>;
  systems: Record<Exclude<System, "trails" | "coast">, { readonly asked: boolean; ask: () => Promise<void> }>;
  land: Pick<ReturnType<typeof terrain>, "wet" | "at" | "coming">;
  snow: () => number;
  inDoors: () => boolean;
  open: () => boolean;
  background: (work: () => Promise<void>) => void;
}) => {
  const pads = helis.flatMap(({ places, cities }) => places.map(([lng, lat]) => ({ at: toLocal(lng, lat), cities })));
  const trails = demand("trail cells", () =>
    json<TrailCells>("/data/trail-cells.json").then(({ pistes, rolls }) => ({
      pistes: new Set(pistes),
      rolls: new Set(rolls),
    })),
  );
  const coast = demand("beach locations", () => json<Sands>("/models/far/beaches-1.json"));
  const askable = { ...systems, trails, coast };
  return {
    coast,
    ask: (ahead: { x: number; y: number }, look: (x: number, y: number) => number): void => {
      const { style, game, ride, month } = world.get(),
        wheelPage = see("wheel")?.page;
      for (const [name, when] of wanted({
        asked: (one) => askable[one].asked,
        here: me,
        ahead,
        look,
        wet: (x, y) => land.wet(x, y) !== null,
        ground: () => Boolean(land.at(me.x, me.y) || land.coming(me.x, me.y)),
        style,
        needs: gameOf(game).needs,
        ride,
        wheel: wheelPage === undefined ? [] : wheelPages[wheelPage].slots,
        month,
        snow,
        lift: me.lift,
        tilt: me.tilt,
        past: past(),
        jet: Boolean(jet.now),
        indoors: inDoors(),
        open: open(),
        small: spare && !tablet.eagerOptional,
        published: PUBLIC,
        field: FIELD,
        pads,
        coast: coast.now,
        trails: trails.now,
      }))
        if (when === "now") void askable[name].ask();
        else background(askable[name].ask);
    },
  };
};
