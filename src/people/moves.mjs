import { readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.mjs";
import { MOVES, mover } from "./moves.ts";
import { cell } from "./pose.ts";

const [to] = process.argv.slice(2), SAME = 0.004, acts = {}, tables = [], people = {};
let rows = 0;
for (const [name, { frames, fps, speed }] of Object.entries(MOVES)) { acts[name] = [rows, frames, fps, speed]; rows += frames; }
for (const { id } of JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8"))) {
  const body = bodyOf(id), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), { pose } = mover(body), table = Object.entries(MOVES).flatMap(([name, { frames }]) => Array.from({ length: frames }, (_, k) => pose(name, k)).flatMap((p) => kept.flatMap((q) => cell(body, p, q))));
  let own = tables.findIndex((t) => t.every((v, k) => Math.abs(v - table[k]) < SAME));
  if (own < 0) { own = tables.push(table) - 1; writeFileSync(`${to}/folk/moves-${own}.pose`, new Uint16Array(table.map(half))); }
  people[id] = own;
}
writeFileSync(`${to}/folk/moves.json`, JSON.stringify({ acts, people }));
console.log(tables.length, "tables of", tables[0].length * 2, "bytes,", rows, "rows");
