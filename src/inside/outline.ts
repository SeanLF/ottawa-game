import type { Point } from "./plan.ts";

export type Head = "flat" | "round" | "pointed";
export interface Opening {
  open: number;
  high: number;
  head?: Head;
  spring?: number;
}
const CURVE = 16;
const mirrored = (open: number, arc: readonly Point[]): Point[] => [
  [-open, 0],
  [open, 0],
  ...arc,
  ...arc
    .slice(0, -1)
    .reverse()
    .map(([x, y]): Point => [-x, y]),
];
export const outlineOf = ({ open, high, head = "flat", spring }: Opening): Point[] => {
  if (head === "flat")
    return [
      [-open, 0],
      [open, 0],
      [open, high],
      [-open, high],
    ];
  const start = spring ?? (head === "round" ? high - open : high - open * Math.sqrt(3)),
    rise = high - start;
  if (head === "round") {
    const r = (open * open + rise * rise) / (2 * rise),
      mid = high - r,
      from = Math.atan2(r - rise, open),
      arc = Array.from({ length: CURVE + 1 }, (_, k): Point => {
        const a = from + ((Math.PI / 2 - from) * k) / CURVE;
        return [r * Math.cos(a), mid + r * Math.sin(a)];
      });
    return mirrored(open, arc);
  }
  const c = (rise * rise - open * open) / (2 * open),
    r = open + c,
    top = Math.atan2(rise, c),
    arc = Array.from({ length: CURVE + 1 }, (_, k): Point => {
      const t = (top * k) / CURVE;
      return [r * Math.cos(t) - c, start + r * Math.sin(t)];
    });
  return mirrored(open, arc);
};
