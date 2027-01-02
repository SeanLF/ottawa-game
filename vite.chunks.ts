import { realpathSync } from "node:fs";
import { join } from "node:path";
import type { BuildOptions, Plugin } from "vite";
import opening from "./src/checks/opening.json" with { type: "json" };
import { reached } from "./src/checks/opening.ts";

const SMALLEST = 40_000;
const early: Plugin & { holds: Set<string> } = {
  name: "early",
  apply: "build",
  holds: new Set(),
  buildEnd() {
    early.holds = reached(
      opening.asked.map((file) => realpathSync.native(join(import.meta.dirname, file))),
      (id) => this.getModuleInfo(id)?.importedIds ?? [],
    );
  },
};
export const splitting: Plugin = early;
export const fewer: BuildOptions["rolldownOptions"] = {
  output: {
    strictExecutionOrder: true,
    codeSplitting: {
      groups: [
        {
          name: (id) => (early.holds.has(id) ? "shared" : "late"),
          minShareCount: 2,
          entriesAware: true,
          entriesAwareMergeThreshold: SMALLEST,
          includeDependenciesRecursively: false,
        },
      ],
    },
  },
};
export const oneThree: Plugin = {
  name: "one-three",
  apply: "build",
  config: () => ({ resolve: { alias: [{ find: /^three$/, replacement: "three/webgpu" }] } }),
};
