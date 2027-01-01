import type { Sands } from "../beach/shore";
import type { terrain } from "../city/terrain";
import { me } from "../core/core";
import { past } from "../core/past";
import { gameOf } from "../core/state";
import { see } from "../core/view.ts";
import { PUBLIC } from "../core/ways.ts";
import { world } from "../core/world";
import { spare, tablet } from "../detail/settings";
import type { TrailCells } from "../pistes/where";
import { FIELD, jet } from "../planes/jet";
import { helis } from "../planes/hull";
import { toLocal } from "../core/frame";
import { pages as wheelPages } from "../wheel/slots";
import type { demand as demandOf } from "./loading.ts";
import { type System, wanted } from "./wanted.ts";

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
