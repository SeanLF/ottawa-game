import look from "./look.json" with { type: "json" };
import tram from "./tram.json" with { type: "json" };

export type Spot = [x: number, y: number];
export type Kerbs = (x: number, y: number) => { off: number } | null;
const CURVE = 14,
  STEPS = 6,
  CELL = 128;
export const keyAt = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
const between = ([ax, ay]: Spot, [bx, by]: Spot, t: number): Spot => [ax + (bx - ax) * t, ay + (by - ay) * t];
export const bent = (line: readonly Spot[]): Spot[] =>
  line.flatMap((p, k): Spot[] => {
    if (!k || k === line.length - 1) return [p];
    const a = line[k - 1],
      b = line[k + 1],
      la = Math.hypot(a[0] - p[0], a[1] - p[1]),
      lb = Math.hypot(b[0] - p[0], b[1] - p[1]),
      from = between(p, a, Math.min(0.45, CURVE / la)),
      to = between(p, b, Math.min(0.45, CURVE / lb));
    return Array.from({ length: STEPS + 1 }, (_, n) => {
      const t = n / STEPS;
      return between(between(from, p, t), between(p, to, t), t);
    });
  });
export const paced = (
  line: readonly Spot[],
  step: number,
  from = 0,
): { x: number; y: number; dx: number; dy: number }[] => {
  const out: { x: number; y: number; dx: number; dy: number }[] = [];
  let next = from,
    gone = 0;
  for (let k = 1; k < line.length; k += 1) {
    const [a, b] = [line[k - 1], line[k]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    for (; next <= gone + l; next += step) {
      const [x, y] = between(a, b, (next - gone) / l);
      out.push({ x, y, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l });
    }
    gone += l;
  }
  return out;
};
export const lines: readonly { name: string; by: "electric" | "horse"; line: Spot[] }[] = tram.lines.map(
  ({ name, by, line }) => ({ name, by: by === "horse" ? by : "electric", line: bent(line as Spot[]) }),
);
const LEAST = 3.5,
  MOST = 17,
  ASIDE = 0.55;
const besides = (x: number, y: number, nx: number, ny: number, near: Kerbs): number | null => {
  for (let d = LEAST; d < MOST; d += 0.5) if ((near(x + nx * d, y + ny * d)?.off ?? Infinity) > ASIDE) return d;
  return null;
};
export interface Pair {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  right: number;
}
export const pairsOf = (line: readonly Spot[], near: Kerbs): (Pair | null)[] =>
  paced(line, look.poles.apart, look.poles.apart / 2).map(({ x, y, dx, dy }) => {
    const right = besides(x, y, dy, -dx, near),
      left = besides(x, y, -dy, dx, near);
    return right === null || left === null ? null : { x, y, dx, dy, left, right };
  });
const share = (x: number, y: number): number => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
export const lampsAmong = (posts: readonly Spot[], apart: number): Spot[] => {
  const best = new Map<string, Spot>();
  for (const p of posts) {
    const k = `${Math.floor(p[0] / apart)},${Math.floor(p[1] / apart)}`,
      had = best.get(k);
    if (!had || share(...p) < share(...had)) best.set(k, p);
  }
  return [...best.values()].filter((p, k, all) =>
    all.every((q, n) => n >= k || Math.hypot(p[0] - q[0], p[1] - q[1]) > apart * 0.55),
  );
};
export const sag = (t: number, deep: number): number => 4 * deep * t * (1 - t);
