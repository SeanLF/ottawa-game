import { z } from "zod";
import sorts from "../contracts/sorts.json" with { type: "json" };

export const sortName = z.enum(sorts as [string, ...string[]]);

const number = z.number(),
  positive = number.positive(),
  fraction = number.min(0).max(1),
  text = z.string().min(1);
export const shapeName = text;
export const month = z.int().min(1).max(12);
export const colour = z.string().regex(/^#[\da-f]{6}$/i);
const direction = z.tuple([number, number, number]);
const head = z.strictObject({ at: z.tuple([number, number, number]), toward: direction.optional() });
const emitter = {
  lumens: number.nonnegative(),
  at: z.tuple([number, number, number]),
  long: positive.optional(),
  aim: z.literal("down").optional(),
  heads: z.array(head).min(1).optional(),
};
export const light = z.union([
  z.strictObject({ ...emitter, kelvin: number.min(1000).max(40000) }),
  z.strictObject({ ...emitter, colour }),
]);
const packedLight = z.strictObject({
  colour,
  strength: number.nonnegative(),
  reach: positive,
  at: emitter.at,
  aim: emitter.aim,
  heads: emitter.heads,
});
export type Light = z.infer<typeof light>;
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
  sort: sortName.optional(),
  city: z.literal([0, 1, 2]),
  looks: z.array(z.strictObject({ share: positive.optional(), parts: z.array(piece) })).min(1),
  size: z.tuple([positive, positive]).optional(),
  see: positive,
  near: number.nonnegative(),
  months: z.tuple([month, month]).optional(),
  glow: z.tuple([number, positive, number.nonnegative(), colour]).optional(),
  light: z.union([light, packedLight]).optional(),
  words: z.array(text).min(1).optional(),
  rest: fraction.optional(),
  low: z.boolean().optional(),
  old: z.boolean().optional(),
  tints: z
    .array(z.union([colour, z.array(colour).min(1)]))
    .min(1)
    .optional(),
  wear: z.tuple([fraction, fraction]).optional(),
  family: text.optional(),
  variant: text.optional(),
});

export type Kind = z.infer<typeof itemKind>;
const kindPart = itemKind.loose().partial();
const kindPlace = kindPart.extend({ name: text, variant: text, city: itemKind.shape.city }),
  kindFamily = kindPart.extend({ rows: z.array(kindPlace).min(1) }),
  kindRef = z.strictObject({ family: text, variant: text });
export const kindsTable = z.strictObject({
  families: z.record(text, kindFamily),
  order: z.array(z.union([kindPart.extend({ name: text }), kindRef])),
});
type KindsTable = z.infer<typeof kindsTable>;

export const kindReaches = ({ near, see }: Pick<Kind, "near" | "see">): boolean => near <= see;
const feet = z.array(z.tuple([number, number, positive])),
  packedKind = itemKind.extend({ solid: feet.optional() });
export const itemKinds = z.array(packedKind.refine(kindReaches, { path: ["near"], message: "near exceeds see" }));
const tableKinds = z.array(itemKind.loose().refine(kindReaches, { path: ["near"], message: "near exceeds see" }));

export const expandKinds = (input: unknown): Kind[] => {
  kindsTable.parse(input);
  const { families, order } = input as KindsTable,
    places = new Map<string, Record<string, unknown>>();
  for (const [family, { rows, ...shared }] of Object.entries(families)) {
    for (const { variant, ...place } of rows) {
      places.set(`${family}\u0000${variant}`, { ...shared, ...place });
    }
  }
  const rows = order.map((entry) => {
    if ("name" in entry) return { ...entry };
    const row = places.get(`${entry.family}\u0000${entry.variant}`);
    if (!row) throw new Error(`no place for ${entry.family} ${entry.variant}`);
    return row;
  });
  tableKinds.parse(rows);
  return rows as Kind[];
};
