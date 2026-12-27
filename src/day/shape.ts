import { z } from "zod";
import rows from "./day.json" with { type: "json" };

export const USES = ["work", "home", "food", "night", "shop", "school", "sight", "stay"] as const;
export type Use = (typeof USES)[number];
const share = z.number().min(0).max(1),
  hours = z.array(z.number().min(0).max(130)).length(24),
  curve = z.object({ work: hours, rest: hours });
const open = z
  .tuple([z.number().min(0).max(24), z.number().min(0).max(30)])
  .refine(([a, b]) => b > a, "closes before it opens")
  .optional();
const fixed = z.strictObject({ name: z.string(), month: z.int().min(1).max(12), day: z.int().min(1).max(31) }),
  nth = z.strictObject({
    name: z.string(),
    month: z.int().min(1).max(12),
    weekday: z.int().min(0).max(6),
    nth: z.int().min(1).max(5),
  });
const before = z.strictObject({
    name: z.string(),
    month: z.int().min(1).max(12),
    weekday: z.int().min(0).max(6),
    before: z.int().min(8).max(31),
  }),
  easter = z.strictObject({ name: z.string(), easter: z.int().min(-50).max(60) });
const dated = z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]);
const shape = z.strictObject({
  people: z.record(z.enum(USES), curve),
  /** Which use lives by the night, and how lively each evening of the week is, Sunday first. The hours before `until` belong to the evening before; `pull` counts how much longer people stay than in a shop. */
  nights: z.strictObject({
    of: z.enum(USES),
    until: z.number().min(0).max(12),
    from: z.number().min(12).max(24),
    week: z.array(share).length(7),
    pull: z.number().min(0.5).max(5),
  }),
  feast: z.record(z.enum(USES), share),
  idle: z.partialRecord(z.enum(USES), share),
  /** How much of the traffic only passes through and does not care what stands beside the street. */
  through: z.object({ cars: share, bikes: share }),
  rest: z.object({ cars: hours, bikes: hours }),
  floor: share,
  /** When school buses drive on a school day, and their share among the kinds of cars in traffic.json. */
  bus: z.strictObject({
    hours: z.array(z.tuple([z.number().min(0).max(24), z.number().min(0).max(24)])),
    share: z.number().min(0).max(5),
  }),
  /** The universities: how full they are by the hour on a day of lectures, as many times the best ordinary hour of their paths (`usual`, and `rush` in the `before` hours ahead of every start of a lecture), which share of the people are students, the terms, the reading weeks by their Monday, and the outline of each ground as x, y, x, y. */
  campus: z.strictObject({
    hours,
    usual: z.number().min(0).max(5),
    rush: z.number().min(0).max(5),
    change: z.strictObject({
      from: z.number().min(0).max(24),
      to: z.number().min(0).max(24),
      every: z.number().min(0.25).max(3),
      before: z.number().min(0).max(0.5),
    }),
    students: z.strictObject({ term: share, rest: share }),
    terms: z.array(z.strictObject({ name: z.string(), from: dated, to: dated })),
    breaks: z.array(nth),
    grounds: z.array(
      z.strictObject({
        name: z.string(),
        ring: z
          .array(z.number())
          .min(6)
          .refine((r) => r.length % 2 === 0, "an outline is x, y, x, y"),
      }),
    ),
  }),
  holidays: z.array(z.union([fixed, nth, before, easter])),
  eves: z.array(
    z.strictObject({ month: z.int().min(1).max(12), day: z.int().min(1).max(31), shut: z.number().min(12).max(24) }),
  ),
  rooms: z.array(
    z.strictObject({
      room: z.int().min(1).max(11),
      name: z.string(),
      work: open,
      saturday: open,
      sunday: open,
      feast: open,
      late: z.number().min(20).max(30).optional(),
    }),
  ),
  lit: z.object({ offices: curve, homes: curve }),
});
export type Table = z.infer<typeof shape>;
export const table: Table = shape.parse(rows);
/** The grid of src/day/uses.py: visits a day per use, for every square of `cell` metres that is more than homes. */
export const grid = z.object({
  cell: z.number().positive(),
  uses: z.tuple(USES.map((u) => z.literal(u)) as unknown as [z.ZodLiteral<Use>]).rest(z.enum(USES)),
  cells: z.array(z.array(z.int()).length(USES.length + 2)),
  schools: z.array(z.tuple([z.string(), z.number(), z.number(), z.number(), z.number()])),
});
export type Grid = z.infer<typeof grid>;
