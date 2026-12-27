import { post } from "../chrome/toasts.ts";
import { note } from "../chrome/view";
import { me } from "../core/core";
import type { Folk } from "../people/folk";
import { utters } from "../people/tongue.ts";
import words from "./scold.json";

/** So tall is a child at most, for a shot that goes through where it stands. */
export const CHILD = 1.35;
const LASTS = 6000,
  SPEAKS = 2600;
let last = -Infinity,
  turn = 0;
/** Says it, and whether it was said now: many pellets of one shot are one deed. */
export const scold = (crowd: Folk | null, t: number): boolean => {
  if (t - last < words.rests) return false;
  last = t;
  post({
    title: words.title,
    line: words.line[turn % words.line.length],
    symbol: "exclamationmark.triangle.fill",
    least: LASTS,
  });
  const far = (p: { x: number; y: number }): number => Math.hypot(p.x - me.x, p.y - me.y),
    who = crowd?.people
      .filter((p) => !crowd.child(p) && !crowd.quiet(p) && far(p) < words.near)
      .sort((a, b) => far(a) - far(b))[0],
    says = words.says[turn % words.says.length];
  if (who) {
    note({ symbol: "bubble.left.fill", says }, SPEAKS);
    utters(who, says, t);
  }
  turn += 1;
  return true;
};
