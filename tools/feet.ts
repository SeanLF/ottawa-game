import { writeFileSync } from "node:fs";
import raw from "../builder/kinds.json" with { type: "json" };
import type { Kind } from "../src/base/design/item-kind.ts";
import { looksOf, placedIn, shapesIn, stocked } from "../src/checks/drawn.ts";
import { type Foot, feetOf } from "../src/checks/feet.ts";
import { madeOf, works } from "../src/place/street/furniture/construction-works.ts";
import models from "../src/place/street/props/prop-schema.json" with { type: "json" };

const stock = stocked();
if (!stock) throw new Error("needs the city data");
const kinds = raw as unknown as (Kind & { fill?: { with?: string[] } })[],
  carried = new Set(kinds.flatMap(({ fill }) => fill?.with ?? [])),
  shapes = await shapesIn(stock.pack),
  rows = [
    ...kinds.map((kind) => [kind.name, carried.has(kind.name) ? [] : feetOf(looksOf(kind, shapes))] as const),
    ...works
      .flatMap(madeOf)
      .filter(({ words }) => !words.length)
      .map(({ kind }) => [kind.looks[0].parts[0][0], feetOf(looksOf(kind, shapes))] as const),
  ];
const write = (file: string, all: readonly (readonly [string, Foot[]])[]): void => {
  const lines = [...new Map(all)].map(([name, feet]) => `${JSON.stringify(name)}: ${JSON.stringify(feet)}`);
  writeFileSync(new URL(file, import.meta.url), `{\n  ${lines.join(",\n  ")}\n}\n`);
};
write("../builder/feet-1.json", rows);
write(
  "../src/place/street/props/feet-1.json",
  await Promise.all(
    Object.keys(models).map(async (name) => {
      const drawn = await placedIn(name, "near");
      if (!drawn) throw new Error(`no shape for ${name}`);
      return [name, feetOf([drawn])] as const;
    }),
  ),
);
