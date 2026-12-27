export type Edge = readonly [x: number, y: number, z: number, ground: number];
/** Pieces of a deck's edge where a road goes on, as metres along the edge from its first point. */
export type Open = readonly (readonly [from: number, to: number])[];
const TALL_ENOUGH = 1.6;
const SHORT = 0.05;
/** The pieces of a deck's edge that carry a wall: high over the ground, and never across the end where a road goes on. */
export const parapets = (ring: readonly Edge[], open: Open = []): [Edge, Edge][] => {
  const out: [Edge, Edge][] = [];
  let far = 0;
  for (let k = 1; k < ring.length; k += 1) {
    const a = ring[k - 1],
      b = ring[k],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      from = far;
    far += long;
    if (Math.max(a[2] - a[3], b[2] - b[3]) <= TALL_ENOUGH || long <= SHORT) continue;
    const at = (s: number): Edge => {
      const t = (s - from) / long,
        mix = (c: 0 | 1 | 2 | 3) => a[c] + (b[c] - a[c]) * t;
      return [mix(0), mix(1), mix(2), mix(3)];
    };
    let s = from;
    for (const [lo, hi] of open.filter(([lo, hi]) => hi > from && lo < far).sort((p, q) => p[0] - q[0])) {
      if (lo - s > SHORT) out.push([s === from ? a : at(s), at(lo)]);
      s = Math.max(s, hi);
    }
    if (far - s > SHORT) out.push([s === from ? a : at(s), b]);
  }
  return out;
};
const SHOULDER = 1.5,
  STEEP = 0.7,
  LEVEL = 1.8,
  PAST = 1.5,
  REACH = 2.8,
  LIP = 0.03;
interface Lanes {
  line: readonly (readonly [x: number, y: number, z: number])[];
  wide: number;
  lanes: number;
}
interface Span {
  rings: readonly (readonly Edge[])[];
  roads: readonly Lanes[];
  open?: Open;
}
/** The way of the road that a piece of a deck's edge cuts off, or null for a wall at the side. Two parts of a bridge meet at such a piece, so no wall belongs there. The decks of paths keep all their walls. */
export const across = (
  roads: readonly Lanes[],
  [ax, ay, az]: Edge,
  [bx, by, bz]: Edge,
): readonly [number, number] | null => {
  if (!roads[0]?.lanes) return null;
  const x = (ax + bx) / 2,
    y = (ay + by) / 2,
    long = Math.hypot(bx - ax, by - ay) || 1;
  for (const { line, wide, lanes } of roads)
    for (let k = lanes ? 1 : line.length; k < line.length; k += 1) {
      const a = line[k - 1],
        b = line[k],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        ux = (b[0] - a[0]) / l,
        uy = (b[1] - a[1]) / l,
        s = (x - a[0]) * ux + (y - a[1]) * uy,
        off = Math.abs((y - a[1]) * ux - (x - a[0]) * uy);
      if (s < -PAST || s > l + PAST || Math.abs(a[2] + ((b[2] - a[2]) * s) / l - (az + bz) / 2) > LEVEL) continue;
      if (off < wide / 4 || (off < wide / 2 - SHOULDER && Math.abs(((bx - ax) * ux + (by - ay) * uy) / long) < STEEP))
        return [ux, uy];
    }
  return null;
};
/** Plates that carry the road on where a deck ends in the middle of its lanes, high over the ground. */
export const joints = (
  { rings, roads, open }: Span,
  holds: (rings: Span["rings"], x: number, y: number) => boolean,
): { ring: Edge[]; z: number }[] =>
  rings.flatMap((r, n) =>
    parapets(r, n ? [] : open).flatMap(([a, b]) => {
      const way = across(roads, a, b);
      if (!way) return [];
      const x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2,
        out = [1, -1].find((k) => !holds(rings, x + way[0] * k * 0.4, y + way[1] * k * 0.4));
      if (!out) return [];
      const z = (a[2] + b[2]) / 2 - LIP,
        far = ([px, py, , g]: Edge): Edge => [px + way[0] * out * REACH, py + way[1] * out * REACH, z, g];
      return [{ ring: [[a[0], a[1], z, a[3]], [b[0], b[1], z, b[3]], far(b), far(a), [a[0], a[1], z, a[3]]], z }];
    }),
  );
/** Does this corner of a deck's edge lie inside an end where a road goes on? */
export const within = (ring: readonly Edge[], open: Open, p: Edge): boolean => {
  let far = 0;
  for (let k = 0; k < ring.length; k += 1) {
    if (k) far += Math.hypot(ring[k][0] - ring[k - 1][0], ring[k][1] - ring[k - 1][1]);
    if (ring[k][0] === p[0] && ring[k][1] === p[1] && open.some(([lo, hi]) => far > lo + 0.3 && far < hi - 0.3))
      return true;
  }
  return false;
};
