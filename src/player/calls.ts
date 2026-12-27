import { z } from "zod";
import events from "../sound/events.json" with { type: "json" };
import raw from "./calls.json" with { type: "json" };

const amount = z.number().positive(),
  event = z.enum(Object.keys(events) as [keyof typeof events, ...(keyof typeof events)[]]);
const call = z
  .strictObject({
    act: z.string().min(1).max(12),
    sound: event.optional(),
    long: event.optional(),
    rate: amount.default(1),
    says: z.array(z.string().min(1).max(24)).min(1).optional(),
    carries: amount,
  })
  .refine(({ sound, says }) => sound !== undefined || says !== undefined);
const point = z.tuple([z.number(), z.number(), z.number()]);
const {
  numbers,
  calls: horns,
  sirens,
  boards,
} = z
  .strictObject({
    why: z.string(),
    missing: z.array(z.string()),
    numbers: z.strictObject({
      long: amount,
      aside: amount,
      steps: amount,
      urges: amount,
      shies: amount,
      many: amount.int(),
      within: amount,
      shows: amount,
    }),
    calls: z.record(z.string(), call),
    /** Which model has a stop sign that swings out, where it hangs, how large it is, between which corners the model has a stiff one that makes room for it, how many metres of the road on its left it shuts, and how fast it may still roll. */ boards:
      z.record(
        z.string(),
        z.strictObject({
          hinge: point,
          size: amount,
          painted: z.tuple([point, point]),
          halts: amount,
          still: amount,
          lamps: z.array(point),
        }),
      ),
    /** Which ride has a siren, which one, and after how many seconds it begins again. */ sirens: z.record(
      z.string(),
      z.strictObject({ sound: event, each: amount }),
    ),
  })
  .parse(raw);
const calls: typeof horns = { ...horns, articulated: horns.bus };
export { boards, calls, numbers, sirens };
interface Spot {
  x: number;
  y: number;
}
/** Whether somebody stands on the way ahead of a ride and hears its signal. */
export const ahead = (from: Spot & { face: number }, p: Spot, carries: number, aside = numbers.aside): boolean => {
  const c = Math.cos(from.face),
    s = Math.sin(from.face),
    dx = p.x - from.x,
    dy = p.y - from.y,
    along = dx * c + dy * s;
  return along > 0 && along < carries && Math.abs(dy * c - dx * s) < aside;
};
/** The signals he gave lately, and whether that is one too many. After a complaint it counts from the beginning. */
export const complains = (had: readonly number[], t: number): { had: number[]; now: boolean } => {
  const all = [...had.filter((at) => t - at < numbers.within), t];
  return all.length >= numbers.many ? { had: [], now: true } : { had: all, now: false };
};
/** What stands beside the button of the signal: while there is a siren, that a long press turns it on or off. */
export const guided = (act: string, siren: boolean, wails: boolean): string =>
  !siren ? act : wails ? "Hold to stop the siren" : `${act}, hold for the siren`;
/** The same for the stop sign of a school bus. */
export const signed = (act: string, out: boolean): string =>
  out ? "Hold to take the stop sign in" : `${act}, hold for the stop sign`;
/** A key that is pressed: a short one is a signal when it is let go, a long one goes on, and with a siren it turns that on or off. */
export type Press = { since: number; long: boolean } | null;
export const pressed = (was: Press, down: boolean, t: number): { now: Press; does: "short" | "long" | null } => {
  if (!down) return { now: null, does: was && !was.long ? "short" : null };
  if (!was) return { now: { since: t, long: false }, does: null };
  return !was.long && t - was.since > numbers.long
    ? { now: { ...was, long: true }, does: "long" }
    : { now: was, does: null };
};
