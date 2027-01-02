import type { BufferGeometry } from "three";
import { type Mesh, type Placing, reachOf } from "../../../base/core/hull-slicing.ts";
import { type Outlined, outlined } from "../../../base/core/outline-collision.ts";
import { outliner } from "../../../base/core/outline-worker-budget.ts";
import { isFlagShape } from "../../../base/drawing/shader-nodes/flag.ts";
import type { Group } from "./instanced-items.ts";

type Laid = readonly [shape: string, out: number, side: number, up: number, turn: number];
export interface Item extends Pick<Group, "city" | "months" | "old"> {
  x: number;
  y: number;
  face: number;
  size: number;
  high?: number;
  drop?: number;
  laid: readonly Laid[];
}
type Shapes = (name: string) => BufferGeometry | undefined;
export const meshesOf = (laid: readonly Laid[], shape: Shapes): [Mesh, Placing][] =>
  laid.flatMap(([name, out, side, up, turn]): [Mesh, Placing][] => {
    const own = isFlagShape(name) ? undefined : shape(name);
    return own
      ? [
          [
            { at: own.getAttribute("position").array, index: own.index?.array },
            { out, side, up, turn, size: 1 },
          ],
        ]
      : [];
  });
const reachIn = ({ laid, size }: Pick<Item, "laid" | "size">, shape: Shapes): number =>
  Math.max(
    0,
    ...laid.map(([name, out, side, up]) => {
      const box = isFlagShape(name) ? null : shape(name)?.boundingBox,
        own = box ? reachOf(box, [size, size, size], up) : 0;
      return own && own + Math.hypot(out, side) * size;
    }),
  );
interface Around {
  shape: Shapes;
  styled: (name: string) => string;
  ground: (x: number, y: number) => number;
  live: (item: Item) => boolean;
}
export const solids = <Owner>({ shape, styled, ground, live }: Around) => {
  const { hulls, step } = outliner(),
    { add, drop, asks, posts } = outlined(),
    owned = new Map<Owner, Outlined[]>();
  const of = (item: Item): Outlined | null => {
    const { x, y, face, size, high, drop: sunk = 0 } = item,
      laid = item.laid.map(([name, ...at]): Laid => [styled(name), ...at]),
      reach = reachIn({ laid, size }, shape);
    if (!reach) return null;
    const name = laid.join(" ");
    return {
      x,
      y,
      turn: face,
      base: (high ?? ground(x, y)) - sunk,
      wide: size,
      deep: size,
      tall: size,
      reach,
      hulls: () => hulls(name, size, () => meshesOf(laid, shape)),
      live: () => live(item),
    };
  };
  const loosens = (owner: Owner): void => {
    for (const one of owned.get(owner) ?? []) drop(one);
    owned.delete(owner);
  };
  return {
    step,
    asks,
    posts,
    of,
    loosens,
    firms: (owner: Owner, items: readonly Item[]): void => {
      loosens(owner);
      const all = items.flatMap((item) => of(item) ?? []);
      owned.set(owner, all);
      for (const one of all) add(one);
    },
  };
};
