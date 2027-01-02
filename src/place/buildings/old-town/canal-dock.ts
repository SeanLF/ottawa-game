import ohm from "./bake-historic-rail.json" with { type: "json" };
import table from "./canal-basin.json" with { type: "json" };
import { frameOn } from "./quay.ts";

type Height = (x: number, y: number) => number | null;
const {
    name,
    level,
    bed,
    quay,
    round,
    ground: { level: EVEN, slope, under, path: PATH },
    wharves,
  } = table,
  flat = ohm.waters.find((w) => w.name === name)?.line ?? [],
  CELL = 128,
  UNDER = 0.8,
  BENDS = 6,
  HILL = 10;
export const LEVEL = level,
  QUAY = quay;
const REACH = EVEN + HILL / slope;
const corners = Array.from(
  { length: Math.max(0, flat.length / 2 - 1) },
  (_, k) => [flat[k * 2], flat[k * 2 + 1]] as const,
);
export const sides = corners.map((a, k) => frameOn([...a, ...corners[(k + 1) % corners.length]]));
export const ring: readonly (readonly [x: number, y: number])[] = corners.flatMap(([x, y], k) => {
  const last = sides[(k + corners.length - 1) % corners.length],
    next = sides[k],
    d = Math.min(round, last.long * 0.45, next.long * 0.45),
    a = last.at(last.long - d, 0),
    b = next.at(d, 0);
  return Array.from({ length: BENDS + 1 }, (_, q) => {
    const t = q / BENDS,
      u = 1 - t;
    return [a[0] * u * u + 2 * x * u * t + b[0] * t * t, a[1] * u * u + 2 * y * u * t + b[1] * t * t] as const;
  });
});
const xs = ring.map(([x]) => x),
  ys = ring.map(([, y]) => y),
  box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
const within = (x: number, y: number, room: number): boolean =>
  x > box[0] - room && x < box[1] + room && y > box[2] - room && y < box[3] + room;
export const holds = (x: number, y: number): boolean => {
  if (!within(x, y, 0)) return false;
  let inside = false;
  ring.forEach(([bx, by], k) => {
    const [ax, ay] = ring[(k + ring.length - 1) % ring.length];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  });
  return inside;
};
export const toRing = (x: number, y: number): number =>
  ring.reduce((least, [bx, by], k) => {
    const [ax, ay] = ring[(k + ring.length - 1) % ring.length],
      ex = bx - ax,
      ey = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    return Math.min(least, Math.hypot(ax + ex * t - x, ay + ey * t - y));
  }, Infinity);
export const quayside = (x: number, y: number, room: number): boolean =>
  holds(x, y) || (within(x, y, room) && toRing(x, y) < room);
export const basined = (i: number, j: number): boolean =>
  (i + 1) * CELL > box[0] - REACH &&
  i * CELL < box[1] + REACH &&
  (j + 1) * CELL > box[2] - REACH &&
  j * CELL < box[3] + REACH;
export const wharfAt = (
  x: number,
  y: number,
  more = 0,
): { wharf: (typeof wharves)[number]; s: number; out: number } | null => {
  for (const wharf of wharves) {
    const [s, left] = sides[wharf.side].of(x, y);
    if (s >= wharf.from - more && s <= wharf.to + more && -left > -2 && -left < wharf.yard + more)
      return { wharf, s, out: -left };
  }
  return null;
};
export const yardAt = (x: number, y: number): number => {
  const on = wharfAt(x, y, HILL),
    off = PATH - toRing(x, y);
  return on ? Math.max(off, Math.min(on.wharf.yard - on.out, on.s - on.wharf.from + 3, on.wharf.to + 3 - on.s)) : off;
};
export const onYard = (x: number, y: number): boolean => quayside(x, y, HILL * 3) && (holds(x, y) || yardAt(x, y) > 0);
export const docked =
  (height: Height): Height =>
  (x, y) => {
    const z = height(x, y);
    if (z === null || !within(x, y, REACH)) return z;
    const off = holds(x, y) ? 0 : toRing(x, y),
      more = Math.max(0, off - EVEN) * slope;
    if (off < UNDER) return Math.min(z, bed);
    return off > REACH || z < level - 0.4 ? z : Math.max(quay - under - more, Math.min(quay - under + more, z));
  };
