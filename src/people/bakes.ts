// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.ts";
import { cell } from "./pose.ts";

/** Movements that a game brings along: one table for each skeleton, in new files, because the page may read the old ones. */
export const bake = (name, acts, poser, folk, out = folk) => {
  if (existsSync(`${out}/${name}.json`))
    throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
  const tables = {},
    sorts = {};
  for (const { id } of ["index", "young"].flatMap((list) => JSON.parse(readFileSync(`${folk}/${list}.json`, "utf8")))) {
    const body = bodyOf(id),
      kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
      { pose } = poser(body),
      own = {},
      rows = [],
      sort = id.replace(/_\d+$/, "");
    for (const [act, { frames, fps, speed }] of Object.entries(acts)) {
      own[act] = [rows.length, frames, fps, speed];
      for (let k = 0; k < frames; k += 1) {
        const p = pose(act, k);
        rows.push(kept.flatMap((q) => cell(body, p, q)));
      }
    }
    const table = rows.flat();
    if (!tables[sort]) {
      tables[sort] = table;
      sorts[sort] = own;
      writeFileSync(`${out}/${name}-${sort}.pose`, new Uint16Array(table.map(half)));
    } else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004))
      throw new Error(`${id} has another skeleton than the rest of ${sort}`);
  }
  writeFileSync(`${out}/${name}.json`, JSON.stringify(sorts));
  console.log(
    Object.entries(tables)
      .map(([sort, t]) => `${sort} ${t.length * 2} bytes`)
      .join(", "),
  );
};
