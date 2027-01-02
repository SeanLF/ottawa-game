import type { Hull } from "../../../base/core/hull-slicing.ts";
import type { Outlined, Stood } from "../../../base/core/outline-collision.ts";
import type { Laid } from "./fittings.ts";
import baked from "./outlines-1.json" with { type: "json" };
import type { Point } from "./plan.ts";

const QUARTER = Math.PI / 2,
  SPUN = 1.9;
const hullOf = ([bottom, top, ...at]: readonly number[]): Hull => ({
    bottom,
    top,
    ring: Array.from({ length: at.length / 2 }, (_, k): Point => [at[k * 2], at[k * 2 + 1]]),
  }),
  read = (rows: Record<string, readonly (readonly number[])[]>): Map<string, readonly Hull[]> =>
    new Map(Object.entries(rows).map(([id, hulls]) => [id, hulls.map(hullOf)]));
export const goods = read(baked.goods),
  pots = read(baked.pots),
  fittings = read(baked.fittings);

interface Kind {
  hulls: () => readonly Hull[];
  reach: number;
}
const kinds = new WeakMap<readonly Hull[], Kind>(),
  always = (): boolean => true;
const kindOf = (hulls: readonly Hull[]): Kind => {
  const had = kinds.get(hulls);
  if (had) return had;
  const made = {
    hulls: () => hulls,
    reach: Math.max(0, ...hulls.flatMap(({ ring }) => ring.map((at) => Math.hypot(...at)))),
  };
  kinds.set(hulls, made);
  return made;
};
interface At {
  x: number;
  y: number;
  z: number;
  turn: number;
  size?: number;
}
export const standing = (hulls: readonly Hull[] = [], { x, y, z, turn, size = 1 }: At): Stood[] => {
  if (!hulls.length) return [];
  const { hulls: shape, reach: far } = kindOf(hulls),
    reach = far * size,
    outline: Outlined = { x, y, turn, base: z, wide: size, deep: size, tall: size, reach, hulls: shape, live: always };
  return [{ x, y, z, r: reach, slides: true, outline }];
};
export interface Place {
  page: (at: Point) => Point;
  turn: (degrees: number) => number;
  foot: (level: number) => number;
}
export interface Potted {
  piece: string;
  at: Point;
  level: number;
  size: number;
  turn?: number;
}
export const spins = (p: Pick<Potted, "turn">, k: number, turn: Place["turn"]): number =>
  p.turn === undefined ? k * SPUN - QUARTER : turn(p.turn);
const plantStands = (plants: readonly Potted[], { page, turn, foot }: Place): Stood[] =>
  [...Map.groupBy(plants, (p) => p.piece)].flatMap(([piece, same]) =>
    same.flatMap((p, k) => {
      const [x, y] = page(p.at);
      return standing(pots.get(piece), { x, y, z: foot(p.level), turn: spins(p, k, turn), size: p.size });
    }),
  );
interface Column {
  level: number;
  at: readonly (readonly number[])[];
  thick: number;
  high: number;
}
const FOOT = 0.66;
const columnStands = (columns: readonly Column[], { page, turn, foot }: Place): Stood[] =>
  columns.flatMap(({ level, at, thick, high }) => {
    const half = thick * FOOT,
      hulls: Hull[] = [
        {
          bottom: 0,
          top: high,
          ring: [
            [half, -half],
            [half, half],
            [-half, half],
            [-half, -half],
          ],
        },
      ];
    return at.flatMap(([across, ahead]) => {
      const [x, y] = page([across, ahead]);
      return standing(hulls, { x, y, z: foot(level), turn: turn(0) });
    });
  });
export const shapeOf = ({ kind, wide, deep, up, size }: Laid): string => [kind, wide, deep, up, ...size].join(" ");
export const fittingStands = (things: readonly Laid[], { page, turn, foot }: Place): Stood[] =>
  things.flatMap((t) => {
    const [x, y] = page(t.at);
    return standing(fittings.get(shapeOf(t)), {
      x,
      y,
      z: foot(t.level),
      turn: turn((t.turn * 180) / Math.PI) - QUARTER,
    });
  });

export const hallStands = (
  h: { columns: readonly Column[]; plants: readonly Potted[] },
  things: readonly Laid[],
  place: Place,
): Stood[] => [...columnStands(h.columns, place), ...fittingStands(things, place), ...plantStands(h.plants, place)];

const CELL = 4,
  slots = (from: number, to: number): number[] =>
    Array.from({ length: Math.floor(to / CELL) - Math.floor(from / CELL) + 1 }, (_, k) => Math.floor(from / CELL) + k),
  keyOf = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768,
  NONE: readonly Stood[] = [];
export const byCell = (all: readonly Stood[], around: number) => {
  const cells = new Map<number, Stood[]>();
  for (const one of all) {
    const room = around + (one.outline?.reach ?? 0);
    for (const i of slots(one.x - room, one.x + room))
      for (const j of slots(one.y - room, one.y + room)) {
        const had = cells.get(keyOf(i, j));
        if (had) had.push(one);
        else cells.set(keyOf(i, j), [one]);
      }
  }
  return (x: number, y: number): readonly Stood[] =>
    cells.get(keyOf(Math.floor(x / CELL), Math.floor(y / CELL))) ?? NONE;
};
