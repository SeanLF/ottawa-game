import { offsetPolygon, type Point, type Rings } from "@matthewjacobson/str8";

export type { Point, Rings };
export const area = (ring: Point[]) =>
  ring.reduce((sum, p, k) => {
    const q = ring[(k + 1) % ring.length];
    return sum + p[0] * q[1] - p[1] * q[0];
  }, 0) / 2;
export const within = (rings: Rings, x: number, y: number) => {
  let odd = false;
  for (const ring of rings)
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
      const [ax, ay] = ring[k],
        [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
  return odd;
};
export const gap = (rings: Rings, x: number, y: number) => {
  let least = Infinity;
  for (const ring of rings)
    for (let k = 0; k < ring.length; k += 1) {
      const [ax, ay] = ring[k],
        [bx, by] = ring[(k + 1) % ring.length],
        dx = bx - ax,
        dy = by - ay,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      least = Math.min(least, Math.hypot(x - ax - dx * u, y - ay - dy * u));
    }
  return least;
};
export const keep = (poly: Point[], side: (p: Point) => number): Point[] => {
  const out: Point[] = [];
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length],
      a = side(p),
      b = side(q);
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out.length > 2 && Math.abs(area(out)) > 1e-4 ? out : [];
};
export const outlines = (triangles: number[][]): Rings[] => {
  const edges = new Map<string, [string, string]>(),
    name = (t: number[], q: number) => `${t[(q % 3) * 2]},${t[(q % 3) * 2 + 1]}`;
  for (const t of triangles)
    for (let q = 0; q < 3; q += 1) {
      const a = name(t, q),
        b = name(t, q + 1);
      if (!edges.delete(`${b}>${a}`)) edges.set(`${a}>${b}`, [a, b]);
    }
  const next = new Map<string, string[]>();
  for (const [a, b] of edges.values()) next.set(a, [...(next.get(a) ?? []), b]);
  const rings: Point[][] = [];
  for (const from of next.keys())
    while (next.get(from)?.length) {
      const ring: Point[] = [];
      for (let at = from, to = next.get(at)?.pop(); to; at = to, to = next.get(at)?.pop()) {
        ring.push(at.split(",").map(Number) as Point);
        if (to === from) break;
      }
      if (ring.length > 2) rings.push(ring);
    }
  const outer = rings.filter((r) => area(r) > 0),
    holes = rings.filter((r) => area(r) < 0);
  return outer.map((o) => [
    o,
    ...holes.filter((h) =>
      within([o], ...h.reduce<Point>((s, p) => [s[0] + p[0] / h.length, s[1] + p[1] / h.length], [0, 0])),
    ),
  ]);
};
const straight = (ring: Point[], loose: number): Point[] => {
  let out = ring;
  for (let done = false; !done && out.length > 3; ) {
    done = true;
    for (let k = 0; k < out.length; k += 1) {
      const a = out[(k + out.length - 1) % out.length],
        b = out[k],
        c = out[(k + 1) % out.length],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < loose) {
        out = out.filter((_, i) => i !== k);
        done = false;
        break;
      }
    }
  }
  return out;
};
/** str8 computes exactly: a corner with a long binary fraction can keep it busy for ever, one on a grid of a millimetre takes milliseconds. */
export const snapped = (rings: Rings): Rings =>
  rings.map((r) =>
    r
      .map(([x, y]): Point => [Math.round(x * 1024) / 1024, Math.round(y * 1024) / 1024])
      .filter((p, k, all) => {
        const q = all[(k + 1) % all.length];
        return p[0] !== q[0] || p[1] !== q[1];
      }),
  );
const moved = (ring: Point[], by: number): Point[] | null => {
  const made = offsetPolygon(snapped([ring]), [Math.abs(by)], { exterior: by > 0 })?.contours[0] ?? [],
    rings = made.map(({ outer }) =>
      Array.from({ length: outer.length / 2 }, (_, k): Point => [outer[k * 2], outer[k * 2 + 1]]),
    );
  return rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? null;
};
const NOTCH = 1.3,
  BUMP = 1,
  YARD = 40;
