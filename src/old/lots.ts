import { roll } from "../houses/learn.ts";
import type { Spot } from "../houses/outline.ts";
import { onYard } from "./dock.ts";
import { sheds } from "./harbour.ts";
import { builtAt, inTown, isOpen, trades } from "./limits.ts";
import { BED, onRailway, railwayIn } from "./railway.ts";
import { on, type Plot, type Use } from "./stock.ts";
import lasting from "./lasting.json" with { type: "json" };
import stock from "./stock.json" with { type: "json" };
import type { Net } from "./net.ts";
import type { Kerbs } from "./street.ts";

/** A piece of ground at a street, from its front line to its back fence. The house on it is smaller, except in a row of shops. */
export interface Lot extends Plot {
  rank: number /** Metres from the front line to the walk. */;
  walk: number;
}
/** What stands in the way of a new house: buildings that stayed, water, trunks. */
export interface Ground {
  kept: (x: number, y: number) => boolean;
  wet: (x: number, y: number) => boolean;
  trunks: readonly { x: number; y: number; r: number }[];
}
const { lots } = stock,
  CELL = 128,
  PACE = 2,
  LANE = 2.4,
  CLEAR = 1.5,
  WIDEST = 40,
  NAVE = [19, 46],
  TOWER = 6.4,
  ROOM = -1.5,
  GIVES = [0, 0.5, 1, 1.5, 2, 3];
const key = (i: number, j: number): string => `${i},${j}`;
const corners = ({ a, b, deep }: Plot): Spot[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    nx = (-(b[1] - a[1]) / l) * deep,
    ny = ((b[0] - a[0]) / l) * deep,
    mid = (p: Spot, q: Spot): Spot => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
    c: Spot = [b[0] + nx, b[1] + ny],
    d: Spot = [a[0] + nx, a[1] + ny];
  return [a, b, c, d, mid(a, b), mid(b, c), mid(c, d), mid(d, a), mid(a, c)];
};
const meet = (p: Plot, q: Plot): boolean =>
  Math.hypot(p.a[0] - q.a[0], p.a[1] - q.a[1]) < WIDEST * 1.6 &&
  (corners(p).some(([x, y]) => on(q, x, y, 0.2)) || corners(q).some(([x, y]) => on(p, x, y, 0.2)));

