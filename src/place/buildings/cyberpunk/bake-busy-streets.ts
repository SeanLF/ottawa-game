import { writeFileSync } from "node:fs";
import type { Named } from "../../ground/roads/street-names.ts";
import look from "./look.json" with { type: "json" };

const [server = "http://127.0.0.1:8318"] = process.argv.slice(2),
  r = await fetch(`${server}/names`);
if (!r.ok) throw new Error(`/names ${r.status}`);
const names = new Set(look.busy.streets),
  rows: Named[] = await r.json(),
  lines = rows.filter(([name]) => names.has(name)),
  found = new Set(lines.map(([name]) => name)),
  lost = [...names].filter((n) => !found.has(n));
if (lost.length) throw new Error(`no such street: ${lost.join(", ")}`);
writeFileSync(
  new URL("./bake-busy-streets.json", import.meta.url),
  `[\n${lines.map(([, line]) => JSON.stringify(line.map(Math.round))).join(",\n")}\n]\n`,
);
console.log(`${found.size} streets, ${lines.length} lines`);
