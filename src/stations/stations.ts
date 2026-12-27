import { z } from "zod";
import { type Row, row } from "../houses/shape.ts";
import type { Post } from "../taking/posts.ts";
import raw from "./stations.json" with { type: "json" };

const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  metres = z.number().positive(),
  SORTS = ["fire", "hurt"] as const;
/** The fire stations and ambulance posts. `front` is the wall with the doors, with the open air on its right; `high` is how high that wall is. */
export const table = z
  .strictObject({
    source: z.string(),
    sorts: z.record(
      z.enum(SORTS),
      z.strictObject({
        model: z.enum(["firetruck", "ambulance"]),
        paint: colour,
        says: z.string(),
        kind: z.string(),
        /** Metres of wall for one door, and how many doors at most. */ bay: metres,
        most: z.int().positive(),
        high: metres,
        door: colour,
        /** From the middle of the vehicle to its tail, and from there to the door. */ rear: metres,
        gap: metres,
      }),
    ),
    list: z.array(
      z.strictObject({
        own: z.int(),
        name: z.string(),
        sort: z.enum(SORTS),
        front: z.tuple([z.number(), z.number(), z.number(), z.number()]),
        high: metres,
        wall: colour,
        /** The map has a flagpole there already. */ flag: z.literal(false).optional(),
      }),
    ),
  })
  .parse(raw);
export type Station = (typeof table.list)[number];
export type Sort = Station["sort"];
export type Berth = Post & { car: { model: string; paint: string; says: string } };
const byOwn = new Map(table.list.map((s) => [s.own, s]));
export const stationOf = (own: number): Station | null => byOwn.get(own) ?? null;

const GROUND = 5,
  EAVE = 0.35,
  WINDOWS = 1.2,
  OVER = 0.75,
  WICKET = 1.6;
const plan = ({ front: [ax, ay, bx, by], sort }: Station) => {
  const { bay, most } = table.sorts[sort],
    long = Math.hypot(bx - ax, by - ay),
    dx = (bx - ax) / long,
    dy = (by - ay) / long,
    doors = Math.max(1, Math.min(most, Math.floor(long / bay))),
    rest = (long - doors * bay) / 2;
  return {
    long,
    doors,
    rest,
    bay,
    face: Math.atan2(-dx, dy),
    at: (along: number, out: number) => ({ x: ax + dx * along + dy * out, y: ay + dy * along - dx * out }),
  };
};
/** Its look: large doors side by side, the name over them, and windows above where the wall is high enough. */
export const rowOf = (s: Station): Row => {
  const { doors, rest, bay } = plan(s),
    { door, high } = table.sorts[s.sort],
    tall = Math.min(GROUND, s.high - EAVE),
    small = rest > WICKET + 0.4;
  return row.parse({
    own: s.own,
    name: s.name,
    sure: 1,
    pictures: [{ on: 0, file: "", credit: "", line: s.front }],
    faces: [
      {
        on: 0,
        each: 3,
        wall: { made: "brick", tone: s.wall },
        trim: "#d9d3c6",
        frame: "#2b2d30",
        ground: {
          tall,
          units: [
            ...(rest > 0.05 ? [{ kind: "wall", wide: rest }] : []),
            { kind: "gate", wide: bay, n: doors, tone: door, tall: Math.min(high, tall - OVER) },
            ...(small ? [{ kind: "door", wide: WICKET, tone: "#2b2d30" }] : []),
            ...(rest > 0.05 ? [{ kind: "wall", wide: small ? rest - WICKET : rest }] : []),
          ],
        },
        floors: s.high - tall - EAVE > WINDOWS ? [{ w: 0.6, h: 0.6, up: 0.2, bars: [2, 1], hood: "lintel" }] : [],
        top: 0.1,
        cornice: { tall: EAVE, deep: 0.25 },
      },
    ],
  });
};
/** Where its vehicles stand: nose to the street, each before a door. The first door stays free where there are three. */
export const berthsOf = (s: Station): Berth[] => {
  const { doors, rest, bay, face, at } = plan(s),
    { model, paint, says, rear, gap } = table.sorts[s.sort],
    many = Math.min(2, doors),
    first = doors > 2 ? 1 : 0;
  return Array.from({ length: many }, (_, n) => ({
    key: `${s.name} ${n}`,
    kind: "car",
    dress: s.sort,
    n,
    more: 0,
    ...at(rest + (first + n + 0.5) * bay, gap + rear),
    face,
    to: null,
    dream: false,
    car: { model, paint, says },
  }));
};
export const BERTHS: readonly Berth[] = table.list.flatMap(berthsOf);
/** Where a flag stands: beside the doors, out of the way of what drives out. */
export const poleOf = (s: Station): { x: number; y: number } => {
  const { rest, at } = plan(s);
  return at(Math.max(0.4, rest / 2), 2.6);
};
export const POLES: readonly { x: number; y: number }[] = table.list.filter((s) => s.flag !== false).map(poleOf);
/** Its name for the board over the middle door, in the form of a shop sign. On a low wall a truck would hide it, so there it is over the free door. */
export const titleOf = (
  s: Station,
  base: number,
): [ax: number, ay: number, bx: number, by: number, base: number, top: number, name: string, sort: string] => {
  const { rest, bay, doors, at } = plan(s),
    k = s.high < GROUND ? 0 : Math.floor(doors / 2),
    a = at(rest + k * bay, 0),
    b = at(rest + (k + 1) * bay, 0);
  return [a.x, a.y, b.x, b.y, base, base + s.high, s.name, table.sorts[s.sort].kind];
};
/** The stations that send somebody for this, the nearest first. */
export const sentFrom = (sort: Sort, x: number, y: number): { x: number; y: number }[] =>
  table.list
    .filter((s) => s.sort === sort)
    .map((s) => plan(s).at(plan(s).long / 2, 10))
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
