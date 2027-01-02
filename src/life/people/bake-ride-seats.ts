import { readFileSync, writeFileSync } from "node:fs";
import { Euler } from "three";
import frame from "./bake-bikes.json" with { type: "json" };
import { bodyOf, half, keptOf, skullOf } from "./body.ts";
import type { Rows } from "./motion.ts";
import { cell, type Fit, STOP, skeleton } from "./pose.ts";

const [to] = process.argv.slice(2),
  TURNS = 20,
  STEPS = 7,
  SAME = 0.004,
  rows: Record<string, Rows> = {},
  people: Record<
    string,
    {
      table: number;
      raise: Record<string, number>;
      heads: Record<string, number[][]>;
      skull: ReturnType<typeof skullOf>;
    }
  > = {},
  tables: number[][] = [];
const fits = Object.keys(frame.fits) as Fit[];
fits.forEach((fit, k) => {
  rows[fit] = { ride: [k * (TURNS + STEPS), TURNS], stop: [k * (TURNS + STEPS) + TURNS, STEPS] };
});
for (const { id } of JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8"))) {
  const body = bodyOf(id),
    kept = keptOf(body.names).map((n: string) => body.names.indexOf(n)),
    { pose, raiseFor, of } = skeleton(body),
    table: number[] = [],
    head = of("head"),
    heads: Record<string, number[][]> = {},
    raise: Record<string, number> = {};
  for (const fit of fits) {
    const poses = [
      ...Array.from({ length: TURNS }, (_, k) => pose(fit, (k / TURNS) * Math.PI * 2)),
      ...Array.from({ length: STEPS }, (_, k) => pose(fit, STOP, k / (STEPS - 1))),
    ];
    raise[fit] = +raiseFor(fit).toFixed(3);
    heads[fit] = poses
      .slice(TURNS)
      .map((p) => [...p.at[head].toArray(), new Euler().setFromQuaternion(p.turn[head]).x].map((v) => +v.toFixed(3)));
    for (const p of poses) for (const k of kept) table.push(...cell(body, p, k));
  }
  let own = tables.findIndex((t) => t.every((v, k) => Math.abs(v - table[k]) < SAME));
  if (own < 0) {
    own = tables.length;
    tables.push(table);
    writeFileSync(`${to}/folk/seat-${own}.pose`, new Uint16Array(table.map(half)));
  }
  people[id] = { table: own, raise, heads, skull: skullOf(id, body) };
  console.log(id, "table", own, JSON.stringify(raise), JSON.stringify(people[id].skull));
}
writeFileSync(`${to}/folk/seats.json`, JSON.stringify({ rows, stop: STOP, people }));
console.log(tables.length, "tables of", tables[0].length * 2, "bytes");
