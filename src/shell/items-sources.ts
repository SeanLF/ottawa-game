import type { Exhibit } from "./items-layout.ts";
import { insideSource } from "./items-inside.ts";
import { treeSource } from "./items-trees.ts";
import { vehicleSource } from "./items-vehicles.ts";
import type { Source } from "./items-source.ts";
import data from "./items.json" with { type: "json" };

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
};

export const sources: readonly Source[] = [shrubSource, insideSource, treeSource, vehicleSource];
export const sourceNames: readonly string[] = ["furniture", ...sources.map(({ name }) => name)];
