import { z } from "zod";
import raw from "./emotes.json" with { type: "json" };

const pair = z.tuple([z.number(), z.number()]).default([0, 0]),
  part = z.enum(["right", "arms", "upper", "whole"]);
const row = z.strictObject({
  lasts: z.number().positive().optional(),
  loops: z.boolean().default(false),
  body: part,
  shut: pair,
  up: pair,
  thumb: pair,
  lifts: z.number().default(0),
  take: z.strictObject({ name: z.string(), first: z.number().int(), last: z.number().int() }).optional(),
  says: z.enum(["wave", "rude"]).optional(),
  next: z.string().optional(),
  hidden: z.boolean().default(false),
});
export type Row = z.infer<typeof row>;
export type Move = keyof typeof raw;
export const rows = z.record(z.string(), row).parse(raw) as Record<Move, Row>;
export const MOVES = Object.keys(raw) as [Move, ...Move[]];

export interface Playing {
  id: Move;
  t: number;
  ends: number;
}
export const LEAVE = 0.26,
  LEAD = 0.5;
const JOIN = 0.2;
const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
export const begun = (id: Move, wait = 0): Playing => ({ id, t: -wait, ends: rows[id].lasts ?? Infinity });
export const much = ({ t, ends }: Playing): number => smooth(t / JOIN) * (1 - smooth((t - ends) / LEAVE));
export const next = (was: Playing, dt: number, { stops, off }: { stops: boolean; off: boolean }): Playing | null => {
  const t = was.t + dt,
    over = off || (stops && rows[was.id].body === "whole");
  if (over && t <= 0) return null;
  const ends = over ? Math.min(was.ends, t) : was.ends;
  return t > ends + LEAVE ? null : { ...was, t, ends };
};
export const pictureAt = ({ id, t }: Playing, count: number, fps: number): number => {
  const x = Math.max(0, t) * fps;
  return rows[id].loops ? x % count : Math.min(count - 1, x);
};
export const goneAt = (way: readonly number[], x: number): number => {
  const at = Math.max(0, Math.min(way.length - 1, x)),
    low = Math.floor(at),
    high = Math.min(way.length - 1, low + 1);
  return way[low] + (way[high] - way[low]) * (at - low);
};
