import { z } from "zod";
import raw from "./surfaces.json" with { type: "json" };

export const PICTURES = ["stone", "marble", "carpet", "pile", "wood", "vault"] as const;
export const SHARED = ["wood", "metal", "cloth", "stone", "painted"] as const;
const unit = z.number().min(0).max(1);
const row = z
  .strictObject({
    picture: z.enum(PICTURES).optional(),
    shared: z.enum(SHARED).optional(),
    none: z.literal(true).optional(),
    size: z.number().positive(),
    rough: unit,
    metal: unit,
    strength: unit,
  })
  .refine((one) => [one.picture, one.shared, one.none].filter((v) => v !== undefined).length === 1);
export type SurfaceRow = z.infer<typeof row>;
export const ROLES = [
  "stone",
  "vault",
  "trim",
  "marble",
  "carpet",
  "wood",
  "metal",
  "cloth",
  "moss",
  "ruby",
  "paint",
  "glow",
  "glass",
  "frost",
] as const;
export type Role = (typeof ROLES)[number];
const table = z.record(z.enum(ROLES), row).parse(raw as Record<string, SurfaceRow>);
export const surfaceRow = (role: Role): SurfaceRow => table[role];
