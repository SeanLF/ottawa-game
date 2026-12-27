import type { Spot } from "../green/shrubs";
import type { Flight } from "./flight.ts";
import rules from "./stairs.json" with { type: "json" };

/** Solarpunk: the two side walls of a stair are planted along their tops. */
export const beds = ({ stair, cuts, rise, long }: Flight, hash: (x: number, y: number) => number): Spot[] => {
  const { every, mix } = rules.beds,
    { wide, over, least } = rules.cheek,
    out: Spot[] = [];
  if (stair.n < least) return out;
  for (const side of [1, -1])
    for (let s = every * 0.6, k = 1; s < long - every * 0.4; s += every) {
      while (k < cuts.length - 1 && cuts[k].s < s) k += 1;
      const a = cuts[k - 1],
        b = cuts[k],
        t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0,
        on = (p: number, q: number) => p + (q - p) * t,
        off = side * (stair.wide / 2 + wide / 2),
        one = hash(a.x + s, a.y + side),
        two = hash(a.y - s, a.x + side);
      let left = one;
      const [kind, high, broad] = mix.find((m) => (left -= m[3] as number) <= 0) ?? mix[0];
      out.push({
        kind: kind as Spot["kind"],
        x: on(a.x + a.nx * off, b.x + b.nx * off),
        y: on(a.y + a.ny * off, b.y + b.ny * off),
        z:
          Math.max(
            on(a.line, b.line) + rise + over,
            on(a.bank[off > 0 ? 0 : 1], b.bank[off > 0 ? 0 : 1]) + rules.cheek.hold,
          ) - 0.05,
        high: (high as number) * (0.75 + 0.5 * two),
        wide: (broad as number) * (0.8 + 0.4 * two),
        turn: one * 6.28,
        only: "solarpunk",
      });
    }
  return out;
};
