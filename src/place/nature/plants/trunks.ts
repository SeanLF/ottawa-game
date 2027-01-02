import shapes from "../../../../public/trees/shapes.json" with { type: "json" };
import body from "../../../base/core/hull-slicing.json" with { type: "json" };
import { ROW } from "./plant-beds.ts";
import baked from "./stems-2.json" with { type: "json" };
import { liftOf } from "./tree-bases.ts";
import { forms, slotOf } from "./tree-forms.ts";
import { crownOf, KINDS, type Kind, skirtOf } from "./tree-kinds.ts";
import type { Grove } from "./trees.ts";

export interface Round {
  x: number;
  y: number;
  r: number;
}
export interface Trunk extends Round {
  z: number;
  row: number;
  tall: number;
  dream: boolean;
  skirt: number;
}
export interface Stem {
  slot: number;
  high: number;
  crown: number;
  lift: number;
  turn: number;
}
type Slice = readonly number[];
const { low: LOW, head: HEAD } = body,
  { step: STEP } = baked,
  SUNK = 0.06,
  ROOTS = 0.1,
  SPREAD = 0.09,
  STEMS: readonly (readonly Slice[])[] = baked.stems;

export const heightOf = (y: number, { high, lift }: Pick<Stem, "high" | "lift">): number => {
  const t = Math.min(1, y / ROOTS);
  return y * (high - lift) + lift * t * t * (3 - 2 * t) - SUNK;
};
const between = (a: Slice, b: Slice, t: number): Slice => a.map((v, k) => v + (b[k] - v) * t);
const inReach = (slices: readonly Slice[], stem: Pick<Stem, "high" | "lift">): Slice[] => {
  const out: Slice[] = [];
  for (let k = 0; k + 1 < slices.length; k += 1) {
    const from = heightOf(k * STEP, stem),
      to = heightOf((k + 1) * STEP, stem);
    if (to < LOW) continue;
    if (from > HEAD) break;
    if (!out.length) out.push(between(slices[k], slices[k + 1], Math.max(0, (LOW - from) / (to - from))));
    out.push(between(slices[k], slices[k + 1], Math.min(1, (HEAD - from) / (to - from))));
  }
  return out;
};
const roundsIn = (slices: readonly Slice[], crown: number): Slice[] => {
  const middle = (c: 0 | 1): number =>
      (Math.min(...slices.map((s) => s[c] - s[2])) + Math.max(...slices.map((s) => s[c] + s[2]))) / 2,
    [x, z] = [middle(0), middle(1)],
    r = Math.max(...slices.map((s) => Math.hypot(s[0] - x, s[1] - z) + s[2])),
    thin = Math.min(...slices.map((s) => s[2]));
  if ((r - thin) * crown <= SPREAD) return [[x, z, r]];
  const half = Math.floor(slices.length / 2),
    [from, to] = slices,
    all = slices.length > 2 ? slices : [from, between(from, to, 0.5), to];
  return [all.slice(0, half + 1), all.slice(half)].flatMap((part) => roundsIn(part, crown));
};
const stemOf = ({ slot, crown, turn, ...stem }: Stem): Round[] => {
  const c = Math.cos(turn) * crown,
    s = Math.sin(turn) * crown;
  return roundsIn(inReach(STEMS[slot], stem), crown).map(([x, z, r]) => ({
    x: x * c - z * s,
    y: -(x * s + z * c),
    r: r * crown,
  }));
};
export const firstStem = (kind: Kind, high: number, crown: number): Round[] =>
  stemOf({ slot: slotOf(kind, 0, 0) % forms.length, high, crown, lift: 0, turn: 0 });
export const rootOf = ({ rows }: Pick<Grove, "rows">, row: number): [x: number, y: number] => [
  rows[row * ROW],
  rows[row * ROW + 1],
];
export const trunksOf = ({ rows, type, count }: Pick<Grove, "rows" | "type" | "count">, first = 0): Trunk[] => {
  const out: Trunk[] = [];
  for (let row = first; row < count; row += 1) {
    const [x, y, z, high, wide, turn, code] = rows.subarray(row * ROW, row * ROW + ROW),
      kind = KINDS[type[row]],
      shape = shapes[kind],
      stem = {
        slot: slotOf(kind, x, y),
        high,
        crown: crownOf(shape.wide, high, wide),
        lift: liftOf(code % 1, high, shape.low),
        turn,
      },
      shared = { z, row, tall: high, dream: Math.floor(code) % 2 === 1, skirt: skirtOf(type[row], high, wide) };
    for (const round of stemOf(stem)) out.push({ ...shared, x: x + round.x, y: y + round.y, r: round.r });
  }
  return out;
};
