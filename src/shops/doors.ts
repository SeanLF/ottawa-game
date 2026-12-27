import { offWall } from "../shell/owner.ts";
import type { Sign } from "../buildings/signs.ts";

/** Metres: the map of the roofs holds him up to 1.9 m before some of these walls. */
const REACH = 2.5;
/** The shop front that he stands before, of those in houses nobody can go into. */
export const doorAt = (fronts: Iterable<Sign>, x: number, y: number): Sign | null => {
  let best: Sign | null = null,
    least = REACH;
  for (const front of fronts) {
    const far = offWall([front[0], front[1], front[2], front[3]], x, y);
    if (far < least) {
      best = front;
      least = far;
    }
  }
  return best;
};
/** The middle of a front, and the way out of it to where he stands. */
export const wayOut = (
  [ax, ay, bx, by]: Sign,
  x: number,
  y: number,
): { at: readonly [number, number]; out: readonly [number, number] } => {
  const at = [(ax + bx) / 2, (ay + by) / 2] as const,
    long = Math.hypot(bx - ax, by - ay) || 1,
    n = [(by - ay) / long, (ax - bx) / long] as const,
    side = (x - at[0]) * n[0] + (y - at[1]) * n[1] < 0 ? -1 : 1;
  return { at, out: [n[0] * side, n[1] * side] };
};
interface Houses {
  /** Some houses of this block are not there. */ gone: boolean /** No boards hang on this one. */;
  nameless: (own: number) => boolean /** Those whose model has no room for boards. */;
  bare: ReadonlySet<number>;
}
/** Whose board hangs on the wall, and which shops are `silent`: open, but in a house without boards. */
export const boardsOf = (
  signs: readonly Sign[],
  ownerOf: (x: number, y: number) => number | null,
  { gone, nameless, bare }: Houses,
): { signed: Sign[]; silent: Sign[] } => {
  const signed: Sign[] = [],
    silent: Sign[] = [];
  for (const s of signs) {
    const own = ownerOf((s[0] + s[2]) / 2, (s[1] + s[3]) / 2);
    if (own === null ? !gone : !nameless(own)) signed.push(s);
    else if (own !== null && bare.has(own)) silent.push(s);
  }
  return { signed, silent };
};
