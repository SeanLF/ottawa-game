import look from "./look.json" with { type: "json" };
import streets from "./streets.json" with { type: "json" };
import tram from "./tram.json" with { type: "json" };

export type Spot = [x: number, y: number];
export type Kerbs = (x: number, y: number) => { off: number } | null;
const CURVE = 14, STEPS = 6, CELL = 128;
export const keyAt = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
const between = ([ax, ay]: Spot, [bx, by]: Spot, t: number): Spot => [ax + (bx - ax) * t, ay + (by - ay) * t];
/** The same line with round corners, as rails lie. The cars run on it too. */
export const bent = (line: readonly Spot[]): Spot[] => line.flatMap((p, k): Spot[] => {
  if (!k || k === line.length - 1) return [p];
  const a = line[k - 1], b = line[k + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), from = between(p, a, Math.min(0.45, CURVE / la)), to = between(p, b, Math.min(0.45, CURVE / lb));
  return Array.from({ length: STEPS + 1 }, (_, n) => { const t = n / STEPS; return between(between(from, p, t), between(p, to, t), t); });
});
/** Points on a line, so many metres apart, each with the way the line runs there. */
export const paced = (line: readonly Spot[], step: number, from = 0): { x: number; y: number; dx: number; dy: number }[] => {
  const out: { x: number; y: number; dx: number; dy: number }[] = [];
  let next = from, gone = 0;
  for (let k = 1; k < line.length; k += 1) {
    const [a, b] = [line[k - 1], line[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    for (; next <= gone + l; next += step) { const [x, y] = between(a, b, (next - gone) / l); out.push({ x, y, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l }); }
    gone += l;
  }
  return out;
};
/** The lines and what pulls their cars. Only the electric ones have wires. */
export const lines: readonly { name: string; by: "electric" | "horse"; line: Spot[] }[] = tram.lines.map(({ name, by, line }) => ({ name, by: by === "horse" ? by : "electric", line: bent(line as Spot[]) }));
const REACH = 12;
export const roads = (streets.roads as { name: string; gone?: boolean; half: number; line: Spot[] }[]).map((r) => { const [x, y] = [0, 1].map((q) => { const all = r.line.map((p) => p[q]), low = Math.min(...all), high = Math.max(...all); return { mid: (low + high) / 2, wide: (high - low) / 2 + r.half }; }); return { ...r, x, y }; });
/** Metres from the edge of a street that carries no cars today but did carry carts, below 0 on it. */
const strolled = (x: number, y: number): number => Math.min(Infinity, ...roads.filter((r) => Math.abs(x - r.x.mid) < r.x.wide + REACH && Math.abs(y - r.y.mid) < r.y.wide + REACH).flatMap(({ half, line }) => line.slice(1).map((b, k) => { const a = line[k], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))); return Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y) - half; })));
/** The kerbs of the roads of today together with those of the streets that are gone. */
export const andGone = (near: Kerbs): Kerbs => (x, y) => { const now = near(x, y), then = strolled(x, y); return then < (now?.off ?? REACH) ? { off: then } : now; };
const LEAST = 3.5, MOST = 17, ASIDE = 0.55;
/** Metres from the middle of the tracks to the first place beside the road, or null in a crossing. */
const besides = (x: number, y: number, nx: number, ny: number, near: Kerbs): number | null => {
  for (let d = LEAST; d < MOST; d += 0.5) if (Math.min(near(x + nx * d, y + ny * d)?.off ?? Infinity, strolled(x + nx * d, y + ny * d)) > ASIDE) return d;
  return null;
};
/** Two poles that face each other across the tracks, with the wire between them. */
export interface Pair { x: number; y: number; dx: number; dy: number; left: number; right: number }
/** The pairs of poles of one line, in order; null where a crossing leaves no room. */
export const pairsOf = (line: readonly Spot[], near: Kerbs): (Pair | null)[] => paced(line, look.poles.apart, look.poles.apart / 2).map(({ x, y, dx, dy }) => {
  const right = besides(x, y, dy, -dx, near), left = besides(x, y, -dy, dx, near);
  return right === null || left === null ? null : { x, y, dx, dy, left, right };
});
const share = (x: number, y: number): number => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
/** One of today's lamp posts in each square of so many metres becomes a gas lamp. */
export const lampsAmong = (posts: readonly Spot[], apart: number): Spot[] => {
  const best = new Map<string, Spot>();
  for (const p of posts) { const k = `${Math.floor(p[0] / apart)},${Math.floor(p[1] / apart)}`, had = best.get(k); if (!had || share(...p) < share(...had)) best.set(k, p); }
  return [...best.values()].filter((p, k, all) => all.every((q, n) => n >= k || Math.hypot(p[0] - q[0], p[1] - q[1]) > apart * 0.55));
};
/** How far a wire hangs through at the share `t` of its length. */
export const sag = (t: number, deep: number): number => 4 * deep * t * (1 - t);
