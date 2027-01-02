import { Matrix4, Vector3 } from "three";
import { io } from "../life/people/gltf-source.ts";
import { cardsIn } from "../place/nature/plants/leaf-thinning.ts";

type Corner = readonly [x: number, y: number, z: number];
export type Card = readonly Corner[];
export interface Seen {
  gaps: number;
  apart: number;
  low: number;
  top: number;
  wide: number;
  point: number;
}
const CELLS = 48,
  VIEWS = 8,
  FINE = 8,
  PEAK = 0.04;

const partOf = async (file: string, name: string) => {
  const node = (await io.read(file))
      .getRoot()
      .listNodes()
      .find((one) => one.getName() === name),
    shape = node?.getMesh()?.listPrimitives()[0],
    at = shape?.getAttribute("POSITION"),
    index = shape?.getIndices();
  if (!node || !at || !index) throw new Error(`${file} has no ${name}`);
  return { node, at, index };
};
export const trianglesIn = async (file: string, name: string): Promise<number> =>
  (await partOf(file, name)).index.getCount() / 3;
export const cardsOf = async (file: string, name: string, wide: number): Promise<Card[]> => {
  const { node, at, index } = await partOf(file, name),
    place = new Matrix4().fromArray(node.getWorldMatrix()),
    corner = (k: number): Corner => {
      const { x, y, z } = new Vector3().fromArray(at.getElement(k, [])).applyMatrix4(place);
      return [x * wide, y, z * wide];
    };
  return cardsIn(index.getArray() ?? [], at.getCount()).map((card) =>
    [...new Set(card)].sort((a, b) => a - b).map(corner),
  );
};
const outline = (cards: readonly Card[], turn: number): Set<number> => {
  const filled = new Set<number>(),
    c = Math.cos(turn),
    s = Math.sin(turn),
    across = (p: Corner): readonly [number, number] => [p[0] * c + p[2] * s, p[1]];
  for (const [a, b, , d] of cards.map((card) => card.map(across)))
    for (let u = 1; u < FINE; u += 1)
      for (let v = 1; v < FINE; v += 1) {
        const [p, q] = [u / FINE, v / FINE],
          x = a[0] + (b[0] - a[0]) * p + (d[0] - a[0]) * q,
          y = a[1] + (b[1] - a[1]) * p + (d[1] - a[1]) * q;
        filled.add(Math.floor(y * CELLS) * CELLS * 4 + Math.floor(x * CELLS) + CELLS * 2);
      }
  return filled;
};
const gapsIn = (filled: ReadonlySet<number>): number => {
  const rows = new Map<number, number[]>();
  for (const cell of filled) {
    const y = Math.floor(cell / (CELLS * 4));
    rows.set(y, [...(rows.get(y) ?? []), cell % (CELLS * 4)]);
  }
  const all = [...rows.values()].reduce((sum, xs) => sum + Math.max(...xs) - Math.min(...xs) + 1, 0);
  return 1 - filled.size / all;
};
const apartIn = (filled: ReadonlySet<number>): number => {
  const left = new Set(filled),
    sizes: number[] = [];
  for (const from of filled) {
    if (!left.delete(from)) continue;
    const group = [from];
    for (const at of group)
      for (const next of [at - 1, at + 1, at - CELLS * 4, at + CELLS * 4]) if (left.delete(next)) group.push(next);
    sizes.push(group.length);
  }
  return 1 - Math.max(...sizes) / filled.size;
};
export const seenCrown = (cards: readonly Card[]): Seen => {
  const views = Array.from({ length: VIEWS }, (_, k) => outline(cards, (k / VIEWS) * Math.PI)),
    all = cards.flat(),
    far = all.map(([x, , z]) => Math.hypot(x, z)).sort((a, b) => a - b),
    top = Math.max(...all.map((p) => p[1]));
  return {
    gaps: Math.max(...views.map(gapsIn)),
    apart: Math.max(...views.map(apartIn)),
    low: Math.min(...all.map((p) => p[1])),
    top,
    point: Math.max(...all.filter((p) => p[1] > top - PEAK).map(([x, , z]) => Math.hypot(x, z))),
    wide: far[Math.floor(far.length * 0.95)],
  };
};
