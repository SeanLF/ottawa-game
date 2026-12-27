import { z } from "zod";
import raw from "./emotes.json" with { type: "json" };

const pair = z.tuple([z.number(), z.number()]).default([0, 0]),
  part = z.enum(["right", "arms", "upper", "whole"]);
const row = z.strictObject({
  /** Seconds; without it he goes on until he does something else. */ lasts: z.number().positive().optional(),
  loops: z.boolean().default(false),
  /** What of him it takes; the rest goes on walking. */ body: part,
  /** For the left and the right hand: how far it is closed, whether the middle finger stays out, and how far the thumb turns up, in radians. */ shut: pair,
  up: pair,
  thumb: pair,
  /** Degrees that the arms go higher for his own eyes, or he would not see them. */ lifts: z.number().default(0),
  /** The take it comes from; the others are drawn by poses.ts. */ take: z
    .strictObject({ name: z.string(), first: z.number().int(), last: z.number().int() })
    .optional(),
  /** What the others make of it. */ says: z.enum(["wave", "rude"]).optional(),
  /** What comes the next time he asks for it. */ next: z.string().optional(),
  /** Not on the wheel. */ hidden: z.boolean().default(false),
});
export type Row = z.infer<typeof row>;
export type Move = keyof typeof raw;
export const rows = z.record(z.string(), row).parse(raw) as Record<Move, Row>;
export const MOVES = Object.keys(raw) as [Move, ...Move[]];

/** `t` is below 0 while the camera goes outside or the gun goes away. `ends` is when he lets go of it. */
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
/** How much of him it has: it comes in softly and goes out softly. */
export const much = ({ t, ends }: Playing): number => smooth(t / JOIN) * (1 - smooth((t - ends) / LEAVE));
/** One moment later. `stops`: he wants to walk or look round, which ends what takes his whole body; `off`: he cannot do it any more at all. */
export const next = (was: Playing, dt: number, { stops, off }: { stops: boolean; off: boolean }): Playing | null => {
  const t = was.t + dt,
    over = off || (stops && rows[was.id].body === "whole");
  if (over && t <= 0) return null;
  const ends = over ? Math.min(was.ends, t) : was.ends;
  return t > ends + LEAVE ? null : { ...was, t, ends };
};
/** The picture at this moment, of as many as there are. */
export const pictureAt = ({ id, t }: Playing, count: number, fps: number): number => {
  const x = Math.max(0, t) * fps;
  return rows[id].loops ? x % count : Math.min(count - 1, x);
};
/** How far he has gone by then, for a move that travels. */
export const goneAt = (way: readonly number[], x: number): number => {
  const at = Math.max(0, Math.min(way.length - 1, x)),
    low = Math.floor(at),
    high = Math.min(way.length - 1, low + 1);
  return way[low] + (way[high] - way[low]) * (at - low);
};
