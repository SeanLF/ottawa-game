import { z } from "zod";
import { insidePolygon } from "../../../base/design/polygon-math.ts";
import { edgesOf } from "../../ground/terraces/terrace-heights.ts";
import type { Mark } from "./landmark-marks.ts";
import data from "./landmark-parts.json" with { type: "json" };

const ring = z.array(z.tuple([z.number(), z.number()])).min(3);
export const partRow = z
  .strictObject({
    of: z.string().min(1),
    part: z.enum(Object.keys(data.kinds)),
    file: z.string().min(1),
    from: z.int().optional(),
    until: z.int().optional(),
    source: z.url(),
    opens: ring.optional(),
    walls: z.array(ring).optional(),
  })
  .refine(({ from, until }) => from !== undefined || until !== undefined, "a part needs a year");
export type PartRow = z.infer<typeof partRow>;
export const rows: readonly PartRow[] = z.array(partRow).parse(data.parts);

export const standsIn = (
  { from = Number.NEGATIVE_INFINITY, until = Number.POSITIVE_INFINITY }: Pick<PartRow, "from" | "until">,
  year: number,
): boolean => year >= from && year < until;
export const parted = (marks: readonly Mark[]): Mark[] =>
  marks.flatMap((mark) => [
    mark,
    ...rows
      .filter(({ of }) => of === mark.file)
      .map((part): Mark => {
        const { x, y, z: foot, turn, r, mx, my, mid, levels } = mark;
        return {
          name: "",
          file: part.file,
          x,
          y,
          z: foot,
          turn,
          own: [],
          r,
          mx,
          my,
          mid,
          levels,
          walls: part.walls,
          edges: edgesOf(part.file),
          part,
        };
      }),
  ]);
const yards = rows.filter(({ opens }) => opens);
export const openIn = (yearAt: (x: number, y: number) => number, x: number, y: number): boolean =>
  yards.some((row) => insidePolygon(row.opens ?? [], x, y) && standsIn(row, yearAt(x, y)));
