import type { Wear } from "../people/clothes.ts";
import { tee, toss } from "../people/clothes.ts";
import { wornBy } from "./mass/look.ts";
import type { Move } from "./moves.ts";

export interface Look {
  wear: Wear;
  flag: boolean;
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
const TURN = 7,
  WAVES = 0.45,
  FILMS = 0.2,
  LATE = 4,
  HANDS = new Set(["stand", "hear", "talk", "phone", "waves"]);
export const doing = (own: string, seed: number, t: number, flag: boolean, up: number | null): string | Move => {
  if (!HANDS.has(own)) return own;
  const slot = Math.floor(t / TURN + toss(seed, 41)),
    luck = toss(seed + slot * 7.13, 42);
  if (up !== null && up > LATE * toss(seed, 43))
    return luck < FILMS ? "phone" : flag && luck > 1 - WAVES ? "waves" : "looks-up";
  return flag && luck < WAVES ? "waves" : own;
};
export const turned = (from: number, to: number, seconds: number): number => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-2.4 * seconds, Math.min(2.4 * seconds, d));
};
