import { existsSync } from "node:fs";
import { Accessor, Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { quantize } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { type BufferGeometry, Vector3 } from "three";
import { z } from "zod";
import { crownOf, fitting, flared, frameOf, inside, joined, type Soup, shapeRow, spraysOf } from "./crown-shapes.ts";
import raw from "./shape.json" with { type: "json" };
import stand from "./tree-forms.json" with { type: "json" };

const still = { addEventListener: () => undefined, removeEventListener: () => undefined, style: {} };
Object.assign(globalThis, { document: { createElementNS: () => still } });
const { Tree } = await import("@dgreenheck/ez-tree");
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });

const REPEATS = 2;
const grain = (wood: BufferGeometry): number[] => {
  const { position: at, uv } = wood.attributes,
    out: number[] = [];
  let first = 0,
    along = 0,
    was: number[] | null = null;
  for (let k = 0; k < at.count; k += 1) {
    if (uv.getX(k) !== 1) continue;
    const ring = Array.from({ length: k - first }, (_, q) => [0, 1, 2].map((c) => at.getComponent(first + q, c))),
      middle = [0, 1, 2].map((c) => ring.reduce((sum, p) => sum + p[c], 0) / ring.length),
      girth = Math.hypot(...ring[0].map((v, c) => v - middle[c])) * Math.PI * 2;
    if (was) along += (Math.hypot(...middle.map((v, c) => v - was![c])) * REPEATS) / Math.max(girth, 0.3);
    for (let q = first; q <= k; q += 1) out.push(uv.getX(q) * REPEATS, along);
    was = middle;
    first = k + 1;
  }
  return out;
};
const trunk = (wood: BufferGeometry, most: number): Soup => {
  const list = (name: string) => Array.from(wood.attributes[name].array),
    index = new Uint32Array(wood.index!.array),
    at = new Float32Array(wood.attributes.position.array);
  let [kept] = MeshoptSimplifier.simplify(index, at, 3, most * 3, 1, ["Prune"]);
  if (kept.length > most * 3.6) [kept] = MeshoptSimplifier.simplifySloppy(index, at, 3, null, most * 3, 1);
  return { at: [...at], up: list("normal"), uv: grain(wood), ink: [], index: [...kept] };
};
const packed = ({ at, up, uv, ink, index }: Soup): Soup => {
  const names = new Map<number, number>();
  for (const k of index) if (!names.has(k)) names.set(k, names.size);
  const pick = (from: number[], wide: number) =>
    from.length ? [...names.keys()].flatMap((k) => from.slice(k * wide, k * wide + wide)) : [];
  return {
    at: pick(at, 3),
    up: pick(up, 3),
    uv: pick(uv, 2),
    ink: pick(ink, 3),
    index: index.map((k) => names.get(k)!),
  };
};
const put = (doc: Document, name: string, soup: Soup, { wide, high }: { wide: number; high: number }): void => {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer(),
    list = (type: "VEC2" | "VEC3", from: number[]) =>
      doc.createAccessor().setType(Accessor.Type[type]).setArray(new Float32Array(from)).setBuffer(buffer),
    primitive = doc
      .createPrimitive()
      .setAttribute(
        "POSITION",
        list(
          "VEC3",
          soup.at.map((v, k) => v / (k % 3 === 1 ? high : wide)),
        ),
      )
      .setAttribute("NORMAL", list("VEC3", soup.up))
      .setAttribute("TEXCOORD_0", list("VEC2", soup.uv))
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(soup.index)).setBuffer(buffer));
  if (soup.ink.length) primitive.setAttribute("_INK", list("VEC3", soup.ink));
  const mesh = doc.createMesh(name).addPrimitive(primitive);
  doc.getRoot().listScenes()[0].addChild(doc.createNode(name).setMesh(mesh));
};
type Row = z.infer<typeof shapeRow>;
const shape = z.record(z.string(), shapeRow).parse(raw);
const levels = (row: readonly (number | null)[]): Record<string, number> =>
  Object.fromEntries(row.flatMap((v, k) => (v === null ? [] : [[k, v]])));
const grow = ({ preset, type, branch, force, leaves }: Row, seed: number) => {
  const tree = new Tree();
  tree.loadPreset(preset);
  const { options } = tree;
  Object.assign(options, { type, seed: options.seed + seed });
  for (const [name, value] of Object.entries(branch))
    Object.assign(options.branch, { [name]: Array.isArray(value) ? levels(value) : value });
  options.branch.force.strength = force;
  Object.assign(options.leaves, leaves);
  tree.generate();
  return { leaves: tree.leavesMesh.geometry, wood: tree.branchesMesh.geometry };
};
const most = 65535;
for (const [form, row] of Object.entries(shape)) {
  const file = `public/trees/stand-${form}.glb`;
  if (existsSync(file)) {
    console.log(file, "is there already");
    continue;
  }
  const doc = new Document();
  doc.createScene();
  for (const [variant, seed] of row.seeds.entries()) {
    const { leaves, wood } = grow(row, seed),
      at = wood.attributes.position,
      spot = new Vector3();
    if (Math.max(leaves.attributes.position.count, at.count) > most) throw new Error(`${form} has too many corners`);
    const grown = spraysOf(leaves),
      frame = frameOf(grown, row),
      fit = fitting(grown, frame),
      { high } = frame;
    for (const spray of grown) fit(spray.at, false);
    const kept = grown.filter((spray) => inside(spray, frame, row));
    for (let k = 0; k < at.count; k += 1) {
      spot.fromBufferAttribute(at, k);
      if (spot.y > high * 0.1) fit(spot, true);
      at.setXYZ(k, ...flared(spot, high, row.branch.radius[0], row.foot, seed).toArray());
    }
    const span = { wide: row.wide * high, high };
    for (const [level, { wood: triangles }] of Object.entries(stand.levels)) {
      const leaf = crownOf(kept, frame, row, {
          level,
          seed,
          evergreen: stand.forms[form as keyof typeof stand.forms].evergreen,
        }),
        whole = trunk(wood, triangles),
        stem = packed(row.joined ? { ...whole, index: joined(whole.at, whole.index, row.joined * high) } : whole);
      put(doc, `${variant}-${level}-leaf`, leaf, span);
      put(doc, `${variant}-${level}-wood`, stem, span);
      console.log(form, variant, level, "leaf", leaf.index.length / 3, "wood", stem.index.length / 3);
    }
  }
  await doc.transform(quantize());
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(file, doc);
}
