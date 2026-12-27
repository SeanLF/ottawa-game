// @ts-nocheck
/** Curved skins, slabs of any outline and clear balustrades, for buildings that are no boxes. A line runs with the outside on its right, a ring against the clock. */
import { ShapeUtils, Vector2 } from "three";
import { cross, dot, unit } from "./sheet.ts";

const minus = (a, b) => a.map((v, k) => v - b[k]),
  size = (ring) =>
    ring.reduce((n, [x, y], k) => {
      const [u, v] = ring[(k + 1) % ring.length];
      return n + x * v - u * y;
    }, 0) / 2;
export const range = (n) => Array.from({ length: n }, (_, k) => k);
export const against = (ring) => (size(ring) < 0 ? [...ring].reverse() : ring);
/** A flat face that turns itself towards n. */
export const facing = (s, points, n, look, tone, wall = points.map(([x, y]) => [x, y, 9, 1]), kind = "solid") => {
  const back = dot(cross(minus(points[1], points[0]), minus(points[2], points[0])), n) < 0,
    turn = (l) => (back ? [...l].reverse() : l);
  s.put(kind, turn(points), unit(n), turn(wall), look, tone);
};
/** A bent skin over rows of points, the lowest row first, with soft light over its bends. */
export const draped = (s, net, look, tone) => {
  const rows = net.length,
    wide = net[0].length,
    far = net[0].reduce((out, p, k) => {
      out.push(k ? out[k - 1] + Math.hypot(p[0] - net[0][k - 1][0], p[1] - net[0][k - 1][1]) : 0);
      return out;
    }, []),
    way = (r, k) =>
      unit(
        cross(
          minus(net[r][Math.min(wide - 1, k + 1)], net[r][Math.max(0, k - 1)]),
          minus(net[Math.min(rows - 1, r + 1)][k], net[Math.max(0, r - 1)][k]),
        ),
      );
  const ups = net.map((row, r) => row.map((_, k) => way(r, k)));
  for (const r of range(rows - 1))
    for (const k of range(wide - 1)) {
      const at = [
          [r, k],
          [r, k + 1],
          [r + 1, k + 1],
          [r + 1, k],
        ],
        p = at.map(([a, b]) => net[a][b]);
      s.put(
        "solid",
        p,
        unit(cross(minus(p[1], p[0]), minus(p[3], p[0]))),
        at.map(([a, b]) => [far[b], net[a][b][2], far.at(-1), 1]),
        look,
        tone,
        at.map(([a, b]) => ups[a][b]),
      );
    }
};
/** A level face of any outline, seen from above or from below. */
export const level = (s, ring, z, look, tone, { under = false, holes = [] } = {}) => {
  const all = [ring, ...holes].flat(),
    v = (l) => l.map(([x, y]) => new Vector2(x, y));
  for (const t of ShapeUtils.triangulateShape(v(ring), holes.map(v)))
    facing(
      s,
      t.map((k) => [all[k][0], all[k][1], typeof z === "function" ? z(...all[k]) : z]),
      [0, 0, under ? -1 : 1],
      look,
      tone,
    );
};
/** Walls along a line. z0 and z1 are heights, or tell them for a place. each: every piece counts as a wall of its own, as panes need it; sheet: all of it is one wall of glass, so high. */
export const upright = (
  s,
  line,
  z0,
  z1,
  look,
  tone,
  { closed = false, each = false, sheet = 0, kind = "solid", back = false } = {},
) => {
  const all = closed ? [...line, line[0]] : line,
    h = (z, p) => (typeof z === "function" ? z(p[0], p[1]) : z);
  let u = 0;
  const long = all.slice(1).reduce((n, b, k) => n + Math.hypot(b[0] - all[k][0], b[1] - all[k][1]), 0);
  for (const k of range(all.length - 1)) {
    const [a, b] = [all[k], all[k + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.02) continue;
    const [p, q, r, t] = [h(z0, a), h(z0, b), h(z1, b), h(z1, a)],
      n = [((b[1] - a[1]) / l) * (back ? -1 : 1), ((a[0] - b[0]) / l) * (back ? -1 : 1), 0],
      [u0, u1, w, foot, high] = sheet
        ? [u, u + l, long, z0, sheet]
        : each || kind === "glass"
          ? [0, l, l, Math.min(p, q), kind === "glass" ? 3 : Math.max(r, t) - Math.min(p, q)]
          : [u, u + l, long, 0, 1];
    facing(
      s,
      [
        [a[0], a[1], p],
        [b[0], b[1], q],
        [b[0], b[1], r],
        [a[0], a[1], t],
      ],
      n,
      look,
      tone,
      [
        [u0, p - foot, w, high],
        [u1, q - foot, w, high],
        [u1, r - foot, w, high],
        [u0, t - foot, w, high],
      ],
      kind,
    );
    u += l;
  }
};
/** A body with straight walls over an outline. */
export const body = (s, ring, z0, z1, look, tone, { top = [look, tone], under = null, holes = [] } = {}) => {
  upright(s, against(ring), z0, z1, look, tone, { closed: true });
  if (top) level(s, ring, z1, ...top, { holes });
  if (under) level(s, ring, z0, ...under, { under: true });
};
/** A balustrade of clear glass with a slim cap of steel. */
export const clear = (s, line, z, high, fine, cap = [0.2, 0.21, 0.21]) => {
  upright(s, line, z, z + high, 3, undefined, { kind: "glass" });
  if (fine)
    for (const k of range(line.length - 1)) {
      const [a, b] = [line[k], line[k + 1]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05)
        s.bar([a[0], a[1], z + high], [b[0], b[1], z + high], 0.05, "steel", [0, 0, 1], 0.04, cap);
    }
};
/** The ring with round corners: how far each of them is cut. */
export const rounded = (ring, cuts, n = 5) =>
  ring.flatMap((p, k) => {
    const [a, b] = [ring.at(k - 1), ring[(k + 1) % ring.length]],
      reach = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]),
      d = Math.min(Array.isArray(cuts) ? cuts[k] : cuts, 0.46 * reach(a), 0.46 * reach(b)),
      [e, f] = [a, b].map((q) => [0, 1].map((i) => p[i] + ((q[i] - p[i]) * d) / reach(q)));
    return range(n + 1).map((m) => {
      const t = m / n;
      return [0, 1].map((i) => e[i] * (1 - t) ** 2 + 2 * p[i] * t * (1 - t) + f[i] * t * t);
    });
  });
