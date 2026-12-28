import { mkdirSync, readFileSync, statSync } from "node:fs";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";
import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Form } from "./made.ts";
import { LOOKS } from "./looks.ts";
import { shown } from "./events.ts";
import { made as built } from "./made.ts";
import type { Level } from "./rows.ts";
import { stands } from "./ribwall.ts";
import { DRY, goods } from "./winter.ts";

interface PlacedModel {
  parts?: [string, number?, number?, number?, number?, number?][];
  sizes: Record<Level, number>;
  skip?: string[];
  goods?: string;
  dry?: number;
}
type Maker = (level: Level) => Form;
const made: Record<string, Maker> = { ...built, ...shown, ...stands };
const looks: Record<string, number | undefined> = LOOKS;
const wares = new Map<string, (level: Level) => Pick<Form, "at" | "up" | "tone" | "index">>(Object.entries(goods));
const [from, out, ...only] = process.argv.slice(2),
  models: Record<string, PlacedModel> = JSON.parse(readFileSync(new URL("./models.json", import.meta.url), "utf8"));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, S.ready]);
mkdirSync(out, { recursive: true });
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const gather = async (parts: [string, number?, number?, number?, number?, number?][] = [], skip: string[] = []) => {
  const at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    index: number[] = [];
  for (const [file, x = 0, y = 0, z = 0, turn = 0, size = 1] of parts) {
    const place = new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(0, (turn * Math.PI) / 180, 0)),
        new Vector3(size, size, size),
      ),
      doc = await io.read(`${from}/${file}.glb`);
    for (const node of doc.getRoot().listNodes())
      for (const p of node.getMesh()?.listPrimitives() ?? []) {
        const m = place.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix())),
          P = p.getAttribute("POSITION"),
          N = p.getAttribute("NORMAL"),
          C = p.getAttribute("COLOR_0"),
          stuff = p.getMaterial(),
          look = looks[p.getMaterial()?.getName() ?? ""],
          start = at.length / 3,
          v = new Vector3(),
          c = [1, 1, 1];
        if (!stuff) throw new Error(`${file}: no material`);
        if (skip.includes(stuff.getName())) continue;
        const base = stuff.getBaseColorFactor();
        if (look === undefined) throw new Error(`${file}: no look for ${stuff.getName()}`);
        if (!P || !N) continue;
        for (let k = 0; k < P.getCount(); k += 1) {
          v.fromArray(P.getElement(k, [])).applyMatrix4(m).toArray(at, at.length);
          v.fromArray(N.getElement(k, [])).transformDirection(m).toArray(up, up.length);
          C?.getElement(k, c);
          tone.push(c[0] * base[0], c[1] * base[1], c[2] * base[2], look / 10);
        }
        for (const i of p.getIndices()?.getArray() ?? []) index.push(start + i);
      }
  }
  return formed({ at, up, tone, index });
};
const reduce = (g: BufferGeometry, want: number) => {
  const at = g.attributes.position.array,
    n = at.length / 3,
    extra = new Float32Array(n * 7),
    index = new Uint32Array(g.index?.array ?? []);
  if (!(at instanceof Float32Array)) throw new Error("positions are not floats");
  if (index.length / 3 <= want) return index;
  for (let k = 0; k < n; k += 1) {
    extra.set(g.attributes.normal.array.subarray(k * 3, k * 3 + 3), k * 7);
    extra.set(g.attributes.color.array.subarray(k * 4, k * 4 + 4), k * 7 + 3);
  }
  let [list] = S.simplifyWithAttributes(
    index,
    at,
    3,
    extra,
    7,
    [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 1],
    null,
    want * 3,
    0.5,
    ["Prune", "Permissive"],
  );
  if (list.length > want * 3 * 1.35) [list] = S.simplifySloppy(list, at, 3, null, want * 3, 0.5);
  return list;
};
const write = async (file: string, g: BufferGeometry, list: Uint32Array) => {
  const [remap, count] = S.compactMesh(list),
    doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)),
    buffer = doc.createBuffer(),
    part = doc.createPrimitive().setMaterial(doc.createMaterial("placed"));
  for (const [name, key, n, make] of [
    ["position", "POSITION", 3, Float32Array],
    ["normal", "NORMAL", 3, Float32Array],
    ["color", "COLOR_0", 4, Uint16Array],
  ] as const) {
    const old = g.attributes[name].array,
      now = new make(count * n);
    remap.forEach((to: number, k: number) => {
      if (to !== 0xffffffff)
        for (let q = 0; q < n; q += 1)
          now[to * n + q] =
            make === Uint16Array ? Math.round(Math.min(1, Math.max(0, old[k * n + q])) * 65535) : old[k * n + q];
    });
    part.setAttribute(
      key,
      doc
        .createAccessor()
        .setType(`VEC${n}`)
        .setNormalized(make === Uint16Array)
        .setArray(now)
        .setBuffer(buffer),
    );
  }
  part.setIndices(
    doc
      .createAccessor()
      .setType("SCALAR")
      .setArray(count < 65536 ? new Uint16Array(list) : new Uint32Array(list))
      .setBuffer(buffer),
  );
  doc
    .getRoot()
    .setDefaultScene(doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(part))));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeColor: 12 }));
  await io.write(file, doc);
  return [list.length / 3, statSync(file).size];
};
const laden = (
  g: BufferGeometry,
  list: Iterable<number>,
  form: Pick<Form, "at" | "up" | "tone" | "index"> | undefined,
  dry: number,
) => {
  const { position, normal, color } = g.attributes,
    kept = new Map<number, number>(),
    at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    index: number[] = [];
  for (const i of list) {
    if (!kept.has(i)) {
      kept.set(i, at.length / 3);
      at.push(...position.array.subarray(i * 3, i * 3 + 3));
      up.push(...normal.array.subarray(i * 3, i * 3 + 3));
      tone.push(...color.array.subarray(i * 4, i * 4 + 4));
    }
    index.push(kept.get(i)!);
  }
  const o = at.length / 3;
  for (const v of form?.at ?? []) at.push(v);
  for (const v of form?.up ?? []) up.push(v);
  for (const v of form?.tone ?? []) tone.push(v);
  for (const v of form?.index ?? []) index.push(o + v);
  for (let k = 0; k < at.length / 3; k += 1) {
    const look = tone[k * 4 + 3] * 10;
    if (at[k * 3 + 1] < dry && look < 8.6 && Math.abs(look - Math.round(look)) < 0.1)
      tone[k * 4 + 3] = (Math.round(look) + DRY) / 10;
  }
  return formed({ at, up, tone, index });
};
const formed = ({ at, up, tone, index }: Pick<Form, "at" | "up" | "tone" | "index">) => {
  const g = new BufferGeometry();
  for (const [name, list, n] of [
    ["position", at, 3],
    ["normal", up, 3],
    ["color", tone, 4],
  ] as [string, number[], number][])
    g.setAttribute(name, new BufferAttribute(new Float32Array(list), n));
  g.setIndex(index);
  return mergeVertices(g, 1e-4);
};
for (const [name, { parts, sizes, skip, goods: ware, dry = 0 }] of Object.entries(models)) {
  if (only.length && !only.includes(name)) continue;
  if (made[name]) {
    const said: string[] = [];
    for (const tag of Object.keys(sizes) as Level[]) {
      const g = formed(made[name](tag)),
        [tri, size] = await write(`${out}/placed-${name}-${tag}.glb`, g, new Uint32Array(g.index?.array ?? []));
      said.push(`${tag} ${tri} (${(size / 1000).toFixed(0)} kB)`);
    }
    console.log(`${name}: ${said.join(", ")}`);
    continue;
  }
  if (ware || dry) {
    const base = await gather(parts ?? [], skip),
      said: string[] = [];
    for (const [tag, want] of Object.entries(sizes) as [Level, number][]) {
      const all = laden(
          base,
          base.index?.count ? reduce(base, want) : [],
          ware ? wares.get(ware)?.(tag) : undefined,
          dry,
        ),
        [tri, size] = await write(`${out}/placed-${name}-${tag}.glb`, all, new Uint32Array(all.index?.array ?? []));
      said.push(`${tag} ${tri} (${(size / 1000).toFixed(0)} kB)`);
    }
    console.log(`${name}: ${said.join(", ")}`);
    continue;
  }
  const g = await gather(parts, skip),
    said: string[] = [`${name}: ${(g.index?.count ?? 0) / 3}`];
  for (const [tag, want] of Object.entries(sizes) as [Level, number][]) {
    const [tri, size] = await write(`${out}/placed-${name}-${tag}.glb`, g, reduce(g, want));
    said.push(`${tag} ${tri} (${(size / 1000).toFixed(0)} kB)`);
  }
  console.log(said.join(", "));
}
