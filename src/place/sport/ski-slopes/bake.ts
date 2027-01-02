import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../../../life/people/body.ts";
import { cell } from "../../../life/people/pose.ts";
import { FPS, FRAMES, type Held, SPEED, skier } from "./skier-poses.ts";

const [folk, out = folk] = process.argv.slice(2),
  NAME = "skiing-1",
  tables: Record<string, number[]> = {},
  sorts: Record<string, { ski: number[] }> = {},
  gear: Record<string, Held[][]> = {};
if (existsSync(`${out}/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in skiers.ts`);
for (const { id } of JSON.parse(readFileSync(`${folk}/index.json`, "utf8"))) {
  const body = bodyOf(id),
    kept: number[] = keptOf(body.names).map((n: string) => body.names.indexOf(n)),
    { pose, held } = skier(body),
    sort = id.replace(/_\d+$/, ""),
    rounds = Array.from({ length: FRAMES }, (_, k) => k),
    table = rounds.flatMap((k) => {
      const p = pose(k);
      return kept.flatMap((q) => cell(body, p, q));
    });
  if (!tables[sort]) {
    tables[sort] = table;
    sorts[sort] = { ski: [0, FRAMES, FPS, SPEED] };
    gear[sort] = rounds.map(held);
    writeFileSync(`${out}/${NAME}-${sort}.pose`, new Uint16Array(table.map(half)));
  } else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004))
    throw new Error(`${id} has another skeleton than the rest of ${sort}`);
}
writeFileSync(`${out}/${NAME}.json`, JSON.stringify(sorts));
writeFileSync(`${out}/${NAME}-gear.json`, JSON.stringify(gear));
console.log(
  Object.entries(tables)
    .map(([sort, t]) => `${sort} ${t.length * 2} bytes`)
    .join(", "),
);
