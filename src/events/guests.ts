import type { Wear } from "../people/clothes.ts";
import { tee, toss } from "../people/clothes.ts";
import { wornBy } from "./mass/look.ts";
import type { Move } from "./moves.ts";

/** How a guest of Canada Day comes: a red or a white shirt, perhaps with a leaf on it and on the cheeks, perhaps a small flag in the hand. */
export interface Look {
  wear: Wear;
  flag: boolean /** What he wears over it, a row of `WORN`. */;
  worn: number;
}
export const RED = 0xc4141c;
const WHITE = 0xeceae4,
  SHARE = { red: 0.62, leafed: 0.6, painted: 0.4, flag: 0.45 } as const;
export const lookOf = (seed: number): Look => ({
  wear: tee(toss(seed, 31) < SHARE.red ? RED : WHITE, toss(seed, 32) < SHARE.leafed, toss(seed, 33) < SHARE.painted),
  flag: toss(seed, 34) < SHARE.flag,
  worn: wornBy(toss(seed, 35)),
});
/** So long somebody keeps doing one thing, so many of them wave their flag at a time, and so many hold their phone up. Nobody points: a crowd with stretched arms looks like something else. */
const TURN = 7,
  WAVES = 0.45,
  FILMS = 0.2,
  /** Not all see it in the same second. */ LATE = 4,
  HANDS = new Set(["stand", "hear", "talk", "phone", "waves"]);
/** What a guest does now: whoever sits stays seated, all others look at what is in the sky, `up` seconds after it began, some film it and some wave. */
export const doing = (own: string, seed: number, t: number, flag: boolean, up: number | null): string | Move => {
  if (!HANDS.has(own)) return own;
  const slot = Math.floor(t / TURN + toss(seed, 41)),
    luck = toss(seed + slot * 7.13, 42);
  if (up !== null && up > LATE * toss(seed, 43))
    return luck < FILMS ? "phone" : flag && luck > 1 - WAVES ? "waves" : "looks-up";
  return flag && luck < WAVES ? "waves" : own;
};
/** Turns towards something, not faster than somebody turns on the spot. */
export const turned = (from: number, to: number, seconds: number): number => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-2.4 * seconds, Math.min(2.4 * seconds, d));
};
