import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../../people/body.mjs";
import { cell } from "../../people/pose.ts";
import { ACTS, undead } from "./poses.ts";

const [folk, out = folk] = process.argv.slice(2), NAME = "undead-2", tables = {}, sorts = {};
if (existsSync(`${out}/${NAME}.json`)) throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in the game`);
for (const { id } of ["index", "young"].flatMap((list) => JSON.parse(readFileSync(`${folk}/${list}.json`, "utf8")))) {
  const body = bodyOf(id), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), { pose } = undead(body), acts = {}, rows = [], sort = id.replace(/_\d+$/, "");
  for (const [name, { frames, fps, speed }] of Object.entries(ACTS)) { acts[name] = [rows.length, frames, fps, speed]; for (let k = 0; k < frames; k += 1) { const p = pose(name, k); rows.push(kept.flatMap((q) => cell(body, p, q))); } }
  const table = rows.flat();
  if (!tables[sort]) { tables[sort] = table; sorts[sort] = acts; writeFileSync(`${out}/${NAME}-${sort}.pose`, new Uint16Array(table.map(half))); }
  else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004)) throw new Error(`${id} has another skeleton than the rest of ${sort}`);
}
writeFileSync(`${out}/${NAME}.json`, JSON.stringify(sorts));
console.log(Object.entries(tables).map(([sort, t]) => `${sort} ${t.length * 2} bytes`).join(", "));
