import data from "./items.json" with { type: "json" };
import { airSource } from "./items-air.ts";
import { animalSource } from "./items-animals.ts";
import { artSource } from "./items-art.ts";
import { buildingSource } from "./items-buildings.ts";
import { candidateSource } from "./items-candidates.ts";
import { eventSource } from "./items-events.ts";
import { insideSource } from "./items-inside.ts";
import type { Exhibit } from "./items-layout.ts";
import { personSource } from "./items-people.ts";
import { ridesSource } from "./items-rides.ts";
import type { Source } from "./items-source.ts";
import { sportSource } from "./items-sport.ts";
import { stationSource } from "./items-stations.ts";
import { surfaceSource } from "./items-surfaces.ts";
import { treeSource } from "./items-trees.ts";
import { vehicleSource } from "./items-vehicles.ts";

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
