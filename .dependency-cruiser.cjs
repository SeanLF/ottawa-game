const LAYERS = ["base", "place", "life", "play", "interface"],
  layersPointDown = LAYERS.slice(0, -1).map((name, k) => ({
    name: `${name}-knows-nothing-above`,
    comment: `the layers, lowest first: ${LAYERS.join(", ")}. An area imports its own layer and those below. What two layers need moves down; what a lower one must cause above, it says as an event`,
    severity: "error",
    from: { path: `^src/${name}/`, pathNot: "[.]test[.]tsx?$" },
    to: { path: `^src/(${LAYERS.slice(k + 1).join("|")})/|^src/[^/]+$` },
  }));
layersPointDown.push({
  name: "every-area-has-a-layer",
  comment: "a new folder goes into one of the five layers",
  severity: "error",
  from: {},
  to: { path: "^src/[^/]+/", pathNot: `^src/(${LAYERS.join("|")}|server|checks)/` },
});
module.exports = {
  forbidden: [
    {
      name: "no-circles",
      severity: "error",
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    ...layersPointDown,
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
      comment:
        "a rules.ts works from what it is given: zod, three's plain number helpers and other rules, no page, picture, sound or state",
      severity: "error",
      from: { path: "^src/.*/rules[.]ts$" },
      to: {
        path: "^node_modules/|^src/(base/(core/(runtime-globals|world-settings|controls|old-city-check)|drawing|sound)|interface/(hud|app|browser-page)|place/rendering)",
        pathNot: "/zod|/three/src/math/MathUtils[.]js$",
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
      from: { path: "^src/base/contracts/", pathNot: "[.](test|worker)[.]ts$" },
      to: { path: "^(src/|node_modules/)", pathNot: "^src/base/contracts/|/zod" },
    },
    {
      name: "core-is-innermost",
      comment: "areas import the core, the core imports no area: what it needs comes in as a value or a row",
      severity: "error",
      from: { path: "^src/base/core/", pathNot: "[.]test[.]ts$" },
      to: { path: "^src/", pathNot: "^src/base/(core|contracts)/" },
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
      to: { path: "^src/", pathNot: "^src/(server|base/(contracts|core))/" },
    },
  ],
  options: {
    parser: "swc",
    tsConfig: { fileName: "tsconfig.json" },
    exclude: "^vendor/",
    doNotFollow: { path: ["node_modules"] },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"] },
    baseline: { mode: "shrink-only", staleEntriesSeverity: "error" },
  },
};
