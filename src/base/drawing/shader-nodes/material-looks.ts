import { z } from "zod";
import table from "./material-looks.json" with { type: "json" };

const part = z.number().nonnegative(),
  colour = z.tuple([part, part, part]);
export const look = z.strictObject({
  block: z.enum(["billboard", "patch", "beam"]),
  mask: z.enum(["soft", "cloud", "dot", "ring", "flame", "pool"]),
  blend: z.enum(["over", "add", "multiply"]),
  day: colour,
  night: colour,
  opacity: z.number().min(0).max(1),
  least: z.number().nonnegative(),
  order: z.number().int(),
});
export type Look = z.infer<typeof look>;
export type Name = keyof typeof table;
const looks = z.record(z.string(), look).parse(table);
export const lookOf = (name: Name, block: Look["block"]): Look => {
  const row = looks[name];
  if (row.block !== block) throw new Error(`the look ${name} is a ${row.block}, not a ${block}`);
  return row;
};
