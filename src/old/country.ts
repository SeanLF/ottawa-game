import { KINDS } from "../green/kinds.ts";
import type { Spot } from "../houses/outline.ts";
import { bygone } from "./bygone.ts";
import { beside, type Field, fieldAt, isFarm, placeIn, roadAt } from "./fields.ts";
import fields from "./fields.json" with { type: "json" };
import { builtAt, inTown, isBare, isOpen } from "./limits.ts";
import { on, type Plot } from "./stock.ts";

/** One length of a fence, from corner to corner of its zigzag. */
export type Panel = readonly [ax: number, ay: number, bx: number, by: number];
export interface Tree {
  x: number;
  y: number;
  high: number;
  wide: number /** Its place in KINDS. */;
  kind: number;
}
const { yard, fence, hay, stumps, trees, half } = fields,
  CELL = 128,
  SMALL = { area: 220, top: 13 },
  OFF = 34;
const kinds = (trees.kinds as [(typeof KINDS)[number], number][]).map(([name, share]) => ({
  kind: KINDS.indexOf(name),
  share,
}));
const onRailway = (x: number, y: number, room = 0): boolean => bygone.track?.(x, y, room) ?? false;
const dice = (x: number, y: number, n: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const inside = (x: number, y: number, i: number, j: number): boolean =>
  Math.floor(x / CELL) === i && Math.floor(y / CELL) === j;
const rim = ({ u, v, long, deep }: Field): number => Math.min(u, v, long - u, deep - v);

/** The buildings of a farm: the house at the road, a barn behind it and a shed. */
const farmOf = (i: number, j: number, { long, deep }: Field): Plot[] => {
  const high = !beside(j, false),
    seed = Math.abs(i * 7.31 + j * 13.17) % 97,
    left = long * yard.at + long * 0.3 * dice(i, j, 1);
  const plot = (use: Plot["use"], from: number, back: number, [wide, far]: readonly number[], n: number): Plot => {
    const v = half + yard.set + back,
      spot = (u: number): Spot => placeIn(i, j, u, high ? deep - v : v),
      [p, q] = [spot(from), spot(from + wide)];
    return { a: high ? q : p, b: high ? p : q, deep: far, use, seed: seed + n, like: dice(i, j, n + 2) };
  };
  const behind = yard.house[1] + yard.gap;
  return [
    plot("home", left, 0, yard.house, 0),
    plot("barn", left + 9 + 8 * dice(i, j, 5), behind, yard.barn, 31),
    plot("back", left - 9, behind - 6, yard.shed, 62),
  ];
};
/** The fields that reach into a block. */
const fieldsIn = (i: number, j: number): Field[] => {
  const out = new Map<string, Field>();
  for (let v = 0; v <= CELL; v += 16)
    for (let u = 0; u <= CELL; u += 16) {
      const f = fieldAt(i * CELL + u, j * CELL + v);
      out.set(`${f.i},${f.j}`, f);
    }
  return [...out.values()];
};
/** The buildings of the farms whose front lies in this block. */
export const farmsIn = (i: number, j: number): Plot[] =>
  fieldsIn(i, j)
    .filter((f) => isFarm(f.i, f.j))
    .flatMap((f) => farmOf(f.i, f.j, f))
    .filter(
      ({ a, b }) =>
        inside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, i, j) &&
        ![a, b].some(([x, y]) => inTown(x, y) || roadAt(x, y) > -3 || onRailway(x, y)),
    );
const atFarm = (x: number, y: number): boolean => {
  const f = fieldAt(x, y);
  return (
    isFarm(f.i, f.j) &&
    farmOf(f.i, f.j, f).some(({ a, b }) => Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y) < OFF)
  );
};
/** Does a simple house of the far ring stand in the 1890s? Of today's only small ones can pass for it: in the town as many as there were lots with a house, beyond it those near a farm. None is on a railway; `half` is how far it reaches from its middle. */
export const farStands = (x: number, y: number, area: number, top: number, half: number): boolean =>
  area < SMALL.area &&
  top < SMALL.top &&
  !onRailway(x, y, half) &&
  (inTown(x, y) ? !isOpen(x, y) && dice(x, y, 0) < builtAt(x, y) * 0.8 : atFarm(x, y));

