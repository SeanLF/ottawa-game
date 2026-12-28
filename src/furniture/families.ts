import { z } from "zod";
import raw from "./families.json" with { type: "json" };

const colour = z.string().regex(/^#[\da-f]{6}$/i),
  triplet = z.tuple([colour, colour, colour]),
  pair = z.tuple([colour, colour]),
  positive = z.number().positive(),
  hutFamily = z.strictObject({
    shape: z.literal("hut"),
    shared: z.strictObject({ deep: positive, trim: colour, wood: pair }),
    variants: z.record(
      z.string(),
      z.strictObject({
        wide: positive,
        wall: triplet,
        roof: triplet,
        shade: pair,
        serve: z.enum(["fryer", "icecream"]),
      }),
    ),
  }),
  planterFamily = z.strictObject({
    shape: z.literal("planter"),
    shared: z.strictObject({ wide: positive, deep: positive, high: positive }),
    variants: z.record(
      z.string(),
      z.strictObject({
        kind: z.enum(["lime", "plum", "rust", "fir"]),
        wide: positive.optional(),
        deep: positive.optional(),
        high: positive.optional(),
      }),
    ),
  });
export const family = z.discriminatedUnion("shape", [hutFamily, planterFamily]);
type Family = z.infer<typeof family>;
export type HutFamily = Extract<Family, { shape: "hut" }>;
export type HutSettings = HutFamily["shared"] & HutFamily["variants"][string];
export interface PlanterSettings {
  wide: number;
  deep: number;
  high: number;
  kind: "lime" | "plum" | "rust" | "fir";
}
export const families: Record<string, Family> = z.record(z.string(), family).parse(raw);
const find = (name: string): [string, Family] | null => {
  for (const [key, shape] of Object.entries(families)) if (name in shape.variants) return [key, shape];
  return null;
};
export const familyOf = (name: string): string | null => find(name)?.[0] ?? null;
export const settingsOf = (name: string): (HutSettings | PlanterSettings) | null => {
  const found = find(name);
  if (!found) return null;
  const shape = found[1];
  if (shape.shape === "hut") return { ...shape.shared, ...shape.variants[name] };
  const variant = shape.variants[name];
  return {
    kind: variant.kind,
    wide: variant.wide ?? shape.shared.wide,
    deep: variant.deep ?? shape.shared.deep,
    high: variant.high ?? shape.shared.high,
  };
};
