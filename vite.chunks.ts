import { realpathSync } from "node:fs";
import { join } from "node:path";
import type { BuildOptions, Plugin } from "vite";

const SMALLEST = 40_000,
  LATE: Record<string, readonly string[]> = {
    maps: [
      "src/interface/hud/beacons.ts",
      "src/interface/hud/floorlook.ts",
      "src/interface/hud/map-follow.ts",
      "src/interface/hud/map-style.ts",
      "src/interface/hud/landmark-layer.ts",
      "src/interface/hud/map-zoom.ts",
      "src/interface/hud/floor-viewer.ts",
    ],
    snowbirds: ["src/life/events/snowbirds.json", "src/life/events/snowbirds.ts"],
    harbour: [
      "src/place/buildings/old-town/harbour.json",
      "src/place/buildings/old-town/harbour.ts",
      "src/place/buildings/old-town/old-lots.ts",
    ],
  },
  modules = (files: readonly string[]): Set<string> =>
    new Set(files.map((file) => realpathSync.native(join(import.meta.dirname, file))));
export const fewer: BuildOptions["rolldownOptions"] = {
  output: {
    strictExecutionOrder: true,
    codeSplitting: {
      groups: [
        ...Object.entries(LATE).map(([name, files]) => {
          const late = modules(files);
          return { name, test: (id: string) => late.has(id), priority: 1, includeDependenciesRecursively: false };
        }),
        { name: "shared", minShareCount: 2, entriesAware: true, entriesAwareMergeThreshold: SMALLEST },
      ],
    },
  },
};
export const oneThree: Plugin = {
  name: "one-three",
  apply: "build",
  config: () => ({ resolve: { alias: [{ find: /^three$/, replacement: "three/webgpu" }] } }),
};
