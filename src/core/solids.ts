import type { Edges } from "./room.ts";

export interface SolidSource {
  top: (x: number, y: number, z: number, housed?: boolean) => number;
  under: (x: number, y: number, z: number) => number;
  near: (x: number, y: number) => Edges;
  holds: (x: number, y: number, z: number) => boolean;
}
export type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Source {
  solid: SolidSource;
  box: Box;
  stands: () => boolean;
}
export const HEAD = 2,
  WAIST = 1,
  GAP = 0.05;
const REACH = 24,
  within = ([x0, y0, x1, y1]: Box, x: number, y: number, room: number): boolean =>
    x > x0 - room && x < x1 + room && y > y0 - room && y < y1 + room;
export const solids = () => {
  const all: Source[] = [];
  let now: readonly Source[] = [];
  return {
    add: (solid: SolidSource, stands: () => boolean, box: Box = [-Infinity, -Infinity, Infinity, Infinity]): void => {
      all.push({ solid, box, stands });
    },
    settle: (x: number, y: number, z: number): void => {
      now = all.filter(({ solid, box, stands }) => stands() && !(within(box, x, y, 0) && solid.holds(x, y, z)));
    },
    here: (x: number, y: number): boolean => now.some(({ box }) => within(box, x, y, 0)),
    top: (x: number, y: number, z: number, housed = false): number => {
      let best = -Infinity;
      for (const { solid, box } of now) if (within(box, x, y, 0)) best = Math.max(best, solid.top(x, y, z, housed));
      return best;
    },
    under: (x: number, y: number, z: number): number => {
      let least = Infinity;
      for (const { solid, box } of now) if (within(box, x, y, 0)) least = Math.min(least, solid.under(x, y, z));
      return least;
    },
    near: (x: number, y: number): Edges[] =>
      now.flatMap(({ solid, box }) => (within(box, x, y, REACH) ? [solid.near(x, y)] : [])),
  };
};
export const tall = solids();