/** The same line in pieces no longer than step. */
export const pieces = (line, step) =>
  line.flatMap((a, k) => {
    const b = line[k + 1];
    if (!b) return [a];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return range(n).map((m) => [0, 1].map((i) => a[i] + ((b[i] - a[i]) * m) / n));
  });
/** A smooth ring through a few places. */
export const smooth = (ring, each = 4) =>
  ring.flatMap((b, k) => {
    const [a, c, d] = [ring.at(k - 1), ring[(k + 1) % ring.length], ring[(k + 2) % ring.length]];
    return range(each).map((n) => {
      const t = n / each;
      return [0, 1].map(
        (i) =>
          0.5 *
          (2 * b[i] +
            (c[i] - a[i]) * t +
            (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
            (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3),
      );
    });
  });
/** A box pushed out of a wall with one great window: frame turns [along, out] into a place on the map, rim is the width of its edge. */
export const showcase = (
  s,
  frame,
  [u0, u1],
  [v0, v1],
  [z0, z1],
  { rim = 0.8, deep = 0.7, look = "bronze", tone, pane = "curtain:7", top = [look, tone] },
) => {
  const at = (u, v, z) => [...frame(u, v), z],
    out = minus(at(0, 1, 0), at(0, 0, 0)),
    side = minus(at(1, 0, 0), at(0, 0, 0)),
    minusOf = (n) => n.map((v) => -v),
    [a, b, c, d] = [u0 + rim, u1 - rim, z0 + rim, z1 - rim],
    w = v1 - deep;
  facing(s, [at(u0, v0, z1), at(u1, v0, z1), at(u1, v1, z1), at(u0, v1, z1)], [0, 0, 1], ...top);
  facing(s, [at(u0, v0, z0), at(u1, v0, z0), at(u1, v1, z0), at(u0, v1, z0)], [0, 0, -1], look, tone);
  for (const [u, n] of [
    [u0, minusOf(side)],
    [u1, side],
  ])
    facing(s, [at(u, v0, z0), at(u, v1, z0), at(u, v1, z1), at(u, v0, z1)], n, look, tone);
  for (const [p, q, r, t] of [
    [u0, u1, z0, c],
    [u0, u1, d, z1],
    [u0, a, c, d],
    [b, u1, c, d],
  ])
    facing(s, [at(p, v1, r), at(q, v1, r), at(q, v1, t), at(p, v1, t)], out, look, tone);
  for (const [u, n] of [
    [a, side],
    [b, minusOf(side)],
  ])
    facing(s, [at(u, w, c), at(u, v1, c), at(u, v1, d), at(u, w, d)], n, look, tone);
  for (const [z, n] of [
    [c, 1],
    [d, -1],
  ])
    facing(s, [at(a, w, z), at(b, w, z), at(b, v1, z), at(a, v1, z)], [0, 0, n], look, tone);
  const l = b - a,
    h = d - c;
  facing(s, [at(a, w, c), at(b, w, c), at(b, w, d), at(a, w, d)], out, pane, undefined, [
    [0, 0, l, h],
    [l, 0, l, h],
    [l, h, l, h],
    [0, h, l, h],
  ]);
};
/** A low mound of leaves in a planter, soft and uneven. */
export const shrub = (s, [x, y, z], r, seed, fine) => {
  const n = fine ? 8 : 4,
    dice = (k) => {
      const v = Math.sin(seed * 12.99 + k * 78.23) * 43758.55;
      return v - Math.floor(v);
    };
  const net = (
    fine
      ? [
          [0.95, 0],
          [1.06, 0.35],
          [0.86, 0.72],
          [0.46, 0.96],
          [0.02, 1.02],
        ]
      : [
          [1, 0],
          [0.8, 0.7],
          [0.02, 1],
        ]
  ).map(([f, h], row) =>
    range(n + 1).map((k) => {
      const j = k % n,
        t = ((j + 0.6 * dice(j)) / n) * Math.PI * 2,
        q = r * f * (0.82 + 0.36 * dice(j));
      return [x + Math.cos(t) * q, y + Math.sin(t) * q, z + h * r * (0.9 + 0.2 * dice(j + 30))];
    }),
  );
  draped(s, net, "grass", [0.055 + 0.04 * dice(3), 0.105 + 0.05 * dice(4), 0.03]);
};
