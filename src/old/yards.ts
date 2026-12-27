import { roll } from "../houses/learn.ts";
import { fencesIn, haycocks, stumpsIn, type Tree, treeOf } from "./country.ts";
import type { Spot } from "../houses/outline.ts";
import type { Lot } from "./lots.ts";
import { on, type Plot } from "./stock.ts";
import set from "./yards.json" with { type: "json" };

export type Shape = keyof typeof set.most;
/** One thing in a yard or a field. It runs from a to b; `deep` is its size across that line. */
export interface Thing {
  shape: Shape;
  a: Spot;
  b: Spot;
  tall: number;
  deep: number;
  seed: number;
}
/** A lot with what was built on it: the house first, then its shed. */
export interface Held {
  lot: Lot;
  stands: readonly Plot[];
}
type On = (u: number, v: number) => Spot;
const between = ([least, most]: readonly number[], dice: number): number => least + (most - least) * dice;
const frame = ({ a, b }: Plot): { l: number; at: On; along: (p: Spot) => Spot } => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l;
  return {
    l,
    at: (u, v) => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v],
    along: ([x, y]) => [(x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy],
  };
};
/** A round thing: its line is as long as it is wide. */
const round = (shape: Shape, [x, y]: Spot, r: number, tall: number, seed: number): Thing => ({
  shape,
  a: [x - r, y],
  b: [x + r, y],
  tall,
  deep: r * 2,
  seed,
});
/** A fence from one place to another, in panels. */
const fence = (shape: "boards" | "pickets" | "rails", a: Spot, b: Spot, seed: number): Thing[] => {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.round(far / set.panel),
    spot = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return Array.from(
    { length: far < 0.6 ? 0 : Math.max(1, n) },
    (_, k): Thing => ({
      shape,
      a: spot(k / Math.max(1, n)),
      b: spot((k + 1) / Math.max(1, n)),
      tall: set.tall[shape],
      deep: 1,
      seed,
    }),
  );
};
/** A line between two lots is asked by both of them, so its place decides and not the lot. */
const edge = ([x, y]: Spot): number => Math.round(x) * 0.317 + Math.round(y) * 0.731;

const yard = ({ lot, stands: [house, shed] }: Held): Thing[] => {
  const { l, at, along } = frame(lot),
    { seed, deep: end } = lot,
    out: Thing[] = [],
    [u0, v0] = along(house.a),
    [u1] = along(house.b),
    mid = (u0 + u1) / 2,
    back = v0 + house.deep,
    left = shed ? along(shed.a)[0] < l / 2 : roll(seed, 40) < 0.5;
  const face = roll(seed, 41),
    front = face < set.front.pickets ? "pickets" : face < set.front.boards ? "boards" : null,
    gate = set.front.gate / 2;
  if (front)
    out.push(...fence(front, at(0, 0), at(mid - gate, 0), seed), ...fence(front, at(mid + gate, 0), at(l, 0), seed));
  for (const u of [0, l]) {
    const line = edge(at(u, end / 2)),
      kind = roll(line, 1),
      shape = kind < set.side.boards ? "boards" : kind < set.side.rails ? "rails" : null;
    if (shape) out.push(...fence(shape, at(u, roll(line, 2) < 0.5 ? 0 : 6), at(u, end), line));
  }
  if (roll(seed, 42) < set.back.boards) {
    const open = left ? l - 1.9 : 1.9,
      half = set.back.gate / 2;
    out.push(
      ...fence("boards", at(0, end), at(open - half, end), seed),
      ...fence("boards", at(open + half, end), at(l, end), seed),
    );
  }
  if (roll(seed, 43) < set.wood.share) {
    const long = between(set.wood.long, roll(seed, 44)),
      u = left ? l - 0.7 : 0.7,
      v = back + 1 + 3 * roll(seed, 45);
    if (v + long < end - 2.5)
      out.push({
        shape: "wood",
        a: at(u, v),
        b: at(u, v + long),
        tall: between(set.wood.tall, roll(seed, 46)),
        deep: set.wood.deep,
        seed,
      });
  }
  if (roll(seed, 47) < set.beds.share) {
    const long = between(set.beds.long, roll(seed, 48)),
      u = left ? l - 2.4 - long : 2.4,
      from = back + 2.4,
      n = Math.min(set.beds.most, Math.floor((end - (shed ? shed.deep + 1.8 : 1.5) - from) / set.beds.apart));
    for (let k = 0; k < n; k += 1)
      out.push({
        shape: "bed",
        a: at(u, from + k * set.beds.apart),
        b: at(u + long, from + k * set.beds.apart),
        tall: 1,
        deep: 1,
        seed: seed + k,
      });
  }
  if (roll(seed, 49) < set.path.share)
    out.push({ shape: "path", a: at(mid, -0.5), b: at(mid, v0 - 0.1), tall: 1, deep: set.path.wide, seed });
  if (roll(seed, 50) < set.barrel.share)
    out.push(round("barrel", at(left ? u1 + 0.42 : u0 - 0.42, back - 0.9), set.barrel.r, set.barrel.tall, seed));
  return out;
};
/** The tree in a yard, if it has one. */
export const shade = ({ lot, stands }: Held): Tree[] => {
  const { seed, deep } = lot,
    { l, at } = frame(lot);
  if (lot.use !== "home" || !stands.length || roll(seed, 51) > set.tree.share) return [];
  const [x, y] = at(l * (0.3 + 0.4 * roll(seed, 52)), roll(seed, 53) < 0.25 ? 1.4 : deep - 4 - 3 * roll(seed, 54)),
    name = set.tree.kinds[Math.floor(roll(seed, 55) * set.tree.kinds.length)];
  return stands.some((p) => on(p, x, y, -1.6)) ? [] : [treeOf(name, x, y, between(set.tree.high, roll(seed, 56)))];
};
/** All that stands on the ground of a block besides its houses. `free` says whether a place is open ground. */
export const yardsOf = (
  held: readonly Held[],
  farms: readonly Plot[],
  country: boolean,
  i: number,
  j: number,
  free: (x: number, y: number) => boolean,
): Thing[] => {
  const all = held.flatMap((h) => (h.lot.use === "home" && h.stands.length ? yard(h) : [])),
    seen = new Set<string>();
  for (const f of farms)
    if (f.use === "home") {
      const { l, at } = frame(f);
      all.push({
        shape: "wood",
        a: at(l * 0.2, f.deep + 1.4),
        b: at(l * 0.8, f.deep + 1.4),
        tall: 1.5,
        deep: set.wood.deep,
        seed: f.seed,
      });
    }
  if (country) {
    for (const [ax, ay, bx, by] of fencesIn(i, j))
      all.push({ shape: "rails", a: [ax, ay], b: [bx, by], tall: set.tall.rails, deep: 1, seed: ax + by });
    for (const p of haycocks(i, j)) {
      const s = roll(p[0], p[1]);
      all.push(round("cock", p, set.cock.r * (0.85 + 0.3 * s), set.cock.tall * (0.88 + 0.24 * s), s * 97));
    }
    for (const p of stumpsIn(i, j)) {
      const s = roll(p[0], p[1]);
      all.push(round("stump", p, between(set.stump.r, s), between(set.stump.tall, roll(p[1], p[0])), s * 97));
    }
  }
  return all.filter(({ shape, a, b }) => {
    const name = [shape, ...a, ...b].map((v) => (typeof v === "number" ? v.toFixed(1) : v)).join();
    if (seen.has(name)) return false;
    seen.add(name);
    return (shape === "path" ? [0.2] : [0, 0.5, 1]).every((t) =>
      free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
    );
  });
};
