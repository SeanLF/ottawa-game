import type { Face } from "./shape.ts";
import { box, dyed, flat, type Frame, type Sink } from "./sink.ts";

export type Escape = NonNullable<Face["escape"]>;
interface Level {
  v0: number;
  v1: number;
}
const BAR = 0.035,
  OUT = 1.05,
  RAIL = 0.95,
  STEP = 0.24,
  LEAN = 1.15;
/** The last flight hangs this high over the pavement. */
export const HANG = 2.7;
/** Where the landings and the flights of a fire escape are: a landing under the windows of each storey, flights that turn back on themselves, and a last one that ends at `low`. */
export const flights = (
  e: Escape,
  levels: readonly Level[],
  [u0, u1]: readonly [number, number],
  low: number,
): {
  landings: { a: number; z: number; v: number }[];
  stairs: { from: [u: number, v: number]; to: [u: number, v: number] }[];
} => {
  const wide = Math.min(e.wide, u1 - u0 - 0.2),
    mid = Math.min(u1 - wide / 2 - 0.1, Math.max(u0 + wide / 2 + 0.1, u0 + (u1 - u0) * e.at)),
    a = mid - wide / 2,
    z = mid + wide / 2;
  const landings = levels.map(({ v0 }) => ({ a, z, v: v0 + 0.12 })),
    stairs = landings.flatMap(({ v }, k) => {
      const under = k ? landings[k - 1].v : low,
        run = Math.min(wide - 0.9, (v - under) * LEAN),
        ends: [number, number] = k % 2 ? [a + 0.5 + run, a + 0.5] : [z - 0.5 - run, z - 0.5];
      return v - under > 0.6
        ? [{ from: [ends[0], under] as [number, number], to: [ends[1], v] as [number, number] }]
        : [];
    });
  return { landings, stairs };
};
/** Thin dark iron in front of a front, drawn only near the player. */
export const escape = (
  s: Sink,
  f: Frame,
  e: Escape,
  span: readonly [number, number],
  levels: readonly Level[],
  low: number,
) => {
  const tone = dyed(e.tone, "metal"),
    { landings, stairs } = flights(e, levels, span, low),
    bar = (p: readonly [number, number], q: readonly [number, number], d: number, thick: number) => {
      const [l, r] = p[0] < q[0] ? [p, q] : [q, p];
      flat(
        s,
        f,
        [
          [l[0], l[1], d],
          [r[0], r[1], d],
          [r[0], r[1] + thick, d],
          [l[0], l[1] + thick, d],
        ],
        tone,
      );
      flat(
        s,
        f,
        [
          [l[0], l[1] + thick, d],
          [r[0], r[1] + thick, d],
          [r[0], r[1] + thick, d - BAR],
          [l[0], l[1] + thick, d - BAR],
        ],
        tone,
      );
      flat(
        s,
        f,
        [
          [l[0], l[1], d - BAR],
          [r[0], r[1], d - BAR],
          [r[0], r[1], d],
          [l[0], l[1], d],
        ],
        tone,
      );
    };
  for (const { a, z, v } of landings) {
    for (let d = 0.06; d < OUT - 0.05; d += 0.17) box(s, f, a, z, v - 0.04, v, d, d + 0.07, tone);
    box(s, f, a, z, v - 0.12, v, OUT - 0.05, OUT, tone);
    for (const h of [RAIL / 2, RAIL]) {
      box(s, f, a, z, v + h - BAR, v + h, OUT - BAR, OUT, tone);
      for (const u of [a, z - BAR]) box(s, f, u, u + BAR, v + h - BAR, v + h, 0, OUT, tone);
    }
    const n = Math.max(2, Math.round((z - a) / 1.1));
    for (let k = 0; k <= n; k += 1) {
      const u = a + ((z - a - BAR) * k) / n;
      box(s, f, u, u + BAR, v, v + RAIL, OUT - BAR, OUT, tone);
    }
    for (const u of [a + 0.1, z - 0.1 - BAR]) box(s, f, u, u + BAR, v - 0.12, v - 0.04, 0, OUT, tone);
  }
  for (const { from, to } of stairs) {
    const rise = to[1] - from[1],
      n = Math.round(rise / STEP);
    for (const d of [0.42, 0.98]) bar([from[0], from[1] - 0.1], [to[0], to[1] - 0.1], d, 0.13);
    bar([from[0], from[1] + RAIL - 0.1], [to[0], to[1] + RAIL - 0.1], 0.98, BAR);
    for (let k = 1; k < n; k += 1) {
      const t = k / n,
        u = from[0] + (to[0] - from[0]) * t,
        v = from[1] + rise * t;
      box(s, f, u - 0.1, u + 0.1, v - 0.03, v, 0.42, 0.95, tone);
    }
  }
};