/** A tree of a kind that src/green draws. */
export const treeOf = (name: string, x: number, y: number, high: number): Tree => ({
  x,
  y,
  high,
  wide: high * 0.66,
  kind: Math.max(
    0,
    KINDS.findIndex((k) => k === name),
  ),
});
/** Did a tree of today stand there? */
export const keeps = (x: number, y: number): boolean => {
  if (onRailway(x, y) || isBare(x, y)) return false;
  if (inTown(x, y)) return true;
  const f = fieldAt(x, y);
  return (
    roadAt(x, y) < -1 &&
    (f.crop === "wood" ||
      (rim(f) < trees.rim
        ? dice(x, y, 3) < 0.7
        : (f.crop === "pasture" || f.crop === "stumps") && dice(x, y, 3) < trees.lone))
  );
};
/** What grows in a block by rule: the bush, and trees in the line of a fence. */
export const wild = (i: number, j: number): Tree[] => {
  const out: Tree[] = [],
    step = trees.apart;
  for (let b = Math.floor((j * CELL) / step); b * step < (j + 1) * CELL; b += 1)
    for (let a = Math.floor((i * CELL) / step); a * step < (i + 1) * CELL; a += 1) {
      const x = (a + 0.12 + 0.76 * dice(a, b, 1)) * step,
        y = (b + 0.12 + 0.76 * dice(a, b, 2)) * step;
      if (!inside(x, y, i, j) || inTown(x, y)) continue;
      const f = fieldAt(x, y),
        edge = rim(f),
        deep = f.crop === "wood";
      if (
        deep
          ? edge < 2 || dice(a, b, 3) > trees.share
          : edge > 1.6 || edge < 0.5 || f.crop === "oats" || dice(a, b, 3) > trees.row
      )
        continue;
      if (roadAt(x, y) > -2.6 || onRailway(x, y)) continue;
      let left = dice(a, b, 4);
      const high = (trees.high[0] + (trees.high[1] - trees.high[0]) * dice(a, b, 5)) * (deep ? 1 : 0.75);
      out.push({
        x,
        y,
        high,
        wide: high * (deep ? 0.42 : 0.62),
        kind: (kinds.find((k) => (left -= k.share) < 0) ?? kinds[0]).kind,
      });
    }
  return out;
};
/** Things that stand in rows over a field, those of one block. */
const strewn = (i: number, j: number, apart: number, share: number, fits: (f: Field) => boolean): Spot[] => {
  const out: Spot[] = [];
  for (const f of fieldsIn(i, j))
    if (fits(f))
      for (let v = apart / 2 + 1; v < f.deep - 4; v += apart)
        for (let u = apart / 2 + 1; u < f.long - 4; u += apart) {
          const [x, y] = placeIn(
            f.i,
            f.j,
            u + (dice(u, v, f.i) - 0.5) * apart * 0.5,
            v + (dice(v, u, f.j) - 0.5) * apart * 0.3,
          );
          if (
            inside(x, y, i, j) &&
            dice(x, y, 6) < share &&
            !inTown(x, y) &&
            roadAt(x, y) < -3 &&
            !onRailway(x, y) &&
            !(isFarm(f.i, f.j) && farmOf(f.i, f.j, f).some((p) => on(p, x, y, -5)))
          )
            out.push([x, y]);
        }
  return out;
};
export const haycocks = (i: number, j: number): Spot[] =>
  strewn(i, j, hay.apart, hay.share, (f) => f.crop === "hay" && f.mown);
export const stumpsIn = (i: number, j: number): Spot[] =>
  strewn(i, j, stumps.apart, stumps.share, (f) => f.crop === "stumps");
/** The rail fences of a block: along each road, and between two fields unless both are bush. Every field has its opening. */
export const fencesIn = (i: number, j: number): Panel[] => {
  const out: Panel[] = [],
    { panel, zig, road, gate } = fence;
  const run = (f: Field, spot: (at: number, off: number) => Spot, from: number, to: number, open: number): void => {
    const n = Math.max(1, Math.round((to - from) / panel)),
      each = (to - from) / n;
    for (let k = 0; k < n; k += 1) {
      const at = from + each * (k + 0.5),
        [x, y] = spot(at, 0);
      if (
        !inside(x, y, i, j) ||
        Math.abs(at - open) < gate / 2 ||
        inTown(x, y) ||
        roadAt(x, y) > -1.4 ||
        onRailway(x, y)
      )
        continue;
      const p = spot(at, 2.5),
        q = spot(at, -2.5);
      if (f.crop === "wood" && fieldAt(...p).crop === "wood" && fieldAt(...q).crop === "wood") continue;
      const side = k % 2 ? zig : -zig,
        a = spot(from + each * k, side),
        b = spot(from + each * (k + 1), -side);
      if (![a, b].some(([u, v]) => inTown(u, v))) out.push([...a, ...b]);
    }
  };
  for (const f of fieldsIn(i, j)) {
    const low = beside(f.j, false),
      high = beside(f.j, true),
      v0 = low ? half + road : 0,
      v1 = f.deep - (high ? half + road : 0),
      farm = isFarm(f.i, f.j)
        ? f.long * yard.at + f.long * 0.3 * dice(f.i, f.j, 1) + yard.house[0] + 3
        : f.long * (0.3 + 0.4 * dice(f.i, f.j, 8));
    run(f, (u, off) => placeIn(f.i, f.j, u, v0 + off), 0, f.long, farm);
    if (high) run(f, (u, off) => placeIn(f.i, f.j, u, v1 + off), 0, f.long, farm);
    run(f, (v, off) => placeIn(f.i, f.j, off, v), v0, v1, v0 + (v1 - v0) * (0.25 + 0.5 * dice(f.j, f.i, 9)));
  }
  return out;
};
