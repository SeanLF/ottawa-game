import { airSource } from "./air.ts";
import { animalSource } from "./animals.ts";
import { artSource } from "./art.ts";
import { buildingSource } from "./buildings.ts";
import { candidateSource } from "./candidates.ts";
import { eventSource } from "./events.ts";
import { insideSource } from "./inside.ts";
import data from "./items.json" with { type: "json" };
import type { Exhibit } from "./layout.ts";
import { personSource } from "./people.ts";
import { ridesSource } from "./rides.ts";
import type { Source } from "./source.ts";
import { sportSource } from "./sport.ts";
import { stationSource } from "./stations.ts";
import { surfaceSource } from "./surfaces.ts";
import { treeSource } from "./trees.ts";
import { vehicleSource } from "./vehicles.ts";

const shrubSource: Source = {
  name: "shrub",
  list: async () =>
    Object.entries(data.shrubs).map(
      ([kind, [height, wide]]): Exhibit => ({
        id: `shrub:${kind}`,
        name: kind === "planter" || kind === "climber" ? `${kind} (shrub)` : kind,
        kind,
        group: "Shrubs and planters",
        source: "shrub",
        height,
        radius: Math.max(data.label.width / 2, wide),
      }),
    ),
  make: async (id) => {
    const kind = id.slice("shrub:".length),
      size = (data.shrubs as unknown as Record<string, [number, number]>)[kind];
    if (!size) throw new Error(`no shrub ${id}`);
    const { shrubObject } = await import("../../place/nature/plants/shrubs.ts");
    return shrubObject(kind, size[0], size[1]);
  },
};

export const sources: readonly Source[] = [
  shrubSource,
  insideSource,
  treeSource,
  vehicleSource,
  personSource,
  animalSource,
  surfaceSource,
  buildingSource,
  artSource,
  eventSource,
  sportSource,
  airSource,
  ridesSource,
  stationSource,
  candidateSource,
];
