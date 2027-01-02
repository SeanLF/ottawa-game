import type { Edges } from "./body-collision.ts";

export interface SolidSource {
  top: (x: number, y: number, z: number, housed?: boolean) => number;
  under: (x: number, y: number, z: number) => number;
  near: (x: number, y: number) => Edges;
  holds: (x: number, y: number, z: number) => boolean;
  whole?: true;
}
export type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Source {
  solid: SolidSource;
  box: Box;
  stands: () => boolean;
  active: boolean;
}
export const HEAD = 2,
  WAIST = 1,
  GAP = 0.05;
const REACH = 24,
  CELL = REACH * 2,
  MOST_CELLS = 64,
  within = ([x0, y0, x1, y1]: Box, x: number, y: number, room: number): boolean =>
    x > x0 - room && x < x1 + room && y > y0 - room && y < y1 + room,
  key = (i: number, j: number): string => `${i},${j}`,
  cell = (x: number): number => Math.floor(x / CELL);
export const solids = () => {
  const all: Source[] = [],
    broad: Source[] = [],
    grid = new Map<string, Source[]>();
  const nearby = (x: number, y: number): readonly Source[] => grid.get(key(cell(x), cell(y))) ?? broad;
  const index = (source: Source): void => {
    const [x0, y0, x1, y1] = source.box,
      left = cell(x0 - REACH),
      right = cell(x1 + REACH),
      front = cell(y0 - REACH),
      back = cell(y1 + REACH),
      count = (right - left + 1) * (back - front + 1);
    if (!(count <= MOST_CELLS)) {
      broad.push(source);
      for (const local of grid.values()) local.push(source);
      return;
    }
    for (let x = left; x <= right; x += 1)
      for (let y = front; y <= back; y += 1) {
        const id = key(x, y),
          local = grid.get(id);
        if (local) local.push(source);
        else grid.set(id, [...broad, source]);
      }
  };
  return {
    add: (
      solid: SolidSource,
      stands: () => boolean,
      box: Box = [-Infinity, -Infinity, Infinity, Infinity],
    ): (() => void) => {
      const source = { solid, box, stands, active: false };
      all.push(source);
      index(source);
      return () => {
        for (const list of [all, broad, ...grid.values()]) {
          const k = list.indexOf(source);
          if (k >= 0) list.splice(k, 1);
        }
      };
    },
    settle: (x: number, y: number, z: number): void => {
      for (const source of all) source.active = source.stands();
      for (const source of nearby(x, y))
        if (source.active && within(source.box, x, y, 0) && source.solid.holds(x, y, z)) source.active = false;
    },
    here: (x: number, y: number): boolean => nearby(x, y).some(({ active, box }) => active && within(box, x, y, 0)),
    building: (x: number, y: number): boolean =>
      nearby(x, y).some(({ active, solid, box }) => active && solid.whole === true && within(box, x, y, 0)),
    top: (x: number, y: number, z: number, housed = false): number => {
      let best = -Infinity;
      for (const { active, solid, box } of nearby(x, y))
        if (active && within(box, x, y, 0)) best = Math.max(best, solid.top(x, y, z, housed));
      return best;
    },
    under: (x: number, y: number, z: number): number => {
      let least = Infinity;
      for (const { active, solid, box } of nearby(x, y))
        if (active && within(box, x, y, 0)) least = Math.min(least, solid.under(x, y, z));
      return least;
    },
    near: (x: number, y: number): Edges[] => {
      const edges: Edges[] = [];
      for (const { active, solid, box } of nearby(x, y))
        if (active && within(box, x, y, REACH)) edges.push(solid.near(x, y));
      return edges;
    },
  };
};
export const tall = solids();
