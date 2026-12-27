import { z } from "zod";

const tone = z.string().regex(/^#[0-9a-f]{6}$/),
  share = z.number().min(0).max(1);
const MADE = ["brick", "stone", "block", "boards", "plaster", "metal", "concrete"] as const;

/** The windows of one or more storeys. Widths are shares of a bay, heights shares of the storey, as read off the picture. */
const storey = z.strictObject({
  n: z.int().min(1).default(1),
  tall: z.number().positive().default(1),
  each: z.number().positive().optional(),
  shape: z.enum(["flat", "low", "round", "point", "none"]).default("flat"),
  lights: z.int().min(1).max(8).default(1),
  w: share.default(0.44),
  h: share.default(0.6),
  up: share.default(0.2),
  bars: z.tuple([z.int().min(1), z.int().min(1)]).default([1, 2]),
  hood: z.enum(["none", "lintel", "arch", "ogee", "cap"]).default("none"),
  key: z.boolean().default(false),
  sill: z.boolean().default(true),
  out: z.number().min(0).max(2).default(0),
  shutters: tone.optional(),
  panel: tone.optional(),
  awning: tone.optional(),
  balcony: tone.optional(),
  wall: tone.optional(),
  trim: tone.optional(),
});
/** One thing on the ground floor. Its width is a weight against its neighbours. */
const unit = z.strictObject({
  kind: z.enum(["shop", "door", "arch", "window", "wall", "gate"]),
  wide: z.number().positive().default(1),
  n: z.int().min(1).default(1),
  tone: tone.optional(),
  sign: tone.optional(),
  awning: tone.optional(),
  /** `wood`: closed wooden doors under the round of an arch. */ door: z
    .enum(["none", "left", "middle", "right", "wood"])
    .default("none"),
  /** A gate this high is a door for vehicles, in panels with a row of panes. */ tall: z.number().positive().optional(),
});
/** A bay window over the storeys `from` to `to`, the ground floor being 0. `at` is its middle as a share of the front, `cut` how much its side walls lean: 0 is a box. */
const bay = z.strictObject({
  at: share,
  wide: z.number().min(1.4).max(6).default(2.8),
  out: z.number().min(0.3).max(1.6).default(0.8),
  cut: share.default(0.7),
  from: z.int().min(0).default(0),
  to: z.int().min(0).default(1),
  wall: tone.optional(),
  made: z.enum(MADE).optional(),
  trim: tone.optional(),
  top: z.enum(["flat", "hip", "gable"]).default("flat"),
  lights: z.int().min(1).max(4).default(2),
  up: share.default(0.24),
  h: share.default(0.6),
  bars: z.tuple([z.int().min(1), z.int().min(1)]).default([1, 2]),
});
/** An iron fire escape with its middle at the share `at` of the front, from the storey `from` up to `to`, the first floor being 1. */
const escape = z.strictObject({
  at: share.default(0.5),
  wide: z.number().min(2).max(8).default(3.6),
  from: z.int().min(1).default(1),
  to: z.int().min(1).default(9),
  tone: tone.default("#2b2a2a"),
});
/** One front, or the stretch `span` of it when one house number holds several houses. `on` is the number of the picture. `ground.sign` is one board across all shops, `swags` a band of garlands under the cornice, `porch` posts and decks before the lowest `up` storeys. */
export const face = z.strictObject({
  on: z.int().optional(),
  span: z.tuple([share, share]).default([0, 1]),
  each: z.number().positive().default(2.6),
  wall: z.strictObject({ made: z.enum(MADE), tone }),
  trim: tone,
  frame: tone,
  ground: z
    .strictObject({
      tall: z.number().min(1).max(12).default(4.2),
      wall: tone.optional(),
      units: z.array(unit).default([]),
      sign: tone.optional(),
    })
    .prefault({}),
  floors: z.array(storey).default([]),
  top: z.number().min(0).default(0.5),
  band: z.boolean().default(false),
  piers: z
    .strictObject({ each: z.int().min(1), wide: z.number().positive().default(0.5), tone: tone.optional() })
    .optional(),
  quoins: tone.optional(),
  cornice: z
    .strictObject({
      tall: z.number().positive().default(0.7),
      deep: z.number().positive().default(0.5),
      tone: tone.optional(),
      on: z.enum(["none", "brackets", "dentils", "both"]).default("none"),
      rise: z.number().min(0).default(0),
    })
    .optional(),
  swags: z.strictObject({ tall: z.number().positive(), each: z.number().positive().default(2), tone }).optional(),
  bays: z.array(bay).max(4).optional(),
  escape: escape.optional(),
  /** From before there were electric meters and vents. */ aged: z.boolean().optional(),
  porch: z
    .strictObject({
      tone,
      span: z.tuple([share, share]).default([0, 1]),
      deep: z.number().min(0.8).max(3.5).default(1.8),
      /** Without posts it is a small roof over the door. */ posts: z.boolean().default(true),
      up: z.int().min(1).max(3).default(1),
      roof: tone.default("#4a4744"),
    })
    .optional(),
});
const roof = z.strictObject({
  form: z.enum(["flat", "mansard", "gable", "hip"]).default("flat"),
  /** A gable shows its triangle to the pictured street ("across") or runs along it. */ ridge: z
    .enum(["across", "along"])
    .default("along"),
  tone: tone.default("#4a4744"),
  tall: z.number().min(0).default(0),
  dormers: z
    .strictObject({
      shape: z.enum(["round", "arch", "gable", "flat"]),
      each: z.number().positive(),
      tone: tone.optional(),
    })
    .optional(),
});
const picture = z.strictObject({
  on: z.int(),
  file: z.string(),
  credit: z.string(),
  line: z.tuple([z.number(), z.number(), z.number(), z.number()]),
});
export const row = z.strictObject({
  own: z.int(),
  name: z.string().optional(),
  sure: share,
  faces: z.array(face).min(1),
  roof: roof.prefault({}),
  pictures: z.array(picture).min(1),
});
export const rows = z.array(row);
/** Below this the picture showed too little to build from. */
export const SURE = 0.4;
export type Row = z.infer<typeof row>;
export type Face = z.infer<typeof face>;
export type Storey = z.infer<typeof storey>;
export type Unit = z.infer<typeof unit>;
