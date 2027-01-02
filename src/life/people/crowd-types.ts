import { z } from "zod";
import { among } from "../../base/city-styles/city.ts";
import raw from "./crowd-types.json" with { type: "json" };

const share = z.number().min(0).max(1),
  clock = z.number().min(0).max(24),
  DAYS = ["work", "saturday", "sunday", "feast"] as const;
export const table = z
  .strictObject({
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
        months: z.array(share).length(12).optional(),
        days: z.array(z.enum(DAYS)).min(1).optional(),
        hours: z.array(z.tuple([clock, clock, share])).min(1),
        evenings: z.array(z.number().int().min(0).max(6)).min(1).optional(),
        in: z.array(z.string()).min(1).optional(),
        past: z.boolean().optional(),
        draws: z.number().min(0).max(5).optional(),
        stands: share.optional(),
        most: share.optional(),
      }),
    ),
  })
  .parse(raw);
export interface When {
  month: number;
  hour: number;
  kind: (typeof DAYS)[number];
  past: boolean;
  evening?: number;
  style?: string;
}
const DAWN = 6;
export const eveningOf = (weekday: number, hour: number): number => (hour < DAWN ? (weekday + 6) % 7 : weekday);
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
export const drawsAt = (x: number, y: number, when: When): number => {
  let most = 0;
  for (const k of table.kinds)
    if (k.draws && shareOf(k, x, y, when))
      most = Math.max(most, Math.min(k.most ?? Infinity, k.draws * (k.months?.[when.month - 1] ?? 1)));
  return most;
};
export const kindAt = (x: number, y: number, when: When, luck: number): string | undefined => {
  let left = luck;
  for (const k of table.kinds) if ((left -= shareOf(k, x, y, when)) < 0) return k.of;
  return undefined;
};
export const staysOf = (of: string | undefined): number | undefined => table.kinds.find((k) => k.of === of)?.stands;
