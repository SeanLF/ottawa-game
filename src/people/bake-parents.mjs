import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Matrix4 } from "three";
import { bodyOf, half, keptOf } from "./body.mjs";
import { holder } from "./holds.ts";
import { ABOVE, BELOW, rider } from "./parents.ts";
import { cell } from "./pose.ts";

/** Grown people keep their own walk and stand and only the arms change; children sit. */
const [folk, out = folk] = process.argv.slice(2), NAME = "parents-1", read = (name) => JSON.parse(readFileSync(`${folk}/${name}.json`, "utf8")), sorts = {}, tables = {};
if (existsSync(`${out}/${NAME}.json`)) throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in habits.json`);
const flat = ({ elements: e }) => [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]];
for (const { id, acts, bones: wide } of [...read("index"), ...read("young")]) {
  const body = bodyOf(id), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), sort = id.replace(/_\d+$/, ""), own = {}, rows = [], add = (name, list, fps, speed) => { own[name] = [rows.length, list.length, fps, speed]; rows.push(...list); };
  if (id.includes("Child")) for (const [name, { frames, fps, speed }] of Object.entries(ABOVE)) { const { pose } = rider(body); add(name, Array.from({ length: frames }, (_, k) => pose(name, k)).map((p) => kept.flatMap((q) => cell(body, p, q))), fps, speed); }
  else {
    const raw = readFileSync(`${folk}/${id}.bones`), clips = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), carry = holder(body), spine = kept.indexOf(carry.of("spine_05"));
    for (const [name, { base, most = 999, arms }] of Object.entries(BELOW)) {
      const [first, count, fps, speed] = acts[base], ahead = Array.from({ length: Math.min(count, most) }, (_, k) => {
        const row = Array.from(clips.slice((first + k) * wide * 12, (first + k + 1) * wide * 12), DataUtils.fromHalfFloat), chest = new Matrix4().set(...row.slice(spine * 12, spine * 12 + 12), 0, 0, 0, 1);
        for (const [bone, m] of carry.armsOf(name, arms)) row.splice(kept.indexOf(bone) * 12, 12, ...flat(chest.clone().multiply(m)));
        return row;
      });
      add(name, most < count ? [...ahead, ...ahead.slice(1, -1).reverse()] : ahead, fps, speed);
    }
  }
  const table = rows.flat();
  if (!tables[sort]) { tables[sort] = table; sorts[sort] = own; writeFileSync(`${out}/${NAME}-${sort}.pose`, new Uint16Array(table.map(half))); }
  else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004)) throw new Error(`${id} has another skeleton than the rest of ${sort}`);
}
writeFileSync(`${out}/${NAME}.json`, JSON.stringify(sorts));
console.log(Object.entries(tables).map(([sort, t]) => `${sort} ${t.length * 2} bytes`).join(", "));
