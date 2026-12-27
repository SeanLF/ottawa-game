import { among } from "../cities/city.ts";
import { z } from "zod";
import raw from "./kinds.json" with { type: "json" };

const share = z.number().min(0).max(1),
  clock = z.number().min(0).max(24),
  DAYS = ["work", "saturday", "sunday", "feast"] as const;
/** Where and when each kind of people is met. `of` names its rows in habits.json: who walks beside whom, how fast, and what they carry and do. */
export const table = z
  .strictObject({
    /** The outline of each place as x, y, x, y. */
    places: z.record(
      z.string(),
      z
        .array(z.number())
        .min(6)
        .refine((r) => r.length % 2 === 0, "an outline is x, y, x, y"),
    ),
    kinds: z.array(
      z.strictObject({
        of: z.string(),
        at: z.array(z.string()).min(1),
        /** January to December, as a share of the best month. */ months: z.array(share).length(12).optional(),
        days: z.array(z.enum(DAYS)).min(1).optional(),
        /** From, to, and which share of the parties here they are then. */ hours: z
          .array(z.tuple([clock, clock, share]))
          .min(1),
        /** The evenings, Sunday 0: the hours before `DAWN` belong to the evening before. */ evenings: z
          .array(z.number().int().min(0).max(6))
          .min(1)
          .optional(),
        /** Only in these versions of the city. */ in: z.array(z.string()).min(1).optional(),
        /** They were there in the 1890s too. */ past: z.boolean().optional(),
        /** How many times the usual best hour of its paths the place draws in its best month because of them, as a campus does; without it the houses around decide. */ draws:
          z.number().min(0).max(5).optional(),
        /** The share of them who stay in one place; without it as many as of anybody. */ stands: share.optional(),
        /** It never draws more than this, whatever the month: from 1 on every place has as many people as there may be, and the step of the crowd costs over a millisecond. */ most: share.optional(),
      }),
    ),
  })
  .parse(raw);
export interface When {
  month: number;
  hour: number;
  kind: (typeof DAYS)[number];
  past: boolean /** The weekday whose evening it is. */;
  evening?: number;
  style?: string;
}
/** Until then the night belongs to the evening before. */
const DAWN = 6;
export const eveningOf = (weekday: number, hour: number): number => (hour < DAWN ? (weekday + 6) % 7 : weekday);
/** Whether a spot lies inside an outline. */
export const within = (ring: readonly number[], x: number, y: number): boolean => {
  let odd = false;
  for (let k = 0, q = ring.length - 2; k < ring.length; q = k, k += 2)
    if (
      ring[k + 1] > y !== ring[q + 1] > y &&
      x < ((ring[q] - ring[k]) * (y - ring[k + 1])) / (ring[q + 1] - ring[k + 1]) + ring[k]
    )
      odd = !odd;
  return odd;
};
type Kind = (typeof table.kinds)[number];
/** Which share of the parties at this spot this kind is now; 0 when it is not there. */
const shareOf = (
  k: Kind,
  x: number,
  y: number,
  { month, hour, kind, past, evening = 3, style = "today" }: When,
): number => {
  const now = k.hours.find(([from, to]) => hour >= from && hour < to);
  return !now ||
    (past && !k.past) ||
    (k.days && !k.days.includes(kind)) ||
    (k.evenings && !k.evenings.includes(evening)) ||
    (k.in && !among(k.in, style)) ||
    !k.at.some((name) => within(table.places[name], x, y))
    ? 0
    : now[2] * (k.months?.[month - 1] ?? 1);
};
/** How many people come to this spot for what is there, whatever houses stand around. */
export const drawsAt = (x: number, y: number, when: When): number => {
  let most = 0;
  for (const k of table.kinds)
    if (k.draws && shareOf(k, x, y, when))
      most = Math.max(most, Math.min(k.most ?? Infinity, k.draws * (k.months?.[when.month - 1] ?? 1)));
  return most;
};
/** Which kind the next party at this spot is, `undefined` for anybody. `luck` is from 0 to 1. */
export const kindAt = (x: number, y: number, when: When, luck: number): string | undefined => {
  let left = luck;
  for (const k of table.kinds) if ((left -= shareOf(k, x, y, when)) < 0) return k.of;
  return undefined;
};
/** Which share of the parties of a kind stay where they are. */
export const staysOf = (of: string | undefined): number | undefined => table.kinds.find((k) => k.of === of)?.stands;
