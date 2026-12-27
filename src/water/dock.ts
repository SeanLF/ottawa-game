import { z } from "zod";
import raw from "./docks.json" with { type: "json" };
import { type BoatKind, boatRow, type Helm } from "./helm.ts";

const n = z.number().positive(),
  kind = z.enum(["canoe", "kayak", "rowing", "tour", "police-boat"]),
  side = z.union([z.literal(1), z.literal(-1)]);
const table = z
  .strictObject({
    why: z.string(),
    high: n,
    gap: n,
    returns: n,
    rent: z.partialRecord(kind, n),
    docks: z
      .array(
        z.strictObject({
          name: z.string().min(1),
          at: z.tuple([z.number(), z.number()]),
          face: z.number(),
          long: n,
          wide: n,
          level: n,
          boats: z.array(z.strictObject({ kind, along: n, side, beside: z.literal(true).optional() })).min(1),
        }),
      )
      .min(1),
  })
  .parse(raw);
/** A boat that lies at a dock, and what it costs to rent it: null where nobody rents it out. */
export interface Berth {
  kind: BoatKind;
  at: Helm;
  rent: number | null;
}
export interface Dock {
  name: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  face: number;
  long: number;
  wide: number /** The height of its floor. */;
  z: number;
  berths: readonly Berth[];
}
/** From so far away the boats that he took are back at the dock when he returns. */
export const RETURNS = table.returns;
export const docks: readonly Dock[] = table.docks.map(
  ({ name, at: [x, y], face: degrees, long, wide, level, boats }) => {
    const face = (degrees * Math.PI) / 180,
      dx = Math.cos(face),
      dy = Math.sin(face);
    return {
      name,
      x,
      y,
      dx,
      dy,
      face,
      long,
      wide,
      z: level + table.high,
      berths: boats.map(({ kind: what, along, side: s, beside }): Berth => {
        const row = boatRow[what],
          out = s * (wide / 2 + table.gap + (beside ? row.wide : row.long) / 2);
        return {
          kind: what,
          rent: table.rent[what] ?? null,
          at: {
            x: x + dx * along - dy * out,
            y: y + dy * along + dx * out,
            z: level,
            face: beside ? face : face + (s * Math.PI) / 2,
            v: 0,
          },
        };
      }),
    };
  },
);
/** The dock whose floor is at this spot. */
export const dockAt = (x: number, y: number): Dock | null =>
  docks.find((d) => {
    const u = (x - d.x) * d.dx + (y - d.y) * d.dy,
      v = (y - d.y) * d.dx - (x - d.x) * d.dy;
    return u >= 0 && u <= d.long && Math.abs(v) <= d.wide / 2;
  }) ?? null;
/** What he pays for it: nothing where it is not for rent or he has not got the money, and then he just takes it. */
export const costs = ({ rent }: Pick<Berth, "rent">, has: number): number => (rent !== null && has >= rent ? rent : 0);
