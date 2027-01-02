import { z } from "zod";
import made from "./map-data-schema.json" with { type: "json" };

const based = { id: z.string(), from: z.number(), to: z.number() },
  numbers = z.array(z.number()),
  fill = z.object({ ...based, type: z.literal("fill") }),
  line = z.object({
    ...based,
    type: z.literal("line"),
    wide: numbers,
    cap: z.enum(["butt", "round", "square"]),
    join: z.enum(["bevel", "round", "miter"]),
    dash: numbers,
    offset: z.number(),
    alpha: z.number(),
  }),
  name = z.object({
    ...based,
    type: z.literal("name"),
    size: z.number(),
    halo: z.number(),
    apart: z.number(),
    most: z.number(),
    along: z.boolean(),
    shout: z.boolean(),
    font: z.array(z.string()),
  }),
  row = z.discriminatedUnion("type", [fill, line, name]);
export type Line = z.infer<typeof line>;
export type Name = z.infer<typeof name>;
export type Row = z.infer<typeof row>;
type Shape = [group: number, closed: 0 | 1, ...rings: number[][]];
export type Called = [row: number, name: string, line: number[]];
export interface Square {
  shapes: Shape[];
  names: Called[];
}
export const { rows, groups, split } = z
  .object({ rows: z.array(row), groups: z.array(numbers), split: z.array(z.string()) })
  .parse(made);
