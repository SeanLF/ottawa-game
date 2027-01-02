import { z } from "zod";
import { leafNames } from "./leaf-looks.ts";
import raw from "./material-looks.json" with { type: "json" };
import type { Pattern } from "./paving.ts";
import patterns from "./paving-patterns.json" with { type: "json" };

const coat = z.enum([
  "brick",
  "ashlar",
  "rubble",
  "render",
  "boards",
  "slate",
  "seam",
  "copper",
  "paint",
  "glass",
  "lit",
  "shop",
  "glow",
]);
export type NordicCoat = z.infer<typeof coat>;
const basic = z.strictObject({
  kind: z.enum([
    "ground",
    "brick",
    "roof",
    "thing",
    "placed",
    "bark",
    "shrub",
    "glow",
    "water",
    "sign",
    "flag",
    "cover",
    "none",
  ]),
});
const schema = z.discriminatedUnion("kind", [
  basic,
  z.strictObject({ kind: z.literal("leaf"), look: z.enum(leafNames).optional() }),
  z.strictObject({ kind: z.literal("road"), road: z.enum(["deck", "lane", "track"]) }),
  z.strictObject({ kind: z.literal("paving"), pattern: z.enum(Object.keys(patterns) as [Pattern, ...Pattern[]]) }),
  z.strictObject({ kind: z.literal("house"), coat, wide: z.number().positive().optional() }),
  z.strictObject({ kind: z.literal("piece"), side: z.enum(["front", "double"]) }),
  z.strictObject({ kind: z.literal("masonry"), shore: z.boolean() }),
  z.strictObject({ kind: z.literal("blade"), height: z.number().positive() }),
  z.strictObject({
    kind: z.literal("glass"),
    clear: z.boolean(),
    lit: z.enum(["never", "office", "room"]).default("never"),
  }),
  z.strictObject({ kind: z.literal("fountain"), part: z.enum(["stone", "water", "falls"]) }),
  z.strictObject({ kind: z.literal("line"), bridge: z.boolean() }),
]);
type Look = z.infer<typeof schema>;
type Options = Exclude<Look, z.infer<typeof basic>>;
export type MaterialKind = Look["kind"];
export type MaterialName = keyof typeof raw;
const looks = new Map(Object.entries(z.record(z.string(), schema).parse(raw)));
export const materialLook = (name: string): Look | undefined => looks.get(name);
export const optionsOf = <K extends Options["kind"]>(name: string, kind: K): Extract<Options, { kind: K }> => {
  const row = materialLook(name);
  if (row?.kind !== kind) throw new Error(`Material ${name} has no ${kind} options`);
  return row as Extract<Options, { kind: K }>;
};

export interface MaterialLook {
  readonly materialLook: MaterialName;
}
export const checkedLook = (name: unknown): MaterialName => {
  if (typeof name !== "string" || !looks.has(name)) throw new Error(`Unknown material look: ${String(name)}`);
  return name as MaterialName;
};
export const identified = (name: MaterialName): MaterialLook => ({ materialLook: checkedLook(name) });

export const familyPrefixes = {
  paving: "paving ",
  nordic: "nordic ",
  placed: "placed ",
  leaf: "leaf-",
  wood: "wood-",
  shrub: "shrub ",
  fountain: "fountain ",
  low: "low-",
} as const;
type Family = keyof typeof familyPrefixes;
type Tail<T, P extends string> = T extends `${P}${infer V}` ? V : never;
export type Variant<F extends Family> =
  Tail<MaterialName, (typeof familyPrefixes)[F]> | (F extends "shrub" ? "all" | "shade" : never);
export const family = <F extends Family>(group: F, variant: Variant<NoInfer<F>>): MaterialName => {
  const name =
    group === "shrub" && variant === "all"
      ? "shrub"
      : group === "shrub" && variant === "shade"
        ? "shrub-shade"
        : `${familyPrefixes[group]}${variant}`;
  return checkedLook(name);
};
