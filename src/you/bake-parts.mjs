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
const [from, to, ...only] = process.argv.slice(2), WIDE = rules.metres, short = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767), byte = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127), flat = (list, f) => list.flatMap((p) => p.map(f));
/** Shares in whole parts of 255 that still make up the whole. */
const parted = (w) => { const out = w.map((v) => Math.round(v * 255)); out[out.indexOf(Math.max(...out))] += 255 - out.reduce((a, b) => a + b, 0); return out; };
/** The sheet he is painted on: the body that the top comes from, that of the trousers, a narrow strip with the neck on its side, and the head over the loose strands of its hair. */
const { top, trousers, neck, head } = rules.cells, [high, low] = rules.neck, body = ([x, w]) => ([u, v]) => [x + u * w, v], round = ([u, v]) => [neck[0] + (v - high) / (low - high) * neck[1], u];
const PLACE = { top: body(top), open: body(top), arms: body(top), trousers: body(trousers), legs: body(trousers), hair: ([u, v]) => [head[0] + u * head[1], v / 2], loose: ([u, v]) => [head[0] + u * head[1], v / 2], strands: ([u, v]) => [head[0] + u * head[1], (1 + v) / 2], neck: round, nape: round };
const measured = JSON.parse(readFileSync(`${from}/measured.json`, "utf8"));
for (const file of readdirSync(from)) {
  const id = file.replace(/\.json$/, "");
  if (!/_Adult_\d+\.json$/.test(file) || (only.length && !only.includes(id))) continue;
  const raw = JSON.parse(readFileSync(`${from}/${file}`, "utf8")), { off, way } = raw, shapes = SEWN[id] ? SEWN[id][1](raw.shapes, JSON.parse(readFileSync(`${from}/${SEWN[id][0]}.json`, "utf8")).shapes) : raw.shapes, out = `${to}/${rules.files}-${id}.glb`;
  if (existsSync(out)) throw new Error(`${out} is there already and the page may read it: choose a new name in parts.json`);
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene(), acc = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
  const add = (name, p) => scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
  for (const [name, m] of Object.entries(shapes)) {
    const [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(m.t.flat()), true, true), order = (list) => { const o = Array(count); list.forEach((v, k) => { if (remap[k] !== 0xffffffff) o[remap[k]] = v; }); return o; };
    add(name, doc.createPrimitive().setIndices(acc("SCALAR", new Uint16Array(m.t.flat().map((k) => remap[k])))).setAttribute("POSITION", acc("VEC3", new Int16Array(flat(order(m.v), (v) => short(v / 100 / WIDE))), true)).setAttribute("NORMAL", acc("VEC3", new Int8Array(flat(order(m.n), byte)), true))
      .setAttribute("TEXCOORD_0", acc("VEC2", new Uint16Array(order(m.uv).flatMap((p) => PLACE[name](p).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)))), true)).setAttribute("TEXCOORD_1", acc("VEC2", new Uint16Array((m.to ? order(m.to) : Array(count).fill([0, 0])).flatMap((p) => p.map((v) => Math.round(v * 65535)))), true)).setAttribute("JOINTS_0", acc("VEC4", new Uint8Array(order(m.j).flat()))).setAttribute("WEIGHTS_0", acc("VEC4", new Uint8Array(order(m.w).flatMap(parted)), true)));
  }
  add("map", doc.createPrimitive().setMode(0).setAttribute("POSITION", acc("VEC3", new Int16Array(flat(off.flat(), (v) => short(v / 100 / WIDE))), true)).setAttribute("NORMAL", acc("VEC3", new Int8Array(flat(way.flat(), byte)), true)));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(out, doc);
  const bones = bodyOf(id), { at, size } = skullOf(id, bones);
  measured[id].skull = { at: at.map((v, k) => +(v + bones.rest[bones.names.indexOf("head")].getComponent(k)).toFixed(4)), size: size.map((v, k) => Math.min(v, MOST[k])) };
  console.log(id, statSync(out).size, "bytes", Object.values(shapes).reduce((n, m) => n + m.t.length, 0), "triangles");
}
if (Object.values(measured).every((m) => m.skull)) {
  const table = `${to}/${rules.table}.json`;
  if (existsSync(table)) throw new Error(`${table} is there already and the page may read it: choose a new name in parts.json`);
  writeFileSync(table, JSON.stringify(measured));
}
