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
        pathNot: ["^src/$1/", "^src/(contracts|core|draw)/", "^src/[^/]+/index[.]tsx?$"],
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
    {
      name: "rules-are-pure",
      comment: "a rules.ts works from what it is given: zod and other rules, no page, picture, sound or state",
      severity: "error",
      from: { path: "^src/.*/rules[.]ts$" },
      to: {
        path: "^node_modules/|^src/(core/(core|world|controls|past)|chrome|shell|page|draw|sound|gpu)",
        pathNot: "/zod",
      },
    },
    {
      name: "rules-do-not-read-the-machine",
      severity: "error",
      from: { path: "^src/.*/rules[.]ts$" },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "contracts-stand-alone",
      comment: "both sides read a contract, so it knows neither",
      severity: "error",
      from: { path: "^src/contracts/", pathNot: "[.](test|worker)[.]ts$" },
      to: { path: "^(src/|node_modules/)", pathNot: "^src/contracts/|/zod" },
    },
    {
      name: "core-is-innermost",
      comment: "areas import the core, the core imports no area: what it needs comes in as a value or a row",
      severity: "error",
      from: { path: "^src/core/", pathNot: "[.]test[.]ts$" },
      to: { path: "^src/", pathNot: "^src/(core|contracts)/" },
    },
    {
      name: "page-and-server-meet-in-contracts",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/server/|[.]test[.]tsx?$" },
      to: { path: "^src/server/.*[.]ts$" },
    },
    {
      name: "server-knows-no-page",
      severity: "error",
      from: { path: "^src/server/", pathNot: "[.]test[.]ts$" },
      to: { path: "^src/", pathNot: "^src/(server|contracts|core)/" },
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
