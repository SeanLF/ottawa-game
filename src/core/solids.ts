import type { Edges } from "./room.ts";

/** What stands high, to somebody in the air. All heights are over the sea; `z` is where his feet are. */
export interface Solid {
  /** The top of what stands here and begins below his head, so a bridge high over him is no roof. -Infinity when there is nothing. `housed`: a house of the map fills this place from the ground up. */
  top: (x: number, y: number, z: number, housed?: boolean) => number;
  /** How high his feet can go before his head meets a bridge or an overhang. */
  under: (x: number, y: number, z: number) => number;
  /** The walls round here, as the houses keep theirs. */
  near: (x: number, y: number) => Edges;
  /** Whether he is well inside one of them. */
  holds: (x: number, y: number, z: number) => boolean;
}
export type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Source {
  solid: Solid;
  box: Box;
  stands: () => boolean;
}
/** How tall somebody is who has to pass under something, how high over his feet a thing begins that is over him, and the air he keeps over his head. */
export const HEAD = 2,
  WAIST = 1,
  GAP = 0.05;
const REACH = 24,
  within = ([x0, y0, x1, y1]: Box, x: number, y: number, room: number): boolean =>
    x > x0 - room && x < x1 + room && y > y0 - room && y < y1 + room;
/** Several solid things as one: the towers of one city, the models that stand only in another. */
export const solids = () => {
  const all: Source[] = [];
  let now: readonly Source[] = [];
  return {
    /** Without a box it reaches over the whole city. */
    add: (solid: Solid, stands: () => boolean, box: Box = [-Infinity, -Infinity, Infinity, Infinity]): void => {
      all.push({ solid, box, stands });
    },
    /** Once a frame: what stands now. Whoever is inside a thing when it appears, or is put there, comes out of it first. */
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
/** Everything that is solid in the air and is no house of the map. */
export const tall = solids();
