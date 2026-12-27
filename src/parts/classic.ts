// @ts-nocheck
/** Fronts of classical stone houses: a basement, storeys between flat pilasters, a cornice with blocks, an attic over it. Everything is drawn in the frame of the house: p is [out, along], and place puts it on the map. */
import { ShapeUtils, Vector2 } from "three";
import { lathe } from "./old.ts";
import { cross, unit } from "./sheet.ts";

const minus = (a, b) => a.map((v, k) => v - b[k]),
  dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
/** A frame turned by some degrees with its zero at a place on the map. */
export const frameOf = (degrees, [x0, y0]) => {
  const t = (degrees * Math.PI) / 180,
    c = Math.cos(t),
    k = Math.sin(t);
  return {
    degrees,
    place: ([u, v, z = 0]) => [x0 + u * c - v * k, y0 + u * k + v * c, z],
    way: ([u, v, z = 0]) => [u * c - v * k, u * k + v * c, z],
  };
};
/** The ring moved outwards by d with its corners kept sharp. It runs so that the outside is on the right. */
export const grown = (ring, d) =>
  ring.map((p, k) => {
    const [a, b] = [ring.at(k - 1), ring[(k + 1) % ring.length]],
      n = [
        [a, p],
        [p, b],
      ].map(([q, r]) => {
        const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
        return [(r[1] - q[1]) / l, (q[0] - r[0]) / l];
      }),
      f = d / Math.max(0.3, 1 + n[0][0] * n[1][0] + n[0][1] * n[1][1]);
    return [p[0] + (n[0][0] + n[1][0]) * f, p[1] + (n[0][1] + n[1][1]) * f];
  });
export const sidesOf = (ring) =>
  ring.map((a, k) => {
    const b = ring[(k + 1) % ring.length],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      a,
      b,
      long,
      way: [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
      n: [(b[1] - a[1]) / long, (a[0] - b[0]) / long],
    };
  });
export const pen = (s, frame) => {
  /** Any flat face; it turns itself towards n. */
  const face = (points, n, look, tone, flat = undefined) => {
    const p = points.map(frame.place),
      up = frame.way(n),
      turned = dot(cross(minus(p[1], p[0]), minus(p[2], p[0])), up) < 0,
      wall = flat ?? points.map(() => [0, 0, 1e6, 0]);
    s.put("solid", turned ? p.reverse() : p, unit(up), turned ? [...wall].reverse() : wall, look, tone);
  };
  /** A piece of a wall from u0 to u1 along it and z0 to z1, d in front of it. */
  const plate = ({ a, way, n, long }, u0, u1, z0, z1, d, look, tone, pane = false) => {
    const at = (u, z) => [a[0] + way[0] * u + n[0] * d, a[1] + way[1] * u + n[1] * d, z],
      w = u1 - u0,
      h = z1 - z0;
    face(
      [at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)],
      n,
      look,
      tone,
      pane
        ? [
            [0, 0, w, h],
            [w, 0, w, h],
            [w, h, w, h],
            [0, h, w, h],
          ]
        : [
            [u0, z0, long, 1],
            [u1, z0, long, 1],
            [u1, z1, long, 1],
            [u0, z1, long, 1],
          ],
    );
  };
  /** A block on a wall from depth d0 to d1: its front, its sides and, where wanted, its top and its underside. */
  const block = (w, u0, u1, z0, z1, d0, d1, look, tone, { sides = true, top = false, under = false } = {}) => {
    const at = (u, d, z) => [w.a[0] + w.way[0] * u + w.n[0] * d, w.a[1] + w.way[1] * u + w.n[1] * d, z],
      deep = d1 - d0;
    plate(w, u0, u1, z0, z1, d1, look, tone);
    if (sides)
      for (const [u, e] of [
        [u0, -1],
        [u1, 1],
      ])
        face([at(u, d0, z0), at(u, d1, z0), at(u, d1, z1), at(u, d0, z1)], [w.way[0] * e, w.way[1] * e], look, tone, [
          [0, z0, deep, 1],
          [deep, z0, deep, 1],
          [deep, z1, deep, 1],
          [0, z1, deep, 1],
        ]);
    for (const [z, e, on] of [
      [z1, 1, top],
      [z0, -1, under],
    ])
      if (on)
        face([at(u0, d0, z), at(u1, d0, z), at(u1, d1, z), at(u0, d1, z)], [0, 0, e], look, tone, [
          [u0, 0, deep, 1],
          [u1, 0, deep, 1],
          [u1, deep, deep, 1],
          [u0, deep, deep, 1],
        ]);
  };
  /** A moulding round a ring, or along some of its sides. */
  const belt = (ring, z0, z1, out, look, tone, on = () => true) => {
    const rim = grown(ring, out);
    sidesOf(rim).forEach((w, k) => {
      if (!on(k)) return;
      plate(w, 0, w.long, z0, z1, 0, look, tone);
      const [a, b] = [ring[k], ring[(k + 1) % ring.length]];
      if (out > 0.05)
        for (const [z, e] of [
          [z1, 1],
          [z0, -1],
        ])
          face(
            [
              [...a, z],
              [...b, z],
              [...w.b, z],
              [...w.a, z],
            ],
            [0, 0, e],
            look,
            tone,
            [
              [0, 0, out, 1],
              [w.long, 0, out, 1],
              [w.long, out, out, 1],
              [0, out, out, 1],
            ],
          );
    });
  };
  const lid = (ring, z, look, tone) => {
    for (const t of ShapeUtils.triangulateShape(
      ring.map((p) => new Vector2(...p)),
      [],
    ))
      face(
        t.map((k) => [...ring[k], z]),
        [0, 0, 1],
        look,
        tone,
        t.map((k) => [ring[k][0], ring[k][1], 0, 0]),
      );
  };
  const turned = (p, steps, sides, look, tone, smooth = true) =>
    lathe(s, frame.place(p).slice(0, 2), steps, sides, frame.degrees, look, tone, smooth);
  return { face, plate, block, belt, lid, turned, place: frame.place, way: frame.way };
};
/**
 * One wall. rows are the windows as [sill, head]; the last one stands in the attic, the first one in the basement. style: the heights and the tones of the house.
 * From near the glass lies behind the stone, and pilasters stand between the windows; from far everything is flat.
 */
