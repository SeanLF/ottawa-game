import { readFileSync } from "node:fs";
import { type Accessor, NodeIO, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import parts from "../../src/base/design/module-geometry.json" with { type: "json" };
import { named } from "../../src/base/design/window-grouping.ts";
import { inSlot, type Slots } from "./cut.ts";
import { placed, type Triple } from "./placed.ts";

interface Piece {
  position: number[];
  normal: number[];
  color: number[];
  index: number[];
}
const LEVELS = [
  { level: "close", error: 0, dropped: "" },
  { level: "near", error: 0.02, dropped: "" },
  { level: "2-mid", error: 0.12, dropped: "" },
  { level: "far", error: 0.3, dropped: "iron" },
];
type Drawing = Record<string, Piece>;
interface Told extends Partial<Slots> {
  from: string;
  to: string;
  turn: number;
  levels?: Record<string, string>;
}
const [rule, drawn, folder] = process.argv.slice(2),
  told: Told = JSON.parse(readFileSync(rule, "utf8")),
  drawing = JSON.parse(readFileSync(drawn, "utf8")),
  pieceOf = (level: string): Drawing => (told.levels ? drawing[told.levels[level]] : drawing);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

const fewer = ({ position, index }: Piece, error: number): Uint32Array => {
  const whole = Uint32Array.from(index);
  if (!error) return whole;
  return MeshoptSimplifier.simplify(whole, Float32Array.from(position), 3, 0, error, [
    "ErrorAbsolute",
    "Permissive",
    "Prune",
  ])[0];
};

const longer = (old: Accessor, values: number[][]): Accessor => {
  const array = old.getArray();
  if (!array) throw new Error("empty accessor");
  const size = old.getElementSize(),
    both = new (array.constructor as Float32ArrayConstructor)(array.length + values.length * size);
  both.set(array);
  const made = old.clone().setArray(both) as Accessor;
  values.forEach((value, k) => {
    made.setElement(array.length / size + k, value);
  });
  return made;
};

const append = (into: Primitive, more: Piece, index: Uint32Array, move: number[], scale: number[]) => {
  const kept = [...new Set(index)],
    fresh = new Map(kept.map((v, k) => [v, k])),
    at = (list: number[], v: number): Triple => [list[v * 3], list[v * 3 + 1], list[v * 3 + 2]],
    position = into.getAttribute("POSITION"),
    indices = into.getIndices();
  if (!position || !indices) throw new Error("bare primitive");
  const first = position.getCount();
  for (const semantic of into.listSemantics()) {
    const old = into.getAttribute(semantic) as Accessor,
      values = kept.map((v) => {
        if (semantic === "POSITION")
          return placed(at(more.position, v), told.turn).map((x, c) => (x - move[c]) / scale[c]);
        if (semantic === "NORMAL") return placed(at(more.normal, v), told.turn);
        if (semantic === "COLOR_0") return [...at(more.color, v), 1].slice(0, old.getElementSize());
        throw new Error(`unknown attribute ${semantic}`);
      });
    into.setAttribute(semantic, longer(old, values));
  }
  const all = new Uint32Array(indices.getCount() + index.length);
  all.set(indices.getArray() as Uint16Array);
  index.forEach((v, k) => {
    all[indices.getCount() + k] = first + (fresh.get(v) as number);
  });
  into.setIndices(indices.clone().setArray(all));
};

const without = (p: Primitive, move: number[], scale: number[], slots: Slots): number => {
  const position = p.getAttribute("POSITION"),
    indices = p.getIndices(),
    list = indices?.getArray();
  if (!position || !indices || !list) throw new Error("bare primitive");
  const kept: number[] = [],
    one: number[] = [];
  for (let k = 0; k < list.length; k += 3) {
    const middle: Triple = [0, 0, 0];
    for (let c = 0; c < 3; c += 1) {
      position.getElement(list[k + c], one);
      for (let q = 0; q < 3; q += 1) middle[q] += (one[q] * scale[q] + move[q]) / 3;
    }
    if (!inSlot(middle, slots)) kept.push(list[k], list[k + 1], list[k + 2]);
  }
  if (kept.length < list.length) p.setIndices(indices.clone().setArray(Uint32Array.from(kept)));
  return (list.length - kept.length) / 3;
};

for (const { level, error, dropped } of LEVELS) {
  const doc = await io.read(`${folder}/${told.from}-${level}.glb`),
    node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    list = node?.getMesh()?.listPrimitives();
  if (!node || !list) throw new Error("no mesh");
  const names = named(
    list.map((p) => ({
      name: p.getMaterial()?.getName() ?? "",
      white: p.getMaterial()?.getBaseColorFactor().slice(0, 3).join() === "1,1,1",
    })),
    (parts as Record<string, string[]>)[told.from],
  );
  let added = 0,
    gone = 0;
  const { turn, slots, cut } = told;
  if (slots && cut)
    for (const p of list) {
      gone += without(p, node.getWorldTranslation(), node.getWorldScale(), { turn, slots, cut });
      if (p.getIndices()?.getCount()) compactPrimitive(p);
    }
  for (const [slot, more] of Object.entries(pieceOf(level))) {
    if (slot === dropped) continue;
    const into = list[names.indexOf(slot)];
    if (!into) throw new Error(`no primitive for ${slot}`);
    const index = fewer(more, told.levels ? 0 : error);
    added += index.length / 3;
    append(into, more, index, node.getWorldTranslation(), node.getWorldScale());
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const to = `${folder}/${told.to}-${level}.glb`;
  await io.write(to, doc);
  console.log(level, "cut", gone, "added", added, "->", to);
}
