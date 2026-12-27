import { z } from "zod";
import table from "./helis.json" with { type: "json" };
import type { Craft } from "./run.ts";

const paint = z.string().regex(/^#[0-9a-f]{6}$/);
export const helis = z
  .strictObject({
    why: z.string(),
    kinds: z
      .array(
        z.strictObject({
          says: z.string().min(1),
          hull: paint,
          coat: paint,
          sign: z.enum(["", "POLICE", "AMBULANCE"]),
          cities: z.array(z.enum(["today", "solarpunk", "cyberpunk", "old"])).min(1),
          gives: z.enum(["helicopter", "policeheli", "airambulance"]),
          places: z.array(z.tuple([z.number(), z.number(), z.number()])),
        }),
      )
      .length(3),
  })
  .parse(table).kinds;

interface Kind {
  says: string /** Which numbers of run.json it flies by. */;
  craft: Craft /** How far behind and above it the camera is. */;
  view: readonly [number, number] /** Half its length, and how close he has to come. */;
  long: number /** Where he sits: ahead and up from the ground, in metres. */;
  seat: readonly [number, number] /** The door on the left. */;
  door: readonly [number, number] /** From the root of a wing to its tip, ahead and aside. */;
  wing: readonly [
    readonly [number, number],
    readonly [number, number],
  ] /** What stands so low that he runs into it: its middle ahead and aside, half its length and its width. */;
  low: readonly (readonly [ahead: number, aside: number, half: number, wide: number])[];
}
/** By the kinds of shapes.ts: the airliner, the one with propellers and the small one. */
export const KINDS: readonly Kind[] = [
  {
    says: "jet",
    craft: "heavy",
    view: [46, 9],
    long: 18,
    seat: [15.7, 3.95],
    door: [12.6, 5],
    wing: [
      [6.4, 1.7],
      [-6.4, 18.8],
    ],
    low: [
      [9, 0, 9.5, 3.4],
      [-6, 0, 8, 3.4],
      [5, 6.1, 2.6, 2.4],
      [5, -6.1, 2.6, 2.4],
    ],
  },
  {
    says: "turboprop",
    craft: "heavy",
    view: [40, 8],
    long: 14.5,
    seat: [13, 3.3],
    door: [10, 4.5],
    wing: [
      [2.2, 1.3],
      [1.1, 14.2],
    ],
    low: [
      [7, 0, 7.8, 2.6],
      [-5, 0, 6, 2.6],
      [-0.6, 4.4, 0.6, 0.8],
      [-0.6, -4.4, 0.6, 0.8],
    ],
  },
  {
    says: "small plane",
    craft: "heavy",
    view: [15, 2.9],
    long: 4.4,
    seat: [2.2, 2.15],
    door: [1.5, 1.8],
    wing: [
      [1.9, 0.6],
      [1.9, 6.2],
    ],
    low: [[0, 0, 4.4, 1.3]],
  },
  {
    says: "fighter",
    craft: "fighter",
    long: 8.6,
    seat: [3.6, 3.2],
    door: [3.6, 2.8],
    wing: [
      [0.2, 1],
      [-2.7, 6.1],
    ],
    view: [21, 4.2],
    low: [[0.6, 0, 7.6, 2.4]],
  },
  ...helis.map(
    ({ says }): Kind => ({
      says,
      craft: "rotor",
      view: [16, 4.6],
      long: 4.7,
      seat: [3.1, 1.62],
      door: [2.2, 1.9],
      wing: [
        [1.85, 0],
        [1.85, 4.7],
      ],
      low: [
        [2.2, 0, 2.6, 1.5],
        [-2.4, 0, 2.2, 0.5],
      ],
    }),
  ),
];
export const FIGHTER = 3,
  /** The first of the helicopters, in the order of helis.json. */ HELI = 4;
export const heliOf = (kind: number): (typeof helis)[number] | null => helis[kind - HELI] ?? null;
/** What the paint of each kind is called. */
export const NAMES: readonly string[] = [
  "airliner",
  "turboprop",
  "small",
  "fighter",
  ...helis.map((h) => h.says.replaceAll(" ", "-")),
];
/** From so near its outline he can take it. */
export const REACH = 6;
const offLine = (
  x: number,
  y: number,
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
): number => {
  const dx = bx - ax,
    dy = by - ay,
    k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - k * dx, y - ay - k * dy);
};
/** How far a place is from the middle line of the body, and from the line of the nearer wing, in the plane's own metres ahead and aside. */
export const offBody = (kind: number, along: number, aside: number): number =>
  offLine(along, aside, [-KINDS[kind].long, 0], [KINDS[kind].long, 0]);
export const offWing = (kind: number, along: number, aside: number): number =>
  offLine(along, Math.abs(aside), ...KINDS[kind].wing);
export const offPlane = (kind: number, along: number, aside: number): number =>
  Math.min(offBody(kind, along, aside), offWing(kind, along, aside));
