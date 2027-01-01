import { z } from "zod";
import { month, shapeName } from "../design/item-kind.ts";

const number = z.number(),
  positive = number.positive(),
  optional = number.optional(),
  count = z.int().nonnegative(),
  heat = z.enum(["fire", "steam", "smoke", "lamp"]);
const model = z.strictObject({
  parts: z.array(z.tuple([shapeName, optional, optional, optional, optional, positive.optional()])).optional(),
  made: z.boolean().optional(),
  goods: z.string().min(1).optional(),
  dry: number.nonnegative().optional(),
  skip: z.array(z.string()).optional(),
  sizes: z.strictObject({ close: count, near: count, far: count }),
  wide: positive.optional(),
  long: z.tuple([positive, positive]).optional(),
  solid: z.array(z.tuple([number, number, positive])).optional(),
  wet: z.boolean().optional(),
  unlit: z.boolean().optional(),
  cold: z
    .strictObject({
      months: z.array(month).min(1).optional(),
      snow: number.nonnegative().optional(),
      as: z.array(shapeName.nullable()).min(1),
    })
    .optional(),
  hearth: z.array(z.tuple([heat, number, number, number, positive])).optional(),
});

export const placedModels = z.record(shapeName, model);
export type Model = z.infer<typeof model>;
export type Heat = z.infer<typeof heat>;
