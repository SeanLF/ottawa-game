import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stemIn } from "../src/checks/stem.ts";
import { forms, table } from "../src/place/nature/plants/tree-forms.ts";

const STEP = 0.04,
  TOP = 0.52,
  ROOT = 0.002,
  EXACT = 1e4,
  heights = Array.from({ length: Math.round(TOP / STEP) + 1 }, (_, k) => Math.max(ROOT, k * STEP)),
  rows = await Promise.all(
    table.variants.flatMap((variant) =>
      forms.map(async (form) => {
        const file = fileURLToPath(new URL(`../public/trees/stand-${form}.glb`, import.meta.url)),
          loops = await stemIn(file, `${variant}-near-wood`, heights);
        return loops.map(({ x, z, r }) => [x, z, r].map((v) => Math.round(v * EXACT) / EXACT + 0));
      }),
    ),
  );
writeFileSync(
  new URL("../src/place/nature/plants/stems-2.json", import.meta.url),
  `{\n  "step": ${STEP},\n  "stems": [\n    ${rows.map((row) => JSON.stringify(row)).join(",\n    ")}\n  ]\n}\n`,
);
