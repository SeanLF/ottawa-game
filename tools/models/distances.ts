import { type Document, NodeIO, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, dequantize, meshopt, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { Triangle, Vector3 } from "three";
import { backed, type Skin } from "./backing.ts";
import rows from "./distances.json" with { type: "json" };

const [from, to, file] = process.argv.slice(2),
  row = (rows.models as Record<string, { to: string; front: string; behind: string; loose: number[] }>)[file];
if (!row) throw new Error(`no row for ${file}`);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const partsOf = (doc: Document) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
const numbers = (p: Primitive, name: string, width: number, scale = 1): Float32Array => {
  const from = p.getAttribute(name);
  if (!from) throw new Error(`no ${name}`);
  const out = new Float32Array(from.getCount() * width),
    one: number[] = [];
  for (let k = 0; k < from.getCount(); k += 1) {
    from.getElement(k, one);
    for (let c = 0; c < width; c += 1) out[k * width + c] = one[c] * scale;
  }
  return out;
};
const listOf = (p: Primitive): Uint32Array => new Uint32Array(p.getIndices()?.getArray() ?? []);
const joined = (a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
};
const listed = (doc: Document, p: Primitive, list: Uint32Array): void => {
  p.setIndices(
    doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(list)).setBuffer(doc.getRoot().listBuffers()[0]),
  );
  compactPrimitive(p);
};
const meanOf = (tint: Float32Array): number[] =>
  [0, 1, 2, 3].map((c) => {
    let sum = 0;
    for (let k = c; k < tint.length; k += 4) sum += tint[k];
    return (sum * 4) / tint.length;
  });
const faced = (doc: Document, front: Primitive, behind: Primitive, scale: number): void => {
  const skin = (p: Primitive): Skin => ({
      xyz: numbers(p, "POSITION", 3, scale),
      normal: numbers(p, "NORMAL", 3),
      list: listOf(p),
    }),
    a = skin(front),
    b = skin(behind),
    { moved, stays, proud } = backed(a, b),
    tint = numbers(front, "COLOR_0", 4),
    mean = meanOf(tint),
    count = a.xyz.length / 3,
    whole: [string, "VEC3" | "VEC4", Float32Array<ArrayBuffer>][] = [
      ["POSITION", "VEC3", joined(numbers(front, "POSITION", 3), numbers(behind, "POSITION", 3))],
      ["NORMAL", "VEC3", joined(a.normal, b.normal)],
      [
        "COLOR_0",
        "VEC4",
        joined(
          tint,
          new Float32Array((b.xyz.length / 3) * 4).map((_, k) => mean[k % 4]),
        ),
      ],
    ];
  for (const [name, type, array] of whole)
    front.setAttribute(
      name,
      doc.createAccessor().setType(type).setArray(array).setBuffer(doc.getRoot().listBuffers()[0]),
    );
  listed(doc, front, Uint32Array.from([...proud, ...moved.map((k) => k + count)]));
  listed(doc, behind, stays);
};
const areaOf = (xyz: Float32Array, list: Uint32Array): number => {
  const at = (k: number) => new Vector3().fromArray(xyz, list[k] * 3);
  let sum = 0;
  for (let k = 0; k < list.length; k += 3) sum += new Triangle(at(k), at(k + 1), at(k + 2)).getArea();
  return sum;
};
const spare = (doc: Document, p: Primitive, scale: number, error: number, kept: number): void => {
  const xyz = numbers(p, "POSITION", 3, scale),
    tint = numbers(p, "COLOR_0", 4),
    whole = listOf(p),
    least = areaOf(xyz, whole) * kept;
  let list = whole;
  for (let most = whole.length / 3 < rows.small ? error * rows.finer : error; most > rows.finest; most /= 2) {
    [list] = MeshoptSimplifier.simplifyWithAttributes(
      whole,
      xyz,
      3,
      tint,
      4,
      [rows.tint, rows.tint, rows.tint, 0],
      null,
      0,
      most,
      ["ErrorAbsolute", "Permissive", "Prune"],
    );
    if (areaOf(xyz, list) >= least) break;
  }
  listed(doc, p, list.length ? list : whole.slice(0, 3));
};
for (const [tag, error] of Object.entries(rows.errors)) {
  const doc = await io.read(`${from}/${file}-close.glb`),
    node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh());
  if (!node) throw new Error("no mesh");
  const scale = node.getWorldScale()[0],
    parts = partsOf(doc),
    named = (name: string) => {
      const found = parts.find((p) => p.getMaterial()?.getName() === name);
      if (!found) throw new Error(`no ${name}`);
      return found;
    };
  await doc.transform(dequantize());
  faced(doc, named(row.front), named(row.behind), scale);
  for (const p of parts) if (tag !== "far") p.setAttribute("NORMAL", null);
  await doc.transform(weld());
  for (const [k, p] of parts.entries()) spare(doc, p, scale, error, row.loose.includes(k) ? 0 : rows.kept);
  const triangles = parts.map((p) => `${p.getMaterial()?.getName()} ${listOf(p).length / 3}`);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${to}/${row.to}${tag === "mid" ? "-2" : ""}-${tag}.glb`, doc);
  console.log(tag, triangles.join(", "));
}
