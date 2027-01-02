import { eating } from "./court.ts";
import { fillOf, hallOf, type Piece, type Put } from "./furnish.ts";
import { goodsFor } from "./goods.ts";
import { brookOf, groveOf, KERB, type Reach, type Tree, WATER } from "./grove.ts";
import { type Island, laid, search } from "./islands.ts";
import type { Plan, Story } from "./plan.ts";
import { beside, panels } from "./wall-panels.ts";

export interface Green {
  trees: Tree[];
  water: Map<number, Reach[]>;
  islands: Map<number, Island[]>;
}
export const garden = function* (plan: Plan): Generator<"more", Green> {
  const trees = yield* groveOf(plan),
    water: Green["water"] = new Map(),
    islands: Green["islands"] = new Map();
  for (const s of plan.stories) {
    yield "more";
    water.set(s.level, yield* brookOf(s, plan, trees));
    yield "more";
    islands.set(s.level, yield* search(s, plan, trees, water.get(s.level) ?? []));
  }
  return { trees, water, islands };
};
export interface Shelves {
  kinds: Map<string, Put[]>;
  banks: Put[];
}
const shopsOf = function* (s: Story, list: Piece[], plan: Plan): Generator<"more", Put[]> {
  const gates = plan.doors.filter((d) => d.level === s.level).map((d) => d.at),
    out: Put[] = [];
  for (const [k, r] of s.rooms.entries()) {
    const seed = k + 1 + s.level * 400,
      placed = r.puts ?? (yield* fillOf(r, s.floor, list, seed, gates));
    for (const p of placed) out.push(p);
    for (const p of goodsFor(r.kind, r.group, placed, seed)) out.push(p);
    yield "more";
  }
  return out;
};
export type Filled = { id: string; puts: Put[] } | { banks: Put[] };
export const shelvesOf = function* (list: Piece[], plan: Plan, garden: Green | null): Generator<"more", Shelves> {
  const kinds = new Map<string, Put[]>(),
    add = (p: Put): void => {
      const had = kinds.get(p.id);
      if (had) had.push(p);
      else kinds.set(p.id, [p]);
    },
    banks: Put[] = [];
  for (const s of plan.stories) {
    for (const p of yield* shopsOf(s, list, plan)) add(p);
    const wet = garden?.water.get(s.level) ?? [],
      sides = beside(s, panels(s, plan));
    yield "more";
    const edge = [
      ...sides,
      ...(garden?.trees ?? [])
        .filter((t) => t.z === s.floor)
        .map(
          (t, k): Put => ({
            id: "tree_big",
            x: t.x,
            y: t.y,
            z: t.z,
            turn: k * 1.9,
            r: t.r,
            w: t.r * 1.8,
            d: t.r * 1.8,
            size: t.size,
          }),
        ),
      ...(garden?.islands.get(s.level) ?? []).flatMap(laid),
      ...eating(s, !!garden),
    ];
    yield "more";
    const more = yield* hallOf(s, list, plan);
    for (const p of [
      ...edge,
      ...more.filter(
        (p) =>
          edge.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > Math.max(q.r, q.w / 2) + p.r + 1.1) &&
          wet.every((r) => r.line.every(([x, y]) => Math.hypot(x - p.x, y - p.y) > p.r + WATER + KERB + 0.9)),
      ),
    ])
      add(p);
    for (const { line } of wet)
      line.forEach(([x, y], k) => {
        if (k % 2 === 0) banks.push({ id: "water", x, y, z: s.floor, turn: 0, r: WATER + KERB, w: 0, d: 0 });
      });
    yield "more";
  }
  return { kinds, banks };
};