/** Cuts the left side of a stretch of street into lots. A place in the line of another street, in the open or beyond the town stays free. */
const cut = (name: string, a: Spot, b: Spot, near: Kerbs): Lot[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    out: Lot[] = [];
  if (l < lots.shop) return out;
  const ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l,
    at = (u: number, v: number): Spot => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v],
    shop = trades(name, ...at(l / 2, 0)),
    use: Use = shop ? "shop" : "home",
    set = shop ? lots.walk : lots.walk + 0.6,
    deep = shop ? lots.deep[0] : lots.yard,
    wide = lots[use];
  const front = (u: number): number => {
    const from = -Math.min(0, near(...at(u, 0))?.off ?? 0) + set;
    for (let v = from; v < from + 6; v += 1)
      if ((near(...at(u, v))?.off ?? Infinity) > set - 0.7)
        return [v + deep / 2, v + deep - 0.5].every((w) => (near(...at(u, w))?.off ?? Infinity) > CLEAR) &&
          inTown(...at(u, v + 2)) &&
          !isOpen(...at(u, v + 2)) &&
          !onRailway(...at(u, v + deep / 2))
          ? v
          : -1;
    return -1;
  };
  for (let u = PACE / 2, from = -1, far = 0; ; u += PACE) {
    const v = u < l ? front(u) : -1;
    if (from >= 0 && (v < 0 || Math.abs(v - far) > 1.6)) {
      const to = u - PACE / 2,
        count = Math.max(1, Math.round((to - from) / wide)),
        each = (to - from) / count;
      if (each > wide * 0.62)
        for (let k = 0; k < count; k += 1) {
          const p = at(from + each * k, far),
            q = at(from + each * (k + 1), far),
            seed = Math.abs(p[0] * 0.7311 + p[1] * 1.3173) % 97;
          out.push({
            a: p,
            b: q,
            deep,
            use,
            seed,
            like: roll(seed, 5),
            rank: (shop ? 2 : 0) + roll(seed, 6),
            walk: set,
          });
        }
      from = -1;
    }
    if (u >= l) return out;
    if (v >= 0) {
      if (from < 0) {
        from = u - PACE / 2;
        far = v;
      } else far = Math.max(far, v);
    }
  }
};
/** All lots of the town. Each street is cut once, when somebody first comes near it. */
export const laidOut = ({ streets, near }: Pick<Net, "streets" | "near">) => {
  const pieces = new Map<string, [name: string, a: Spot, b: Spot][]>(),
    done = new Map<string, Lot[]>();
  for (const { name, line, half } of streets)
    if (name && half > LANE)
      for (let k = 2; k < line.length; k += 2) {
        const a: Spot = [line[k - 2], line[k - 1]],
          b: Spot = [line[k], line[k + 1]],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.max(1, Math.ceil(long / CELL));
        for (let q = 0; q < n; q += 1) {
          const p = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
            [x, y] = p((q + 0.5) / n),
            at = key(Math.floor(x / CELL), Math.floor(y / CELL)),
            had = pieces.get(at);
          if (had) had.push([name, p(q / n), p((q + 1) / n)]);
          else pieces.set(at, [[name, p(q / n), p((q + 1) / n)]]);
        }
      }
  const cell = (i: number, j: number): Lot[] => {
    const at = key(i, j),
      had =
        done.get(at) ??
        (pieces.get(at) ?? []).flatMap(([name, a, b]) => [...cut(name, a, b, near), ...cut(name, b, a, near)]);
    done.set(at, had);
    return had;
  };
  /** The lots whose front lies in this block. Where two overlap, the one of lower rank gives way. */
  return (i: number, j: number): Lot[] => {
    const all: Lot[] = [];
    for (let v = j - 1; v <= j + 1; v += 1) for (let u = i - 1; u <= i + 1; u += 1) all.push(...cell(u, v));
    return all.filter((p) => {
      const x = (p.a[0] + p.b[0]) / 2,
        y = (p.a[1] + p.b[1]) / 2;
      return (
        Math.floor(x / CELL) === i &&
        Math.floor(y / CELL) === j &&
        !all.some((q) => q !== p && q.rank > p.rank && meet(p, q))
      );
    });
  };
};
const SLIDES = [0, -1.4, 1.4, -2.8, 2.8];
export const clear = (p: Plot, { kept, wet, trunks }: Ground): boolean =>
  corners(p).every(([x, y]) => !kept(x, y) && !wet(x, y) && !onYard(x, y)) &&
  !railwayIn(corners(p).slice(0, 4)) &&
  !trunks.some(({ x, y, r }) => on(p, x, y, -r - 0.7));
