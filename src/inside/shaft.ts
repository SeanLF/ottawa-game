import { type Blueprint, heightOf } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import type { Mason } from "./mason.ts";
import type { Point, Segment } from "./plan.ts";
import type { Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  CASE = 0.14,
  SLAT = 0.09,
  GAP = 0.13,
  LAMP: Tint = [1, 0.93, 0.8],
  OAK = (v: number): Tint => [0.92 * v, 1.05 * v, 1.4 * v];
/** One leaf of its doors, with its middle at nothing: a plain board in a frame, the same from both sides. */
export const leafUp = (m: Mason, long: number, high: number): void => {
  const half = long / 2,
    line = (x: number): Segment => [x, -half, x, half],
    thick = LEAF / 2;
  m.block([0, 0], 0, [-thick + 0.008, thick - 0.008], [-half, half], [0, high], OAK(0.7));
  for (const e of [-1, 1])
    m.face(
      line(e * (thick - 0.006)),
      0,
      [
        [0.06, 0.1],
        [long - 0.06, 0.1],
        [long - 0.06, high - 0.08],
        [0.06, high - 0.08],
      ],
      [],
      OAK(0.95),
    );
  for (const [a, b, low, top] of [
    [-half, -half + 0.06, 0, high],
    [half - 0.06, half, 0, high],
    [-half, half, 0, 0.1],
    [-half, half, 1.02, 1.1],
    [-half, half, high - 0.08, high],
  ])
    m.block([0, 0], 0, [-thick, thick], [a, b], [low, top], OAK(0.72));
};
/** How thick a leaf is. */
export const LEAF = 0.05;
/** Metres before the wall of its door that the signs over it are. */
export const PROUD = 0.05;
/** The outer side of its door on a floor, and the height of the ceiling there. */
export const faceOf = (
  h: Pick<Blueprint, "lift" | "ways" | "rooms">,
  level: number,
): { x: number; y: number; high: number } | null => {
  const stop = h.lift?.stops.find((s) => s.level === level),
    way =
      stop &&
      h.ways.find(
        (w) =>
          w.level === level &&
          Math.abs((w.box[1] + w.box[3]) / 2 - stop.at[1]) < 0.01 &&
          w.box[0] > stop.at[0] &&
          w.box[0] - stop.at[0] < 2,
      );
  return way ? { x: way.box[2], y: (way.box[1] + way.box[3]) / 2, high: way.high } : null;
};
/** What stands still of the elevator: the frame round each door, the light and the buttons in the car, and slats of wood round the shaft where one walks round it. */
export const shaftUp = (kit: Kit, h: Pick<Blueprint, "lift" | "levels" | "ways" | "rooms">): void => {
  const { lift } = h;
  if (!lift) return;
  for (const {
    level,
    at: [x, y],
  } of lift.stops) {
    if (!h.levels.some((l) => l.level === level)) continue;
    const z = heightOf(h, level),
      face = faceOf(h, level),
      { half, door, shaft: r } = lift,
      top = h.rooms.find((q) => q.level === level && q.box[0] === x - half)?.high ?? 2.6;
    if (!face) throw new Error(`no doorway for the elevator on ${level}`);
    for (const e of [-1, 1])
      kit.wood.block(
        [face.x + 0.03, y + e * (door.half + CASE / 2)],
        0,
        [-0.03, 0.04],
        [-CASE / 2, CASE / 2],
        [z, z + door.high + CASE],
        OAK(0.6),
      );
    kit.wood.block(
      [face.x + 0.03, y],
      0,
      [-0.03, 0.04],
      [-door.half, door.half],
      [z + door.high, z + door.high + CASE],
      OAK(0.6),
    );
    kit.glow.quad(
      [
        [x - half * 0.6, y - half * 0.6, z + top - 0.01],
        [x + half * 0.6, y - half * 0.6, z + top - 0.01],
        [x + half * 0.6, y + half * 0.6, z + top - 0.01],
        [x - half * 0.6, y + half * 0.6, z + top - 0.01],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      LAMP,
    );
    kit.metal.block(
      [x + half - 0.02, y + door.half + 0.2],
      0,
      [-0.01, 0.01],
      [-0.09, 0.09],
      [z + 0.95, z + 1.4],
      GREY(0.9),
    );
    for (const up of [1.08, 1.26])
      kit.glow.block(
        [x + half - 0.035, y + door.half + 0.2],
        0,
        [-0.008, 0.008],
        [-0.03, 0.03],
        [z + up - 0.03, z + up + 0.03],
        LAMP,
      );
    if (h.levels.find((l) => l.level === level)?.clear === undefined) continue;
    const high = h.rooms.find((q) => q.level === level && q.box[0] < x - r && q.box[2] > x + r)?.high ?? 3,
      sides: [Point, Point, boolean][] = [
        [[x - r, y - r], [x + r, y - r], false],
        [[x + r, y - r], [x + r, y + r], true],
        [[x + r, y + r], [x - r, y + r], false],
        [[x - r, y + r], [x - r, y - r], false],
      ];
    for (const [a, b, open] of sides) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / long,
        uy = (b[1] - a[1]) / long,
        turn = Math.atan2(uy, ux),
        gate = (s: number): boolean => open && Math.abs(s - long / 2) < door.half + CASE;
      const wall = [a[0], a[1], b[0], b[1]] as const;
      kit.wood.face(
        [...wall],
        z,
        open
          ? [
              [0, 0],
              [long / 2 - door.half, 0],
              [long / 2 - door.half, door.high],
              [long / 2 + door.half, door.high],
              [long / 2 + door.half, 0],
              [long, 0],
              [long, high],
              [0, high],
            ]
          : [
              [0, 0],
              [long, 0],
              [long, high],
              [0, high],
            ],
        [],
        OAK(0.45),
      );
      for (let s = GAP / 2; s < long; s += GAP) {
        const p: Point = [a[0] + ux * s + uy * 0.02, a[1] + uy * s - ux * 0.02];
        kit.wood.block(
          p,
          turn,
          [-SLAT / 2, SLAT / 2],
          [-0.02, 0.02],
          [z + (gate(s) ? door.high + CASE : 0.02), z + high],
          OAK(0.95),
        );
      }
    }
  }
};
