import { writeFileSync } from "node:fs";
import raw from "../builder/kinds.json" with { type: "json" };
import { looksOf, shapesIn, stocked } from "../src/checks/drawn.ts";
import { feetOf } from "../src/checks/feet.ts";
import type { Kind } from "../src/design/item-kind.ts";
import { madeOf, works } from "../src/furniture/works.ts";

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
  ],
  lines = [...new Map(rows)].map(([name, feet]) => `${JSON.stringify(name)}: ${JSON.stringify(feet)}`);
writeFileSync(new URL("../builder/feet-1.json", import.meta.url), `{\n  ${lines.join(",\n  ")}\n}\n`);
