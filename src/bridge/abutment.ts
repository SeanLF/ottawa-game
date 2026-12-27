import rules from "./abutment.json" with { type: "json" };

export type Edge = [x: number, y: number, z: number, ground: number];
export interface Abutment {
  front: [Edge, Edge] | null;
  piers: [Edge, Edge][];
}
const { room, fall, reach, wide } = rules,
  open = (p: Edge) => p[2] - p[3] >= room,
  apart = (a: Edge, b: Edge) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The wall under a bridge end in short pieces, each topped just below the deck's own surface: a straight top would stand out of a road that dips between its edges. */
export const hidden = (
  [a, b]: [Edge, Edge],
  deck: (x: number, y: number) => number,
): [x: number, y: number, top: number, far: number][] => {
  const long = apart(a, b),
    n = Math.max(1, Math.ceil(long));
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = k / n,
      x = a[0] + (b[0] - a[0]) * s,
      y = a[1] + (b[1] - a[1]) * s;
    return [x, y, Math.min(a[2] + (b[2] - a[2]) * s, deck(x, y)) - rules.below, long * s];
  });
};
export const abutments = (closed: Edge[]): Abutment[] => {
  const first = closed[0],
    last = closed[closed.length - 1],
    ring = apart(first, last) < 0.01 ? closed.slice(0, -1) : closed,
    n = ring.length,
    at = (k: number) => ring[((k % n) + n) % n],
    out: Abutment[] = [];
  if (n < 4 || ring.every(open) || !ring.some(open)) return out;
  const foot = (k: number, way: 1 | -1) => {
    let q = k + way,
      far = apart(at(k), at(q));
    while (at(q)[3] - at(q + way)[3] > fall / 4 && far + apart(at(q), at(q + way)) <= reach) {
      far += apart(at(q), at(q + way));
      q += way;
    }
    return q;
  };
  for (let k = 0; k < n; k += 1) {
    if (open(at(k)) || !open(at(k - 1))) continue;
    let to = k;
    while (!open(at(to + 1))) to += 1;
    const a = foot(k, -1),
      b = foot(to, 1),
      A = at(a),
      B = at(b),
      piers: [Edge, Edge][] = [],
      into = [at(k)[0] - A[0], at(k)[1] - A[1]],
      away = [B[0] - at(to)[0], B[1] - at(to)[1]],
      back = into[0] * away[0] + into[1] * away[1] < 0;
    if (at(k)[3] - A[3] >= fall) piers.push([A, at(k)]);
    if (at(to)[3] - B[3] >= fall) piers.push([at(to), B]);
    out.push({ front: back && apart(A, B) <= wide ? [A, B] : null, piers });
  }
  return out;
};