export const tidy = ([outer, ...holes]: Rings): Rings => {
  let ring = straight(outer, 0.12);
  for (const by of ring.length > 4 ? [NOTCH, -NOTCH - BUMP, BUMP] : []) ring = moved(ring, by) ?? ring;
  if (Math.abs(area(ring)) < Math.abs(area(outer)) * 0.7) ring = straight(outer, 0.12);
  if (area(ring) < 0) ring.reverse();
  return [straight(ring, 0.3), ...holes.filter((h) => Math.abs(area(h)) > YARD).map((h) => straight(h, 0.3))];
};
export const shut = ([outer, ...holes]: Rings, by: number): Rings | null => {
  if (outer.length < 7) return null;
  const wide = moved(straight(outer, 0.12), by),
    back = wide && moved(wide, -by);
  if (!back) return null;
  if (area(back) < 0) back.reverse();
  const more = area(back) - Math.abs(area(outer));
  return more < 0.8 || more > Math.abs(area(outer)) * 0.35
    ? null
    : [straight(back, 0.05), ...holes.filter((h) => Math.abs(area(h)) > YARD)];
};
export const runs = (ring: Point[], old: Rings): [Point, Point][] =>
  ring.flatMap((p, k): [Point, Point][] => {
    const q = ring[(k + 1) % ring.length],
      n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.4)),
      at = (t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t],
      out: [Point, Point][] = [];
    for (let i = 0, from = -1; i <= n; i += 1) {
      const open = i < n && gap(old, ...at((i + 0.5) / n)) > 0.15;
      if (open && from < 0) from = i;
      if (!open && from >= 0) {
        out.push([at(from / n), at(i / n)]);
        from = -1;
      }
    }
    return out;
  });
export const boxed = (ring: Point[], inside: (p: Point) => boolean): Point[] | null => {
  const full = Math.abs(area(ring));
  let best: ((by: number) => Point[]) | null = null,
    least = Infinity,
    inset = 0;
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 1) return;
    const dx = (q[0] - p[0]) / l,
      dy = (q[1] - p[1]) / l,
      us = ring.map(([x, y]) => x * dx + y * dy),
      vs = ring.map(([x, y]) => y * dx - x * dy),
      u0 = Math.min(...us),
      u1 = Math.max(...us),
      v0 = Math.min(...vs),
      v1 = Math.max(...vs),
      size = (u1 - u0) * (v1 - v0);
    if (size >= least) return;
    least = size;
    const sum = u1 - u0 + v1 - v0;
    inset = Math.max(0, (sum - Math.sqrt(Math.max(0, sum * sum - 4 * (size - full * 1.04)))) / 4);
    best = (by) =>
      (
        [
          [u0 + by, v0 + by],
          [u1 - by, v0 + by],
          [u1 - by, v1 - by],
          [u0 + by, v1 - by],
        ] as Point[]
      ).map(([u, v]) => [u * dx - v * dy, u * dy + v * dx]);
  });
  const make = best as ((by: number) => Point[]) | null;
  if (!make || full / least < 0.74) return null;
  for (let by = inset; by < inset + 3; by += 0.6) {
    const box = make(by),
      size = area(box);
    if (size < full * 0.72) return null;
    if (
      box.every((p, k) =>
        [0, 0.2, 0.4, 0.6, 0.8].every((t) => {
          const q = box[(k + 1) % 4];
          return inside([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }),
      )
    )
      return box;
  }
  return null;
};
export const largest = (free: boolean[][], widest = Infinity, deepest = Infinity) => {
  let best = { row: 0, column: 0, rows: 0, columns: 0 };
  const up = free[0]?.map(() => 0) ?? [];
  free.forEach((line, row) => {
    line.forEach((ok, k) => {
      up[k] = ok ? up[k] + 1 : 0;
    });
    for (let from = 0; from < up.length; from += 1)
      for (let to = from, rows = Infinity; to < up.length && to - from < widest; to += 1) {
        rows = Math.min(rows, up[to], deepest);
        if (!rows) break;
        const columns = to - from + 1;
        if (rows * columns > best.rows * best.columns) best = { row: row - rows + 1, column: from, rows, columns };
      }
  });
  return best;
};
