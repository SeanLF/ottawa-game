import type { Outline } from "../core/around";
import { lay } from "../bridge/decks";
import type { Edges } from "../core/room";
import type { Through } from "../through/open";
import found from "./steps.json" with { type: "json" };
import { laid, type Row, type Steps, under } from "./tread";

const all: (Steps & Edges & { stands: () => boolean })[] = [],
  NEAR = 12,
  SKY = 999;
/** Lays the outside steps of a landmark: floors he can stand on, the walls beside them, and the openings in the walls of the house on the map that they lie on. Gives back the outlines that still keep people out. */
export const climb = (
  file: string,
  walls: Outline[],
  stands: () => boolean,
): { walls: Outline[]; through: Through[] } => {
  const mine = (found.rows as Row[])
    .filter((r) => file.replace(/^kit\/parts\d+-/, "") === r.file)
    .map((row) => ({ row, steps: laid(row) }));
  for (const { steps } of mine) {
    all.push({ ...steps, stands });
    lay({
      name: "",
      dry: 1,
      rings: [steps.ring.map(([x, y]): [number, number, number, number] => [x, y, 0, 0])],
      grid: { x: 0, y: 0, n: 2, z: [0, 0, 0, 0] },
      v: [],
      t: [],
      roads: [],
      truss: [],
      when: stands,
      top: steps.top,
    });
  }
  const through = mine.flatMap(({ row, steps }): Through[] =>
    row.own === null || !steps.open.length
      ? []
      : [
          {
            ways: [],
            house: row.own,
            kind: "house",
            whole: false,
            z: SKY,
            floor: row.treads[0][4],
            room: steps.room,
            open: steps.open,
            roof: { v: [], t: [] },
            walls: [],
            posts: [],
            lamps: [],
          },
        ],
  );
  return { walls: walls.filter((ring) => !mine.some(({ steps }) => under(steps, ring))), through };
};
/** The walls of the steps near a place. */
export const cheeks = (x: number, y: number): Edges[] =>
  all.filter(({ middle, reach, stands }) => Math.hypot(x - middle[0], y - middle[1]) < reach + NEAR && stands());
/** Whether he is on steps, where walls stand closer together than in a street. */
export const climbing = (x: number, y: number): boolean =>
  all.some((s) => Math.hypot(x - s.middle[0], y - s.middle[1]) < s.reach + 1 && s.top(x, y) !== null && s.stands());
