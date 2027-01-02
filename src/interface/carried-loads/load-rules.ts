import { z } from "zod";
import type { Box } from "../../life/physics/loose-objects.ts";
import raw from "./loads.json" with { type: "json" };

const amount = z.number().positive(),
  share = z.number().min(0).max(1),
  span = z.tuple([z.number(), z.number()]).refine(([a, b]) => a <= b),
  tone = z.string().regex(/^#[0-9a-f]{6}$/);
const load = z.strictObject({
  kind: z.literal("logs"),
  says: z.string().min(1),
  opens: amount,
  begins: share,
  push: z.strictObject({ left: span, back: span }),
  heavy: amount,
  dense: amount,
  tones: z.array(tone).min(1),
  logs: z
    .array(z.tuple([z.number(), amount, amount, z.number(), z.number()]).refine(([, , , back, front]) => front > back))
    .min(1),
});
export type Load = z.infer<typeof load>;
export const { numbers, yard, loads } = z
  .strictObject({
    why: z.string(),
    numbers: z.strictObject({
      most: amount.int(),
      unseen: amount,
      far: amount,
      forgets: amount,
      near: amount,
      wakes: amount,
      hits: amount,
      slow: amount,
      warns: amount,
      quiet: amount,
    }),
    yard: z.strictObject({ x: z.number(), y: z.number(), far: amount, seconds: amount, still: amount }),
    loads: z.record(z.string(), load),
  })
  .parse(raw);
type Three = readonly [number, number, number];
export interface Piece {
  at: Three;
  half: Three;
  leaves: Three;
  kilos: number;
}
const GOLDEN = 0.6180339887,
  between = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k,
  luck = (k: number, n: number): number => (k * GOLDEN + n * 0.377 + 0.21) % 1;
export const piecesOf = (row: Load): Piece[] => {
  const low = Math.min(...row.logs.map(([, y]) => y)),
    tall = Math.max(...row.logs.map(([, y]) => y)) - low || 1;
  return row.logs.map(([x, y, r, back, front], k) => ({
    at: [x, y, (back + front) / 2],
    half: [r, r, (front - back) / 2],
    leaves: [
      between(row.push.left, ((y - low) / tall) * 0.7 + luck(k, 1) * 0.3),
      0,
      -between(row.push.back, luck(k, 2)),
    ],
    kilos: Math.PI * r * r * (front - back) * row.heavy,
  }));
};
export const weighs = (row: Load): number => piecesOf(row).reduce((sum, p) => sum + p.kilos, 0);
export type Bed = { does: "full" } | { does: "drops"; since: number } | { does: "bare" };
export const isLow = (bed: Bed): boolean => bed.does !== "full";
export const looks = (row: Load, bed: Bed, t: number): { open: number; gone: number } => {
  if (bed.does === "full") return { open: 0, gone: 0 };
  if (bed.does === "bare") return { open: 1, gone: 1 };
  const since = t - bed.since,
    k = Math.max(0, Math.min(1, since / row.opens));
  return { open: k * k * (3 - 2 * k), gone: Number(since >= row.opens * row.begins) };
};
interface Lying {
  x: number;
  y: number;
  since: number;
}
export const spares = <T extends Lying>(
  all: readonly T[],
  more: number,
  seen: (one: T) => boolean,
  him: { x: number; y: number },
): T[] => {
  const over = all.length + more - numbers.most,
    off = (o: T): number => Math.hypot(o.x - him.x, o.y - him.y);
  if (over <= 0) return [];
  const hidden = all.filter((o) => !seen(o)).sort((a, b) => a.since - b.since),
    open = all.filter(seen).sort((a, b) => off(b) - off(a));
  return [...hidden, ...open].slice(0, over);
};
export const forgotten = (one: Lying, t: number, seen: boolean, off: number): boolean =>
  off > numbers.far || (!seen && t - one.since > numbers.forgets);
export interface Bar {
  x: number;
  y: number;
  ax: number;
  ay: number;
  r: number;
}
interface Hull {
  x: number;
  y: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
}
export const touches = (
  bar: Bar,
  car: Hull,
): { x: number; y: number; n: { x: number; y: number; at: number } } | null => {
  let best: ReturnType<typeof touches> = null,
    deep = -Infinity;
  for (let k = -2; k <= 2; k += 1) {
    const x = bar.x + (bar.ax * k) / 2,
      y = bar.y + (bar.ay * k) / 2,
      l = (x - car.x) * car.dx + (y - car.y) * car.dy,
      w = (y - car.y) * car.dx - (x - car.x) * car.dy,
      ends = [car.front - l, l - car.rear, car.wide / 2 - w, car.wide / 2 + w],
      least = Math.min(...ends);
    if (least < -bar.r || least <= deep) continue;
    deep = least;
    const [ox, oy] = (
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const
    )[ends.indexOf(least)];
    best = {
      x,
      y,
      n: { x: ox * car.dx - oy * car.dy, y: ox * car.dy + oy * car.dx, at: Math.max(car.rear, Math.min(car.front, l)) },
    };
  }
  return best;
};
const toLine = (x: number, y: number, b: Bar): number => {
  const long = b.ax * b.ax + b.ay * b.ay,
    k = long ? Math.max(-1, Math.min(1, ((x - b.x) * b.ax + (y - b.y) * b.ay) / long)) : 0;
  return Math.hypot(x - b.x - b.ax * k, y - b.y - b.ay * k);
};
export const apart = (a: Bar, b: Bar): number => {
  const turn = a.ax * b.ay - a.ay * b.ax,
    dx = b.x - a.x,
    dy = b.y - a.y,
    crosses =
      turn !== 0 &&
      Math.abs(dx * b.ay - dy * b.ax) <= Math.abs(turn) &&
      Math.abs(dx * a.ay - dy * a.ax) <= Math.abs(turn);
  return (
    (crosses
      ? 0
      : Math.min(
          ...[1, -1].flatMap((s) => [
            toLine(a.x + a.ax * s, a.y + a.ay * s, b),
            toLine(b.x + b.ax * s, b.y + b.ay * s, a),
          ]),
        )) -
    a.r -
    b.r
  );
};
export const around = (
  at: { x: number; y: number },
  vx: number,
  vy: number,
  far: number,
  over: number,
): { x: number; y: number }[] =>
  [0, 1, 2].flatMap((n) => {
    const x = at.x + (vx * over * n) / 2,
      y = at.y + (vy * over * n) / 2;
    return [
      { x, y },
      ...Array.from({ length: 8 }, (_, k) => ({
        x: x + Math.cos((k * Math.PI) / 4) * far,
        y: y + Math.sin((k * Math.PI) / 4) * far,
      })),
    ];
  });
export const comes = (bar: Bar, vx: number, vy: number, p: { x: number; y: number }, room: number): number | null => {
  const v = Math.hypot(vx, vy);
  if (v < 0.1) return null;
  let soon: number | null = null;
  for (let k = -2; k <= 2; k += 1) {
    const dx = p.x - bar.x - (bar.ax * k) / 2,
      dy = p.y - bar.y - (bar.ay * k) / 2,
      on = (dx * vx + dy * vy) / v,
      by = Math.abs(dx * vy - dy * vx) / v;
    if (by < bar.r + room && on > -room && (soon === null || on / v < soon)) soon = Math.max(0, on / v);
  }
  return soon;
};
export const boxOf = ({ half }: Pick<Piece, "half">, [a, b, c, w]: readonly [number, number, number, number]): Box => [
  0,
  0,
  0,
  ...half,
  a,
  b,
  c,
  w,
  1,
];
