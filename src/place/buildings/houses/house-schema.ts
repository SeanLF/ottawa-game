import { z } from "zod";
import { outline } from "../../../base/design/gable-outlines.ts";

const tone = z.string().regex(/^#[0-9a-f]{6}$/);
const share = z.number().min(0).max(1);
const MADE = ["brick", "stone", "block", "boards", "plaster", "metal", "concrete"] as const;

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
const unit = z.strictObject({
  kind: z.enum(["shop", "door", "arch", "window", "wall", "gate"]),
  wide: z.number().positive().default(1),
  n: z.int().min(1).default(1),
  tone: tone.optional(),
  sign: tone.optional(),
  awning: tone.optional(),
  door: z.enum(["none", "left", "middle", "right", "wood"]).default("none"),
  tall: z.number().positive().optional(),
});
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
const escape = z.strictObject({
  at: share.default(0.5),
  wide: z.number().min(2).max(8).default(3.6),
  from: z.int().min(1).default(1),
  to: z.int().min(1).default(9),
  tone: tone.default("#2b2a2a"),
});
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
  aged: z.boolean().optional(),
  porch: z
    .strictObject({
      tone,
      span: z.tuple([share, share]).default([0, 1]),
      deep: z.number().min(0.8).max(3.5).default(1.8),
      posts: z.boolean().default(true),
      up: z.int().min(1).max(3).default(1),
      rail: z.boolean().optional(),
      roof: tone.default("#4a4744"),
    })
    .optional(),
});
const gableForm = {
  rise: z.number().positive(),
  panes: z.strictObject({
    n: z.int().min(0),
    half: z.number().positive(),
    each: z.number().min(0),
    foot: share,
    tall: share,
  }),
};
const roof = z.strictObject({
  form: z.enum(["flat", "mansard", "gable", "hip"]).default("flat"),
  ridge: z.enum(["across", "along"]).default("along"),
  tone: tone.default("#4a4744"),
  tall: z.number().min(0).default(0),
  chimney: z.boolean().optional(),
  gables: z
    .strictObject({
      line: z.array(z.tuple([share, share])).min(2),
      ...gableForm,
      at: z.array(share).min(1).max(3),
      wide: share,
    })
    .optional(),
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
const range = z.tuple([z.number(), z.number()]),
  tones = z.array(tone).min(1);
const kind = z.strictObject({
  id: z.string(),
  says: z.string(),
  source: z.array(z.string()).min(1),
  share: z.record(z.string(), z.number().positive()),
  top: range,
  wide: range,
  corners: z.int(),
  least: z.int().min(0),
  walls: tones,
  roofs: tones,
  porches: tones.optional(),
  face,
  roof: roof.extend({
    gables: z.strictObject({ shape: z.string(), at: z.array(share).min(1).max(3), wide: share }).optional(),
  }),
});
export const kindTable = z.strictObject({
  why: z.string(),
  else: z.string(),
  places: z.array(z.strictObject({ name: z.string(), at: range, reach: z.number(), mix: z.string() })),
  gables: z
    .record(z.string(), z.strictObject(gableForm))
    .transform((gables) =>
      Object.fromEntries(Object.entries(gables).map(([name, one]) => [name, { ...one, line: outline(name, 1, 1) }])),
    ),
  kinds: z.array(kind).min(1),
});
export type Kind = z.infer<typeof kind>;
export type Kinds = z.infer<typeof kindTable>;
export const SURE = 0.4;
export type Row = z.infer<typeof row>;
export type Face = z.infer<typeof face>;
export type Storey = z.infer<typeof storey>;
export type Unit = z.infer<typeof unit>;