/** A house at the tracks stands as near as a train allows: the drawing of it, a rectangle, is made smaller until it is off the cinders. */
const beside = (p: Plot): Plot => {
  const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]),
    ux = (p.b[0] - p.a[0]) / l,
    uy = (p.b[1] - p.a[1]) / l,
    less = (d: number): Plot => ({
      ...p,
      a: [p.a[0] + (ux - uy) * d, p.a[1] + (uy + ux) * d],
      b: [p.b[0] - (ux + uy) * d, p.b[1] - (uy - ux) * d],
      deep: p.deep - 2 * d,
    });
  return GIVES.map(less).find((q) => !railwayIn(corners(q).slice(0, 4), BED)) ?? p;
};
/** The houses of 1893 that are known to have stood here and stand no more. The outline of a church is often that of its whole ground, so the nave is no wider than NAVE, and a tower stands before it. */
const known = lasting.gone
  .flatMap(({ use, plot: [ax, ay, bx, by, deep] }): Plot[] => {
    const seed = Math.abs(ax * 0.7311 + ay * 1.3173) % 97,
      whole: Plot = { a: [ax, ay], b: [bx, by], deep, use: use as Use, seed, like: roll(seed, 5) };
    if (use !== "church") return [whole];
    const l = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / l,
      uy = (by - ay) / l,
      part = (wide: number, from: number, far: number, as: Use): Plot => {
        const at = (u: number): Spot => [ax + ux * u - uy * from, ay + uy * u + ux * from];
        return { ...whole, a: at((l - wide) / 2), b: at((l + wide) / 2), deep: far, use: as };
      };
    return [
      part(Math.min(l, NAVE[0]), TOWER / 2, Math.min(deep, NAVE[1]) - TOWER / 2, "church"),
      part(TOWER, 0, TOWER, "tower"),
    ];
  })
  .map(beside)
  .concat(sheds);
/** Those whose middle lies in this block. A building that is still there comes first. */
export const knownIn = (i: number, j: number, kept: Ground["kept"]): Plot[] =>
  known.filter((p) => {
    const spots = corners(p),
      [x, y] = spots[8];
    return Math.floor(x / CELL) === i && Math.floor(y / CELL) === j && !spots.some(([u, v]) => kept(u, v));
  });
/** The yards of landmarks that stood here: nothing is made up on them. */
const grounds = stock.grounds.map(
  ({ plot: [ax, ay, bx, by, deep] }): Plot => ({ a: [ax, ay], b: [bx, by], deep, use: "hall", seed: 0, like: 0 }),
);
/** Does one of them stand on this ground, or is it the yard of a landmark? */
export const taken = (p: Plot): boolean =>
  [...known, ...grounds].some(
    (q) => corners(p).some(([x, y]) => on(q, x, y, ROOM)) || corners(q).some(([x, y]) => on(p, x, y, ROOM)),
  );
/** Is this a lot that somebody built on? */
export const housed = ({ a, seed, use }: Lot): boolean => use === "shop" || roll(seed, 9) <= builtAt(...a);
/** What stands on a lot: a shop from side to side, or a house in its yard with a shed behind it, or nothing. */
export const settled = (lot: Lot, ground: Ground): Plot[] => {
  const { a, b, seed, use, like } = lot,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l,
    at = (u: number, v: number): Spot => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v];
  if (use === "shop") {
    const deep = lots.deep.find((d) => clear({ ...lot, deep: d }, ground));
    return deep ? [{ a, b, deep, use, seed, like }] : [];
  }
  if (!housed(lot)) return [];
  const wide = Math.min(l - 3, 6 + 2.6 * roll(seed, 10)),
    deep = 6.6 + 3 * roll(seed, 11),
    set = 1.8 + 3.6 * roll(seed, 12),
    mid = (l - wide) / 2 + (roll(seed, 13) - 0.5) * (l - wide - 2.4);
  const house = SLIDES.map((s) => Math.max(0.8, Math.min(l - wide - 0.8, mid + s)))
    .map((u): Plot => ({ a: at(u, set), b: at(u + wide, set), deep, use, seed, like }))
    .find((p) => clear(p, ground));
  if (!house) return [];
  const side = 3.4 + 2.2 * roll(seed, 14),
    far = 2.8 + 1.4 * roll(seed, 15),
    from = roll(seed, 16) < 0.5 ? 0.6 : l - side - 0.6,
    back = lot.deep - far - 0.6,
    shed: Plot = {
      a: at(from, back),
      b: at(from + side, back),
      deep: far,
      use: "back",
      seed: seed + 31,
      like: roll(seed, 17),
    };
  return roll(seed, 18) < 0.68 && back > set + deep + 1.5 && clear(shed, ground) ? [house, shed] : [house];
};
