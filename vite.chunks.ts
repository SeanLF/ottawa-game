import type { BuildOptions, Plugin } from "vite";

const SMALLEST = 40_000;
export const fewer: BuildOptions["rolldownOptions"] = {
  output: {
    strictExecutionOrder: true,
    codeSplitting: {
      groups: [{ name: "shared", minShareCount: 2, entriesAware: true, entriesAwareMergeThreshold: SMALLEST }],
    },
  },
};
export const oneThree: Plugin = {
  name: "one-three",
  apply: "build",
  config: () => ({ resolve: { alias: [{ find: /^three$/, replacement: "three/webgpu" }] } }),
};
