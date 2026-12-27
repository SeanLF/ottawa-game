import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { Document, Logger } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { bodyOf, skullOf } from "../people/body.mjs";
import { io } from "../people/source.mjs";
import rules from "./parts.json" with { type: "json" };
import { closes } from "./sewn.mjs";

/** Packs what bake-parts.py made. Whoever comes later is cut alone, with the table of the others in that folder as measured.json, and `table` gets a new name. Run: node src/you/bake-parts.mjs <its folder> <folder of the models> [person ...]. The pictures are copied from its folder by hand. */
/** Whose clothes are finished here, on whose body: the shapes of that one, from another run of bake-parts.py, lie in the same folder. */
const SEWN = { Female_Adult_06: ["Female_Adult_08", closes] };
/** A hat that went round all of this hair would hang about the ears: more than this is pressed in under it. */
const MOST = [0.1, 0.1, 0.105];
const [from, to, ...only] = process.argv.slice(2),
  WIDE = rules.metres,
  short = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767),
  byte = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127),
  flat = (list, f) => list.flatMap((p) => p.map(f));
const measured = JSON.parse(readFileSync(`${from}/measured.json`, "utf8"));
for (const file of readdirSync(from)) {
  const id = file.replace(/\.json$/, "");
  if (!/_Adult_\d+\.json$/.test(file) || (only.length && !only.includes(id))) continue;
  const raw = JSON.parse(readFileSync(`${from}/${file}`, "utf8")),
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
