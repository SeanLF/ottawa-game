import { z } from "zod";
import raw from "./resting.json" with { type: "json" };

const share = z.number().min(0).max(1),
  role = z.enum(["old", "adult", "student", "office"]);
/** How many of the benches are taken, by the hour on a mild working day; how much more on a free day; what is left of it in the cold; and who sits there. */
const table = z
  .strictObject({
    hours: z.array(z.tuple([z.number(), z.number(), share])),
    free: z.number().min(1).max(3),
    cold: share,
    who: z.array(z.strictObject({ share: z.number().positive(), as: z.array(role).min(1).max(2) })),
  })
  .parse(raw);
interface Place {
  x: number;
  y: number;
  z: number;
  face: number;
}
export interface Rester extends Place {
  own: number;
  as: z.infer<typeof role>;
}
const NEXT = 1.1,
  SAME = 0.2,
  toss = (x: number, y: number, k: number): number => {
    const v = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + k * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
/** Seats that lie side by side and look the same way are one bench. */
export const benchesOf = (seats: readonly Place[]): Place[][] => {
  const out: Place[][] = [];
  for (const s of seats) {
    const last = out.at(-1),
      by = last?.at(-1);
    if (last && by && Math.hypot(by.x - s.x, by.y - s.y) < NEXT && Math.cos(by.face - s.face) > Math.cos(SAME))
      last.push(s);
    else out.push([s]);
  }
  return out;
};
/** Who sits there now. A bench that is taken stays taken while the share grows, and always by the same people. */
export const resting = (
  benches: readonly Place[][],
  { hour, chill, free }: { hour: number; chill: number; free: boolean },
): Rester[] => {
  const now = Math.min(
    0.9,
    (table.hours.find(([from, to]) => hour >= from && hour < to)?.[2] ?? 0) *
      (free ? table.free : 1) *
      (1 - chill * (1 - table.cold)),
  );
  return benches.flatMap((bench) => {
    const [{ x, y }] = bench;
    if (toss(x, y, 1) >= now) return [];
    const all = table.who.reduce((a, w) => a + w.share, 0);
    let left = toss(x, y, 2) * all;
    const { as } = table.who.find((w) => (left -= w.share) < 0) ?? table.who[0],
      from = Math.floor(toss(x, y, 3) * Math.max(1, bench.length - as.length + 1));
    return as
      .slice(0, bench.length)
      .map((one, k): Rester => ({ ...bench[from + k], own: Math.floor(toss(x, y, 4 + k) * 4096), as: one }));
  });
};
