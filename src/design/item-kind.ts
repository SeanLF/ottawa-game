import { z } from "zod";

const number = z.number(),
  positive = number.positive(),
  fraction = number.min(0).max(1),
  text = z.string().min(1);
export const shapeName = text;
export const month = z.int().min(1).max(12);
export const colour = z.string().regex(/^#[\da-f]{6}$/i);
export const piece = z.tuple([
  shapeName,
  number.optional(),
  number.optional(),
  number.optional(),
  number.optional(),
  z.int().nonnegative().optional(),
]);
export const itemKind = z.strictObject({
  name: text,
  city: z.literal([0, 1, 2]),
  looks: z.array(z.strictObject({ share: positive.optional(), parts: z.array(piece) })).min(1),
  size: z.tuple([positive, positive]).optional(),
  solid: z.array(z.tuple([number, number, positive])),
  see: positive,
  near: number.nonnegative(),
  months: z.tuple([month, month]).optional(),
  glow: z.tuple([number, positive, number.nonnegative(), colour]).optional(),
  words: z.array(text).min(1).optional(),
  rest: fraction.optional(),
  low: z.boolean().optional(),
  old: z.boolean().optional(),
  tints: z
    .array(z.union([colour, z.array(colour).min(1)]))
    .min(1)
    .optional(),
  wear: z.tuple([fraction, fraction]).optional(),
});

export type Kind = z.infer<typeof itemKind>;

export const kindReaches = ({ near, see }: Pick<Kind, "near" | "see">): boolean => near <= see;
export const itemKinds = z.array(itemKind.refine(kindReaches, { path: ["near"], message: "near exceeds see" }));
