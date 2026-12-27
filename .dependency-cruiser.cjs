module.exports = {
  forbidden: [
    {
      name: "no-circles",
      severity: "error",
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    {
      name: "areas-meet-at-their-index",
      comment:
        "an area of src/ is a folder; another area uses what its index.ts gives out, or the shared src/contracts/, src/core/ and src/draw/",
      severity: "error",
      from: { path: "^src/([^/]+)/", pathNot: "[.]test[.]tsx?$" },
      to: {
        path: "^src/[^/]+/",
        pathNot: ["^src/$1/", "^src/(contracts|core|draw)/", "^src/[^/]+/index[.](ts|tsx|mjs)$"],
      },
    },
    {
      name: "nobody-imports-the-wiring",
      comment: "main.ts puts the areas together; what others need belongs in an area",
      severity: "error",
      from: {},
      to: { path: "^src/main[.]ts$" },
    },
    {
      name: "tests-stay-out-of-the-page",
      severity: "error",
      from: { path: "^src/", pathNot: "[.]test[.]tsx?$" },
      to: { path: "[.]test[.]tsx?$" },
    },
  ],
  options: {
    parser: "swc",
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: ["node_modules"] },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"] },
    baseline: { mode: "shrink-only", staleEntriesSeverity: "error" },
  },
};
