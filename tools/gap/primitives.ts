import { type Accessor, NodeIO, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { placed, type Triple } from "./placed.ts";

export interface Piece {
  position: number[];
  normal: number[];
  color: number[];
  index: number[];
}
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

export const fewer = ({ position, index }: Piece, error: number): Uint32Array => {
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

export const append = (
  into: Primitive,
  more: Piece,
  index: Uint32Array,
  { move, scale, turn }: { move: number[]; scale: number[]; turn: number },
) => {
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
        if (semantic === "POSITION") return placed(at(more.position, v), turn).map((x, c) => (x - move[c]) / scale[c]);
        if (semantic === "NORMAL") return placed(at(more.normal, v), turn);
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