export const front = (
  draw,
  w,
  { bays, end = 1.5, wide = 1.45, skip = () => false },
  { plinth, order, attic, top, rows, stone, base, sash },
  detail,
) => {
  const { plate, block, face } = draw,
    each = (w.long - 2 * end) / Math.max(bays, 1),
    mid = (k) => end + (k + 0.5) * each,
    half = Math.min(wide, each * 0.6) / 2,
    out = (z) => (z < plinth ? 0.12 : 0),
    skin = (z) => (z < plinth ? ["masonry:0", base] : ["masonry:3", stone]);
  if (!detail || !bays) {
    plate(w, 0, w.long, -4, plinth, 0.12, ...skin(0));
    plate(w, 0, w.long, plinth, top, 0, ...skin(top));
  }
  if (!bays) return;
  if (!detail) {
    rows.forEach(([z0, z1], r) => {
      for (let k = 0; k < bays; k += 1)
        if (!skip(k, r)) plate(w, mid(k) - half, mid(k) + half, z0, z1, out(z0) + 0.04, "pane:1", sash, true);
    });
    return;
  }
  let from = -4;
  rows.forEach(([z0, z1], r) => {
    const d = out(z0),
      edges = [0];
    if (from < plinth && z0 > plinth) {
      plate(w, 0, w.long, from, plinth, 0.12, ...skin(0));
      from = plinth;
    }
    plate(w, 0, w.long, from, z0, d, ...skin(z0));
    for (let k = 0; k < bays; k += 1) {
      if (skip(k, r)) continue;
      const [u0, u1] = [mid(k) - half, mid(k) + half],
        at = (u, e, z) => [w.a[0] + w.way[0] * u + w.n[0] * e, w.a[1] + w.way[1] * u + w.n[1] * e, z],
        b = d - 0.32;
      edges.push(u0, u1);
      plate(w, u0, u1, z0, z1, b, "pane:1", sash, true);
      for (const [u, e] of [
        [u0, 1],
        [u1, -1],
      ])
        face([at(u, b, z0), at(u, d, z0), at(u, d, z1), at(u, b, z1)], [w.way[0] * e, w.way[1] * e], ...skin(z0), [
          [0, z0, 0.3, 1],
          [0.3, z0, 0.3, 1],
          [0.3, z1, 0.3, 1],
          [0, z1, 0.3, 1],
        ]);
      face([at(u0, b, z1), at(u1, b, z1), at(u1, d, z1), at(u0, d, z1)], [0, 0, -1], ...skin(z0));
      if (z0 > plinth)
        block(w, u0 - 0.12, u1 + 0.12, z0 - 0.18, z0, b, d + 0.1, ...skin(z0), { sides: false, top: true });
      else face([at(u0, b, z0), at(u1, b, z0), at(u1, d, z0), at(u0, d, z0)], [0, 0, 1], ...skin(z0));
    }
    edges.push(w.long);
    for (let k = 0; k < edges.length; k += 2)
      if (edges[k + 1] - edges[k] > 0.01) plate(w, edges[k], edges[k + 1], z0, z1, d, ...skin(z0));
    from = z1;
  });
  plate(w, 0, w.long, from, top, 0, ...skin(top));
  const strip = Math.min(0.82, each - half * 2 - 0.4);
  if (strip > 0.3)
    for (let k = 0; k <= bays; k += 1) {
      const u = Math.min(w.long - strip / 2 - 0.35, Math.max(strip / 2 + 0.35, end + k * each));
      block(w, u - strip / 2, u + strip / 2, plinth + 0.5, order - 0.45, 0, 0.16, "masonry:3", stone);
      block(w, u - strip / 2 - 0.09, u + strip / 2 + 0.09, plinth, plinth + 0.5, 0, 0.24, "masonry:3", stone, {
        top: true,
      });
      block(w, u - strip / 2 - 0.1, u + strip / 2 + 0.1, order - 0.45, order, 0, 0.28, "masonry:3", stone, {
        under: true,
      });
      block(w, u - strip / 2, u + strip / 2, attic + 0.1, top - 0.8, 0, 0.1, "masonry:3", stone);
    }
};
/** The mouldings of the whole house: over the basement, the great cornice with its blocks, and the edge of the attic. on picks the sides that are seen. */
export const cornices = (draw, ring, { plinth, order, attic, top, stone, base }, detail, on = () => true) => {
  const { belt, block } = draw;
  if (detail) {
    belt(ring, plinth - 0.28, plinth, 0.24, "masonry:0", base, on);
    belt(ring, order, order + 0.4, 0.14, "masonry:3", stone, on);
    belt(ring, attic - 0.95, attic - 0.7, 0.3, "masonry:3", stone, on);
  }
  belt(ring, attic - 0.5, attic, 0.85, "masonry:3", stone, on);
  belt(ring, top - 0.75, top - 0.5, 0.3, "masonry:3", stone, detail ? on : () => false);
  belt(ring, top - 0.12, top + 0.05, 0.14, "masonry:3", stone, detail ? on : () => false);
  if (detail)
    sidesOf(ring).forEach((w, k) => {
      if (!on(k)) return;
      const n = Math.max(1, Math.round((w.long + 1) / 0.62));
      for (let q = 0; q < n; q += 1) {
        const u = -0.5 + ((q + 0.5) * (w.long + 1)) / n;
        block(w, u - 0.14, u + 0.14, attic - 0.72, attic - 0.48, 0.1, 0.66, "masonry:3", stone, { under: true });
      }
    });
};
/** A round column with a base and a head with two scrolls, for a front that looks along n. */
export const column = (draw, p, z0, z1, r, n, tone, detail) => {
  const { turned, block } = draw;
  turned(
    p,
    detail
      ? [
          [r * 1.35, z0],
          [r * 1.35, z0 + 0.22],
          [r * 1.12, z0 + 0.42],
          [r, z0 + 0.5],
          [r * 0.98, z0 + (z1 - z0) * 0.4],
          [r * 0.84, z1 - 0.6],
        ]
      : [
          [r * 1.1, z0],
          [r * 0.84, z1 - 0.3],
        ],
    detail ? 16 : 6,
    "plaster",
    tone,
  );
  const w = { a: p, way: [-n[1], n[0]], n, long: 1 };
  if (!detail) return;
  for (const e of [-1, 1])
    block(w, e * r * 0.95 - 0.2, e * r * 0.95 + 0.2, z1 - 0.62, z1 - 0.2, -r * 0.85, r * 0.95, "plaster", tone, {
      under: true,
    });
  block(w, -r * 1.15, r * 1.15, z1 - 0.3, z1, -r * 1.05, r * 1.05, "plaster", tone, { under: true });
};
