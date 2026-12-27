export type Spot = [x: number, y: number];
export interface Ribbon {
  a: Spot;
  b: Spot;
  left: [Spot, Spot];
  right: [Spot, Spot];
}
const STEP = 2,
  NONE = 1e-9,
  SHARP = 2;
const unit = (a: Spot, b: Spot): Spot => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const joint = (u: Spot, v: Spot): Spot => {
  const x = u[0] + v[0],
    y = u[1] + v[1],
    l = Math.hypot(x, y);
  if (l < 0.5) return [-u[1], u[0]];
  const m: Spot = [-y / l, x / l],
    k = Math.min(SHARP, 1 / Math.max(NONE, m[0] * -u[1] + m[1] * u[0]));
  return [m[0] * k, m[1] * k];
};
export const ribbons = (pieces: { a: Spot; b: Spot; wide: number }[]): Ribbon[] => {
  const meets = (k: number) =>
      k > 0 &&
      k < pieces.length &&
      Math.hypot(pieces[k].a[0] - pieces[k - 1].b[0], pieces[k].a[1] - pieces[k - 1].b[1]) < 0.01 &&
      pieces[k].wide === pieces[k - 1].wide,
    way = pieces.map((p) => unit(p.a, p.b));
  return pieces.map(({ a, b, wide }, k) => {
    const from = joint(meets(k) ? way[k - 1] : way[k], way[k]),
      to = joint(way[k], meets(k + 1) ? way[k + 1] : way[k]),
      half = wide / 2,
      off = (p: Spot, n: Spot, s: number): Spot => [p[0] + n[0] * half * s, p[1] + n[1] * half * s];
    return { a, b, left: [off(a, from, 1), off(b, to, 1)], right: [off(a, from, -1), off(b, to, -1)] };
  });
};
const cut = (shape: Spot[], far: (p: Spot) => number): [Spot[], Spot[]] => {
  const under: Spot[] = [],
    over: Spot[] = [];
  shape.forEach((p, k) => {
    const q = shape[(k + 1) % shape.length],
      s = far(p),
      t = far(q);
    if (s <= NONE) under.push(p);
    if (s >= -NONE) over.push(p);
    if ((s < -NONE && t > NONE) || (s > NONE && t < -NONE)) {
      const m = s / (s - t),
        c: Spot = [p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m];
      under.push(c);
      over.push(c);
    }
  });
  return [under, over];
};
const area = (s: Spot[]) =>
  Math.abs(
    s.reduce((sum, p, k) => {
      const q = s[(k + 1) % s.length];
      return sum + p[0] * q[1] - q[0] * p[1];
    }, 0),
  ) / 2;
/** Cuts a shape along the lines of the ground mesh, so that every part lies on one of its triangles. */
export const along = (shape: Spot[]): Spot[][] =>
  [(p: Spot) => p[0], (p: Spot) => p[1], (p: Spot) => p[0] + p[1]].reduce<Spot[][]>(
    (parts, rule) =>
      parts.flatMap((part) => {
        const out: Spot[][] = [],
          last = Math.ceil(Math.max(...part.map(rule)) / STEP - NONE);
        let rest = part;
        for (let k = Math.floor(Math.min(...part.map(rule)) / STEP + NONE) + 1; k < last && rest.length > 2; k += 1) {
          const [under, over] = cut(rest, (p) => rule(p) - k * STEP);
          out.push(under);
          rest = over;
        }
        return [...out, rest].filter((s) => s.length > 2 && area(s) > 1e-6);
      }),
    [shape],
  );
/** Height of the ground as its mesh draws it: two flat triangles to a square, not a curved one. Past the edge the last triangle goes on. */
export const facet = (G: ArrayLike<number>, n: number, x: number, y: number): number => {
  const u = x / STEP,
    v = y / STEP,
    a = Math.max(0, Math.min(n - 2, Math.floor(u))),
    b = Math.max(0, Math.min(n - 2, Math.floor(v))),
    p = u - a,
    q = v - b,
    o = b * n + a;
  return p + q <= 1
    ? G[o] + (G[o + 1] - G[o]) * p + (G[o + n] - G[o]) * q
    : G[o + n + 1] + (G[o + n] - G[o + n + 1]) * (1 - p) + (G[o + 1] - G[o + n + 1]) * (1 - q);
};
