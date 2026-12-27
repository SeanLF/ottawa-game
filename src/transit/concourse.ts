import type { Stair } from "../stairs/flight.ts";
import { carve } from "../under/carve.ts";
import type { Dug, Passage } from "../under/dig.ts";
import plan from "./concourse.json" with { type: "json" };

/** A hall under the tracks: a door in the side of a passage that is there already, and a stair up to each platform. `at` is the middle of the door, `along` runs with the rails into the hall. */
export type Hall = (typeof plan.halls)[number];
type Point = [x: number, y: number];
type Turn = readonly [along: number, across: number];
const {
    jamb,
    door,
    side,
    bay: [from, to],
    well: [near, away],
    long,
    run,
    stair,
    step,
    guard,
    over,
  } = plan.sizes,
  HELD = 1,
  ROOM = 2,
  BARE = 3,
  FIRST = -1000;
export const halls: readonly Hall[] = plan.halls;
export const spotOf = ({ at: [x, y], along: [c, s] }: Hall, along: number, across: number): Point => [
  x + c * along - s * across,
  y + s * along + c * across,
];
/** A line of walls with the room to its left, each corner with the way out of the room. */
const wall = (h: Hall, line: readonly Turn[], low: number, high: number): number[] => {
  const p = line.map(([a, b]) => spotOf(h, a, b)),
    out = p.slice(1).map(([x, y], k): Point => {
      const dx = x - p[k][0],
        dy = y - p[k][1],
        l = Math.hypot(dx, dy);
      return [dy / l, -dx / l];
    });
  return p.flatMap(([x, y], k) => {
    const a = out[Math.max(0, k - 1)],
      b = out[Math.min(out.length - 1, k)],
      scale = 1 / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x, y, (a[0] + b[0]) * scale, (a[1] + b[1]) * scale, low, high];
  });
};
const flat = (h: Hall, z: number, up: boolean): Passage["floor"] => {
  const rooms = [
    [-0.03, jamb, -door, door],
    [jamb, long, -side, side],
    [from, to, side, away],
    [from, to, -away, -side],
  ];
  return {
    v: rooms.flatMap(([a, b, c, d]) =>
      [
        [a, c],
        [b, c],
        [b, d],
        [a, d],
      ].flatMap(([u, v]) => [...spotOf(h, u, v), z]),
    ),
    t: rooms.flatMap((_, k) => (up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((c) => k * 4 + c)),
  };
};
export const roomOf = (h: Hall): Passage => {
  const { floor, roof, level } = h,
    top = level + guard,
    end = to + run + over,
    both = (line: Turn[]): Turn[][] => [line, line.map(([a, b]): Turn => [a, -b]).reverse()];
  return {
    ids: [],
    ways: [],
    gates: [],
    floor: flat(h, floor, true),
    roof: flat(h, roof, false),
    walls: [
      ...both([
        [0, -door],
        [jamb, -door],
        [jamb, -side],
        [from, -side],
        [from, -away],
        [to, -away],
      ]).map((l): [number, number[]] => [ROOM, wall(h, l, floor, roof)]),
      [
        BARE,
        wall(
          h,
          [
            [to, -near],
            [to, -side],
            [long, -side],
            [long, side],
            [to, side],
            [to, near],
          ],
          floor,
          roof,
        ),
      ],
      ...[
        ...both([
          [end, away],
          [to, away],
        ]),
        ...both([
          [to, near],
          [end, near],
        ]),
      ].map((l): [number, number[]] => [HELD, wall(h, l, floor, top)]),
      ...both([
        [to, away],
        [to, near],
      ]).map((l): [number, number[]] => [HELD, wall(h, l, roof, top)]),
    ],
  };
};
/** The stairs up to both platforms, and the steps from the street to the back of the nearer one. */
export const stairsOf = (h: Hall): Stair[] => {
  const { floor, level, street, back } = h,
    flight = (id: number, a: Point, b: Point, low: number, wide: number, n: number): Stair => ({
      id,
      wide,
      sort: 0,
      n,
      at: [...a, low, low, ...b, level, low],
      bank: [low, low, level, level],
    }),
    middle = (near + away) / 2;
  return [
    ...[middle, -middle].map((v, k) =>
      flight(FIRST - k, spotOf(h, to, v), spotOf(h, to + run, v), floor, stair, Math.round((level - floor) / step)),
    ),
    flight(
      FIRST - 2,
      spotOf(h, street.along, back + street.run),
      spotOf(h, street.along, back - 0.05),
      street.foot,
      street.wide,
      Math.round((level - street.foot) / step),
    ),
  ];
};
/** The openings of the stairs in the platforms, and in the ground under them. */
export const wellsOf = (h: Hall): Point[][] => {
  const end = to + run,
    a = near - jamb / 2,
    b = away + jamb / 2;
  return [
    [a, b],
    [-b, -a],
  ].map(([low, high]) =>
    (
      [
        [to, low],
        [end, low],
        [end, high],
        [to, high],
      ] as const
    ).map(([u, v]) => spotOf(h, u, v)),
  );
};
/** The floor in the door, where the wall of the passage has to open. */
export const doorAt = (x: number, y: number): number | null => {
  for (const h of halls) {
    const {
        at: [ax, ay],
        along: [c, s],
        floor,
      } = h,
      dx = x - ax,
      dy = y - ay;
    if (Math.abs(dx * c + dy * s) < jamb && Math.abs(dy * c - dx * s) < door) return floor;
  }
  return null;
};
/** The ways under the ground with these halls among them, and the ground open over their stairs. */
export const withHalls = ({ passages, ground }: Dug): Dug => ({
  passages: [...passages, ...halls.map(roomOf)],
  ground: halls.flatMap(wellsOf).reduce<Dug["ground"]>(carve, ground),
});
export const doorOf = { half: door, deep: jamb, bay: to, side, near, away, end: to + run + over };
