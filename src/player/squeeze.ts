export interface Place {
  x: number;
  y: number;
  z?: number;
}

type Point = readonly [number, number];

const EPS = 1e-6,
  ROW = 8,
  BOTTOM = 9,
  SLACK = 0.3,
  TOP = 0.4;

const reaches = (edges: ArrayLike<number>, k: number, z: number | undefined): boolean => {
  if (z === undefined) return true;
  const from = edges[k + 4],
    base = edges[k + 6],
    foot = base + from - (from ? SLACK : BOTTOM);
  return z <= base + edges[k + 5] + TOP && z >= foot;
};

const pointDistance = (a: Point, b: Point, p: Point): number => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = dx * dx + dy * dy;
  if (l < EPS) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};

const cross = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

const between = (a: Point, b: Point, c: Point): boolean =>
  Math.min(a[0], b[0]) - EPS <= c[0] &&
  c[0] <= Math.max(a[0], b[0]) + EPS &&
  Math.min(a[1], b[1]) - EPS <= c[1] &&
  c[1] <= Math.max(a[1], b[1]) + EPS;

const meets = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const ab = cross(a, b, c),
    abc = cross(a, b, d),
    cd = cross(c, d, a),
    cda = cross(c, d, b);
  if (((ab > EPS && abc < -EPS) || (ab < -EPS && abc > EPS)) && ((cd > EPS && cda < -EPS) || (cd < -EPS && cda > EPS)))
    return true;
  return (
    (Math.abs(ab) <= EPS && between(a, b, c)) ||
    (Math.abs(abc) <= EPS && between(a, b, d)) ||
    (Math.abs(cd) <= EPS && between(c, d, a)) ||
    (Math.abs(cda) <= EPS && between(c, d, b))
  );
};

const apart = (a: Point, b: Point, c: Point, d: Point): number => {
  if (meets(a, b, c, d)) return 0;
  return Math.min(pointDistance(a, b, c), pointDistance(a, b, d), pointDistance(c, d, a), pointDistance(c, d, b));
};

export const clear = (edges: ArrayLike<number>, from: Place, to: Place, body = 0.3): boolean => {
  const z = from.z ?? to.z;
  for (let k = 0; k + ROW <= edges.length; k += ROW) {
    if (!reaches(edges, k, z)) continue;
    const a: Point = [edges[k], edges[k + 1]],
      b: Point = [edges[k + 2], edges[k + 3]],
      was = pointDistance(a, b, [from.x, from.y]),
      now = pointDistance(a, b, [to.x, to.y]);
    if (was < body - EPS) {
      if (now > was + EPS) continue;
      return false;
    }
    if (apart(a, b, [from.x, from.y], [to.x, to.y]) < body - EPS) return false;
  }
  return true;
};
