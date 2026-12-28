import { Accessor, Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import type { BufferGeometry, Vector3 } from "three";
import { hash } from "../core/chance.ts";
import stand from "./stand.json" with { type: "json" };

const still = { addEventListener: () => undefined, removeEventListener: () => undefined, style: {} };
Object.assign(globalThis, { document: { createElementNS: () => still } });
const { Tree } = await import("@dgreenheck/ez-tree");
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });

interface Soup {
  at: number[];
  up: number[];
  uv: number[];
  ink: number[];
  index: number[];
}
interface Leafy {
  leaves: BufferGeometry;
  middle: Vector3;
  keep: number;
  grown: number;
  evergreen: number;
}
const CARD = 4;
const crown = ({ leaves, middle, keep, grown, evergreen }: Leafy): Soup => {
  const from = leaves.attributes.position,
    seen = leaves.attributes.uv,
    out: Soup = { at: [], up: [], uv: [], ink: [], index: [] },
    size = grown * Math.sqrt(1 / keep) ** 0.8;
  for (let k = 0; k < from.count / CARD; k += 1) {
    if (hash(k * 1.7 + 3, k * 0.9) > keep) continue;
    const spots = Array.from({ length: CARD }, (_, q) => [0, 1, 2].map((c) => from.getComponent(k * CARD + q, c))),
      centre = [0, 1, 2].map((c) => spots.reduce((sum, s) => sum + s[c], 0) / CARD),
      tone = hash(k * 0.37 + 5, k * 2.3),
      first = out.at.length / 3,
      depth = Math.hypot(centre[0] - middle.x, centre[1] - middle.y, centre[2] - middle.z) / (middle.y * 0.8);
    const tilt = [1, 2, 3].map((c) => (hash(k * 0.71 + c * 9, k * 1.3 + c) - 0.5) * 1.5);
    spots.forEach((s, q) => {
      const p = s.map((v, c) => centre[c] + (v - centre[c]) * size),
        away = [p[0] - middle.x, (p[1] - middle.y) * 0.8 + middle.y * 0.35, p[2] - middle.z],
        round = Math.hypot(...away) || 1,
        lean = away.map((v, c) => v / round + tilt[c]),
        long = Math.hypot(...lean) || 1;
      out.at.push(...p);
      out.up.push(...lean.map((v) => v / long));
      out.uv.push(seen.getX(k * CARD + q), 1 - seen.getY(k * CARD + q));
      out.ink.push(
        Math.min(1, 0.12 + 0.88 * Math.min(1, depth) ** 1.8),
        seen.getY(k * CARD + q),
        tone + evergreen * 1.2,
      );
    });
    out.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return out;
};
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
for (const [form, { preset, evergreen, size }] of Object.entries(stand.forms)) {
  const doc = new Document();
  doc.createScene();
  for (const [variant, seed] of stand.seeds.entries()) {
    const tree = new Tree();
    tree.loadPreset(preset);
    tree.options.seed += seed;
    tree.generate();
    const leaves = tree.leavesMesh.geometry,
      wood = tree.branchesMesh.geometry;
    leaves.computeBoundingBox();
    const box = leaves.boundingBox!,
      span = { wide: (box.max.x - box.min.x + box.max.z - box.min.z) / 4, high: box.max.y },
      middle = box.getCenter(box.max.clone());
    for (const [level, { leaves: keep, wood: most }] of Object.entries(stand.levels)) {
      const crowned = crown({ leaves, middle, keep, grown: size, evergreen }),
        stem = packed(trunk(wood, most));
      put(doc, `${variant}-${level}-leaf`, crowned, span);
      put(doc, `${variant}-${level}-wood`, stem, span);
      console.log(form, variant, level, "leaf", crowned.index.length / 3, "wood", stem.index.length / 3);
    }
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`public/trees/stand-${form}.glb`, doc);
}
