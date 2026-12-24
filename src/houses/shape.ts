import { z } from "zod";

const tone = z.string().regex(/^#[0-9a-f]{6}$/), share = z.number().min(0).max(1);
export const MADE = ["brick", "stone", "block", "boards", "plaster", "metal", "concrete"] as const;

/** The windows of one or more storeys. Widths are shares of a bay, heights shares of the storey, as read off the picture. */
const storey = z.strictObject({
  n: z.int().min(1).default(1), tall: z.number().positive().default(1), each: z.number().positive().optional(),
  shape: z.enum(["flat", "low", "round", "point", "none"]).default("flat"), lights: z.int().min(1).max(8).default(1),
  w: share.default(0.44), h: share.default(0.6), up: share.default(0.2), bars: z.tuple([z.int().min(1), z.int().min(1)]).default([1, 2]),
  hood: z.enum(["none", "lintel", "arch", "ogee", "cap"]).default("none"), key: z.boolean().default(false), sill: z.boolean().default(true),
  out: z.number().min(0).max(2).default(0), shutters: tone.optional(), panel: tone.optional(), awning: tone.optional(), balcony: tone.optional(), wall: tone.optional(), trim: tone.optional(),
});
/** One thing on the ground floor. Its width is a weight against its neighbours. */
const unit = z.strictObject({
  kind: z.enum(["shop", "door", "arch", "window", "wall", "gate"]), wide: z.number().positive().default(1), n: z.int().min(1).default(1),
  tone: tone.optional(), sign: tone.optional(), awning: tone.optional(), door: z.enum(["none", "left", "middle", "right"]).default("none"),
});
/** One front, or the stretch `span` of it when one house number holds several houses. `on` is the number of the picture. */
export const face = z.strictObject({
  on: z.int().optional(), span: z.tuple([share, share]).default([0, 1]), each: z.number().positive().default(2.6),
  wall: z.strictObject({ made: z.enum(MADE), tone }), trim: tone, frame: tone,
  ground: z.strictObject({ tall: z.number().min(2).max(12).default(4.2), wall: tone.optional(), units: z.array(unit).default([]) }).prefault({}),
  floors: z.array(storey).default([]), top: z.number().min(0).default(0.5), band: z.boolean().default(false),
  piers: z.strictObject({ each: z.int().min(1), wide: z.number().positive().default(0.5), tone: tone.optional() }).optional(), quoins: tone.optional(),
  cornice: z.strictObject({ tall: z.number().positive().default(0.7), deep: z.number().positive().default(0.5), tone: tone.optional(), on: z.enum(["none", "brackets", "dentils", "both"]).default("none"), rise: z.number().min(0).default(0) }).optional(),
});
const roof = z.strictObject({
  form: z.enum(["flat", "mansard", "gable", "hip"]).default("flat"), tone: tone.default("#4a4744"), tall: z.number().min(0).default(0),
  dormers: z.strictObject({ shape: z.enum(["round", "arch", "gable", "flat"]), each: z.number().positive(), tone: tone.optional() }).optional(),
});
const picture = z.strictObject({ on: z.int(), file: z.string(), credit: z.string(), line: z.tuple([z.number(), z.number(), z.number(), z.number()]) });
export const row = z.strictObject({ own: z.int(), name: z.string().optional(), sure: share, faces: z.array(face).min(1), roof: roof.prefault({}), pictures: z.array(picture).min(1) });
export const rows = z.array(row);
export type Row = z.infer<typeof row>;
export type Face = z.infer<typeof face>;
export type Storey = z.infer<typeof storey>;
export type Unit = z.infer<typeof unit>;
