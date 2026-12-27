import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { bodyOf, skullOf } from "../people/body.ts";
import rules from "./parts.json" with { type: "json" };
import { packs } from "./packed.ts";
import { closes } from "./sewn.ts";

interface Part {
  t: number[][];
}
type Parts = Record<string, Part>;
const SEWN: Record<string, [string, (shapes: Parts, body: Parts) => Parts]> = {
  Female_Adult_06: ["Female_Adult_08", closes],
};
const MOST = [0.1, 0.1, 0.105];
const [from, to, ...only] = process.argv.slice(2);
const measured: Record<string, { skull?: { at: number[]; size: number[] } }> = JSON.parse(
  readFileSync(`${from}/measured.json`, "utf8"),
);
for (const file of readdirSync(from)) {
  const id = file.replace(/\.json$/, "");
  if (!/_Adult_\d+\.json$/.test(file) || (only.length && !only.includes(id))) continue;
  const raw: { off: number[][]; way: number[][]; shapes: Parts } = JSON.parse(readFileSync(`${from}/${file}`, "utf8")),
    { off, way } = raw,
    shapes = SEWN[id]
      ? SEWN[id][1](raw.shapes, JSON.parse(readFileSync(`${from}/${SEWN[id][0]}.json`, "utf8")).shapes)
      : raw.shapes,
    out = `${to}/${rules.files}-${id}.glb`;
  if (existsSync(out))
    throw new Error(`${out} is there already and the page may read it: choose a new name in parts.json`);
  await packs({ shapes, off, way }, out);
  const bones = bodyOf(id),
    { at, size } = skullOf(id, bones);
  measured[id].skull = {
    at: at.map((v, k) => +(v + bones.rest[bones.names.indexOf("head")].getComponent(k)).toFixed(4)),
    size: size.map((v, k) => Math.min(v, MOST[k])),
  };
  console.log(
    id,
    statSync(out).size,
    "bytes",
    Object.values(shapes).reduce((n, m) => n + m.t.length, 0),
    "triangles",
  );
}
if (Object.values(measured).every((m) => m.skull)) {
  const table = `${to}/${rules.table}.json`;
  if (existsSync(table))
    throw new Error(`${table} is there already and the page may read it: choose a new name in parts.json`);
  writeFileSync(table, JSON.stringify(measured));
}
