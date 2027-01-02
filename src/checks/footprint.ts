import settings from "../base/core/hull-slicing.json" with { type: "json" };
import { type Hull, hullsOf, type Mesh, type Placing } from "../base/core/hull-slicing.ts";
import { nearestIn, type Outlined } from "../base/core/outline-collision.ts";

type Spot = readonly [out: number, side: number, up: number];
type Triangle = readonly [Spot, Spot, Spot];
export interface Fit {
  early: number;
  into: number;
  pieces: number;
}
const { low: LOW, rise: RISE, head: HEAD, body: BODY } = settings,
  GRAIN = 0.04,
  CELL = 0.5,
  MOST = 9,
  EVERY = 0.05,
  TOUCH = 0.002;
const spotsIn = ([a, b, c]: Triangle): Spot[] => {
  const long = Math.max(
      Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
      Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]),
    ),
    n = Math.ceil(long / GRAIN),
    at = (q: 0 | 1 | 2, i: number, j: number): number => a[q] + ((b[q] - a[q]) * i + (c[q] - a[q]) * j) / (n || 1),
    out: Spot[] = [];
  if (Math.max(a[2], b[2], c[2]) < LOW || Math.min(a[2], b[2], c[2]) > HEAD) return out;
  for (let i = 0; i <= n; i += 1)
    for (let j = 0; j <= n - i; j += 1) {
      const z = at(2, i, j);
      if (z >= LOW && z <= HEAD) out.push([at(0, i, j), at(1, i, j), z]);
    }
  return out;
};
const drawnPoints = (triangles: readonly Triangle[]): Spot[] => {
  const found = new Map<string, Spot>();
  for (const triangle of triangles)
    for (const spot of spotsIn(triangle)) {
      const key = `${Math.round(spot[0] / GRAIN)},${Math.round(spot[1] / GRAIN)}`;
      if (spot[2] > (found.get(key)?.[2] ?? 0)) found.set(key, spot);
    }
  return [...found.values()];
};
const nearestTo = (points: readonly Spot[]) => {
  const cells = Map.groupBy(points, ([x, y]) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
  return (x: number, y: number): number => {
    let best = MOST;
    for (let far = 0; far * CELL < best + CELL; far += 1) {
      const way = Array.from({ length: far * 2 + 1 }, (_, k) => k - far),
        edge = way.flatMap((i) => way.filter((j) => Math.max(Math.abs(i), Math.abs(j)) === far).map((j) => [i, j]));
      for (const [i, j] of edge)
        for (const [px, py] of cells.get(`${Math.floor(x / CELL) + i},${Math.floor(y / CELL) + j}`) ?? [])
          best = Math.min(best, Math.hypot(px - x, py - y));
    }
    return best;
  };
};
const placed = ({ at, index }: Mesh, { out, side, up, turn, size }: Placing): Triangle[] => {
  const c = Math.cos(turn) * size,
    s = Math.sin(turn) * size,
    spot = (k: number): Spot => [
      out + at[k * 3 + 2] * c - at[k * 3] * s,
      side + at[k * 3 + 2] * s + at[k * 3] * c,
      up + at[k * 3 + 1] * size,
    ];
  return Array.from({ length: (index?.length ?? at.length / 3) / 3 }, (_, k): Triangle => {
    const [a, b, d] = [0, 1, 2].map((q) => index?.[k * 3 + q] ?? k * 3 + q);
    return [spot(a), spot(b), spot(d)];
  });
};
type Parts = readonly (readonly [Mesh, Placing])[];
export const fitOf = (parts: Parts, hulls: readonly Hull[] = hullsOf(parts)): Fit | null => {
  const drawn = drawnPoints(parts.flatMap(([mesh, placing]) => placed(mesh, placing)));
  if (!drawn.length) return null;
  const one: Outlined = {
      x: 0,
      y: 0,
      turn: 0,
      base: 0,
      wide: 1,
      deep: 1,
      tall: 1,
      reach: MOST,
      hulls: () => hulls,
      live: () => true,
    },
    away = nearestTo(drawn);
  let early = 0;
  for (const { ring } of hulls)
    ring.forEach(([ax, ay], k) => {
      const [bx, by] = ring[(k + 1) % ring.length],
        long = Math.hypot(bx - ax, by - ay) || 1,
        n = Math.ceil(long / EVERY);
      for (let q = 0; q <= n; q += 1) {
        const x = ax + ((bx - ax) * q) / n + ((by - ay) / long) * BODY,
          y = ay + ((by - ay) * q) / n - ((bx - ax) / long) * BODY;
        if (nearestIn(one, x, y).far >= BODY - TOUCH) early = Math.max(early, away(x, y) - BODY);
      }
    });
  return {
    early,
    into: Math.max(0, ...drawn.filter(([, , top]) => top > RISE).map(([x, y]) => nearestIn(one, x, y).far)),
    pieces: hulls.length,
  };
};
