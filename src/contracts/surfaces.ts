import { z } from "zod";
import rawLies from "./lies.json" with { type: "json" };
import rawSurfaces from "./surfaces.json" with { type: "json" };

export type Lies = keyof typeof rawLies;
const lieNames = Object.keys(rawLies) as [Lies, ...Lies[]],
  weatherKind = z.enum(lieNames),
  unit = z.number().min(0).max(1),
  range = z.tuple([unit, unit]).refine(([a, b]) => a < b),
  wheels = z.strictObject({
    dry: unit,
    wet: unit,
    snow: unit,
    ice: unit,
    steers: z.number().positive(),
    floats: z
      .strictObject({ from: z.number().nonnegative(), full: z.number().positive(), hold: unit })
      .refine(({ from, full }) => from < full),
  }),
  feet = z
    .strictObject({ low: unit, high: unit, from: z.number(), to: z.number() })
    .refine(({ from, to }) => from < to),
  lie = z.strictObject({
    snow: z.number().nonnegative(),
    source: z.enum(["none", "fresh", "season", "now", "baked", "calendar"]),
    wet: z.enum(["none", "rings", "pools", "submerged", "sheen"]),
    freeze: z.enum(["none", "glaze", "season", "formed"]),
    swept: z.boolean(),
    wheels: z.union([wheels, z.literal("road"), z.null()]),
    feet: feet.nullable(),
    ramp: range.optional(),
    frost: range.optional(),
    freezeAt: unit.optional(),
    appearAt: unit.optional(),
    fade: range.optional(),
    evergreen: unit.optional(),
    hard: unit.optional(),
    wood: unit.optional(),
    dark: unit.optional(),
    rough: unit.optional(),
    shine: unit.optional(),
    dryRough: unit.optional(),
    frozenRough: unit.optional(),
    season: z.enum(["spring", "summer", "autumn", "winter"]).optional(),
    grain: unit.optional(),
    shade: unit.optional(),
  });
const lies = z.record(weatherKind, lie).parse(rawLies);
export const lieOf = <K extends Lies>(name: K): (typeof rawLies)[K] => lies[name] as (typeof rawLies)[K];

export const surface = z
  .strictObject({
    rough: unit,
    metal: unit.optional(),
    coat: unit.optional(),
    worn: z.boolean().optional(),
    scan: z.enum(["brick", "stone", "concrete", "wood"]).optional(),
    weather: weatherKind,
    why: z.string().min(1).optional(),
    glow: z
      .string()
      .regex(/^#[\da-f]{6}$/i)
      .optional(),
  })
  .superRefine((row, ctx) => {
    if (row.metal !== undefined && row.metal !== 0 && row.metal !== 1 && !row.why)
      ctx.addIssue({ code: "custom", path: ["metal"], message: "metal is 0 or 1 unless why says why" });
  });
type Row = z.infer<typeof surface>;
const surfaces: Record<keyof typeof rawSurfaces, Row> = z.record(z.string(), surface).parse(rawSurfaces);
export type Look = keyof typeof rawSurfaces;
export const surfaceNames = Object.keys(rawSurfaces) as [Look, ...Look[]];
export const rowOf = (look: Look): Row => surfaces[look];

export const wheelGripOf = (kind: Lies): z.infer<typeof wheels> | null => {
  const grip = lies[kind].wheels;
  return grip === "road" ? lieOf("road").wheels : grip;
};

export const grassFieldCover = (season: number): number => season * lieOf("grass-field").snow;

const rinkPhase = z.enum(["early", "late"]);
export const rinkFrost = (phase: unknown): number =>
  lieOf(rinkPhase.parse(phase) === "early" ? "frost" : "ice").freezeAt;
export const iceForms = (snow: number): boolean => snow >= lieOf("frost").freezeAt;
export const openIce = (snow: number): boolean => snow >= lieOf("ice").freezeAt;

export const skiSnow = (snow: number): boolean => snow >= lieOf("piste").ramp[0];
