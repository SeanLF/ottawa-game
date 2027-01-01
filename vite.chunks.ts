import type { BuildOptions, Plugin } from "vite";

const SMALLEST = 40_000,
  LATE: [name: string, test: RegExp][] = [
    ["maps", /[\\/]src[\\/]chrome[\\/](?:beacons|floorlook|following|look|marklayer|reach|storeys)\.ts$/],
    ["snowbirds", /[\\/]src[\\/]events[\\/]snowbirds\.(?:json|ts)$/],
    ["harbour", /[\\/]src[\\/]old[\\/](?:harbour\.json|harbour\.ts|lots\.ts)$/],
  ];
export const fewer: BuildOptions["rolldownOptions"] = {
  output: {
    strictExecutionOrder: true,
    codeSplitting: {
      groups: [
        ...LATE.map(([name, test]) => ({ name, test, priority: 1, includeDependenciesRecursively: false })),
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
