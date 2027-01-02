import { writeFileSync } from "node:fs";
import { fittingShapes, pieceShapes, rowsOf, type Shape } from "../src/checks/shapes.ts";

const pieces = await pieceShapes();
if (!pieces) throw new Error("needs the city data");
const section = (name: string, all: readonly Shape[]): string => {
  const lines = all.map(({ id, hulls }) => `${JSON.stringify(id)}: ${JSON.stringify(rowsOf(hulls))}`);
  return `  "${name}": {\n    ${lines.join(",\n    ")}\n  }`;
};
writeFileSync(
  new URL("../src/place/buildings/interiors/outlines-1.json", import.meta.url),
  `{\n${[
    section("goods", pieces.goods),
    section("pots", pieces.pots),
    section(
      "fittings",
      fittingShapes().filter(({ hulls }) => hulls.length),
    ),
  ].join(",\n")}\n}\n`,
);
