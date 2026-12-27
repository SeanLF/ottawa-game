import { buildFromPolygon } from "@matthewjacobson/str8";
import earcut from "earcut";
import { hash, low, plots, styleAt } from "./compose.ts";
import { type Field, field, heightIn } from "./field.ts";
import {
  snapped,
  area,
  boxed,
  gap,
  keep,
  largest,
  outlines,
  type Point,
  type Rings,
  tidy,
  within,
  runs,
  shut,
} from "./polygon.ts";

export const LOOK = { shingle: 0, deck: 1, board: 2, trim: 3, panel: 4 } as const;
export interface Ask {
  key: string;
  roofs: Float32Array;
  walls: Float32Array;
  seeds: Float64Array;
  skip: Uint8Array;
  links: Float32Array;
  styles: { timber: number; eave: number }[];
}
export interface Broken {
  key: string;
  broke: string;
}
interface Gable {
  x: number;
  y: number;
  z: number;
  turn: number;
  wide: number;
  tall: number;
  style: number;
  seed: number;
}
export interface Plan {
  key: string;
  at: Float32Array;
  normal: Float32Array;
  face: Float32Array;
  kind: Float32Array;
  mid: Float32Array;
  index: Uint32Array;
  gables: Gable[];
  tops: Float32Array;
  covered: Uint8Array;
  edges: Float32Array;
  links: Link[];
  today: Field;
  dream: Field;
  failed: number;
}
export type Roof = Omit<Plan, "at" | "normal" | "face" | "kind" | "mid" | "index">;
export interface Link {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  wide: number;
  base: number;
  from: number;
  to: number;
  seed: number;
}
type Spot = [x: number, y: number, z: number];
interface Row {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  from: number;
  to: number;
  base: number;
  own: number;
  at: number;
}
interface Body {
  x: number;
  y: number;
  base: number;
  top: number;
  rise: number;
  mid: Point;
  seed: number;
  tone: number;
  wood: number;
  eave: number;
  rows: Row[];
}
interface Side {
  ia: number;
  ib: number;
  a: Point;
  dx: number;
  dy: number;
  long: number;
  slope: number;
  over: number;
  party: boolean;
  rake: { tip: Point; out: Point; tall: number } | null;
  pts: { i: number; p: Point }[];
}
interface Cross {
  u0: number;
  u1: number;
  um: number;
  tall: number;
  deep: number;
  steep: number;
  from: number;
  to: number;
}

const STEP = 2.6,
  SLIT = 2.4,
  THICK = 0.16,
  FASCIA = 0.26,
  RAKE = 0.42,
  BIG = 7.4,
  PITCH = { small: 0.92, tallest: 4.9 },
  SKIRT = { deep: 3, tall: 3 };
const PANEL = { wide: 1.08, tall: 1.76, rows: 4, columns: 14 },
  TABLE = { deep: 1.9, low: 0.4, high: 1.06, pitch: 3.3 };

class Draft {
  at: number[] = [];
  normal: number[] = [];
  face: number[] = [];
  kind: number[] = [];
  mid: number[] = [];
  index: number[] = [];
  tops: number[] = [];
  body!: Body;
  put(poly: Spot[], normal: Spot, uv: Point[], look: number, tone: number, top = this.body.top) {
    const { x, y, base, mid, seed, rise } = this.body,
      o = this.at.length / 3;
    poly.forEach((p, k) => {
      this.at.push(x + p[0], base, -(y + p[1]));
      this.normal.push(normal[0], normal[2], -normal[1]);
      this.face.push(uv[k][0], uv[k][1], top, p[2]);
      this.kind.push(seed, look, tone, 0);
      this.mid.push(...mid);
    });
    for (let k = 2; k < poly.length; k += 1) {
      this.index.push(o, o + k - 1, o + k);
      if (normal[2] > 0.2)
        for (const p of [poly[0], poly[k - 1], poly[k]]) this.tops.push(x + p[0], y + p[1], base + rise + p[2]);
    }
  }
}
const cut = (poly: Point[], c: Cross): Point[][] => {
  const right = (p: Point) => (p[0] - c.um) * (c.deep - c.from) - (c.deep - p[1]) * (c.to - c.um),
    left = (p: Point) => (c.um - p[0]) * (c.deep - c.from) - (c.deep - p[1]) * (c.to - c.um),
    inner = keep(poly, (p) => -right(p));
  return [keep(poly, right), keep(inner, left)].filter((q) => q.length);
};
const hidden = (c: Cross, p: Point, by: number) =>
  p[1] < c.deep + by && Math.abs(p[0] - c.um) < ((c.deep - p[1]) * (c.to - c.um)) / (c.deep - c.from) + by;
const split = (...rings: Rings): Point[][] => {
  const points = rings.flat(),
    starts = rings.slice(0, -1).reduce<number[]>((list, r) => {
      list.push((list.at(-1) ?? 0) + r.length);
      return list;
    }, []),
    t = earcut(points.flat(), starts);
  return Array.from({ length: t.length / 3 }, (_, k) => {
    const tri = [points[t[k * 3]], points[t[k * 3 + 1]], points[t[k * 3 + 2]]];
    return area(tri) < 0 ? tri.reverse() : tri;
  });
};
const place = (s: Side, u: number, h: number): Point => [s.a[0] + s.dx * u - s.dy * h, s.a[1] + s.dy * u + s.dx * h];
const local = (s: Side, [x, y]: Point): Point => [
  (x - s.a[0]) * s.dx + (y - s.a[1]) * s.dy,
  (y - s.a[1]) * s.dx - (x - s.a[0]) * s.dy,
];

const sidesOf = (rings: Rings): { sides: Side[]; most: number } | null => {
  let bones: ReturnType<typeof buildFromPolygon> = null;
  try {
    bones = buildFromPolygon(snapped(rings));
  } catch {
    return null;
  }
  if (!bones) return null;
  const { vertices: v, faces } = bones,
    sides: Side[] = [];
  let most = 0;
  for (let k = 2; k < v.length; k += 3) most = Math.max(most, v[k]);
  for (const f of faces) {
    const k = f.findIndex((i, q) => v[i * 3 + 2] < 1e-3 && v[f[(q + 1) % f.length] * 3 + 2] < 1e-3);
    if (k < 0 || f.length < 3) return null;
    let list = [...f.slice(k), ...f.slice(0, k)].map((i) => ({ i, p: [v[i * 3], v[i * 3 + 1]] as Point }));
    const [a, b] = list,
      far = list.reduce((s, q) => s + (q.p[1] - a.p[1]) * (b.p[0] - a.p[0]) - (q.p[0] - a.p[0]) * (b.p[1] - a.p[1]), 0);
    if (far < 0) list = [b, a, ...list.slice(2).reverse()];
    const [s, e] = list,
      long = Math.hypot(e.p[0] - s.p[0], e.p[1] - s.p[1]);
    if (long < 1e-3) return null;
    sides.push({
      ia: s.i,
      ib: e.i,
      a: s.p,
      dx: (e.p[0] - s.p[0]) / long,
      dy: (e.p[1] - s.p[1]) / long,
      long,
      slope: 1,
      over: 0,
      party: false,
      rake: null,
      pts: list,
    });
  }
  return { sides, most };
};
const rakes = (sides: Side[], wanted: (s: Side) => boolean) => {
  for (const s of [...sides].sort((p, q) => p.long - q.long)) {
    if (s.pts.length !== 3 || s.long < 2.2 || s.long > 17 || !wanted(s)) continue;
    const top = s.pts[2],
      before = sides.find((q) => q.ib === s.ia),
      after = sides.find((q) => q.ia === s.ib);
    if (
      !before ||
      !after ||
      before === after ||
      before.rake ||
      after.rake ||
      ![before, after].every((q) => q.pts.some((w) => w.i === top.i))
    )
      continue;
    const up = local(before, place(s, 1, 0))[1],
      down = local(after, place(s, s.long - 1, 0))[1];
    if (up < 0.2 || down < 0.2) continue;
    const u = (s.long * down) / (up + down),
      tip = place(s, u, 0),
      l = Math.hypot(tip[0] - top.p[0], tip[1] - top.p[1]);
    if (u < 0.22 * s.long || u > 0.78 * s.long || l < 0.05) continue;
    const i = -1 - s.ia,
      reach = s.over ? RAKE : 0,
      on = local(s, top.p)[1],
      out: Point = [tip[0] + ((tip[0] - top.p[0]) * reach) / on, tip[1] + ((tip[1] - top.p[1]) * reach) / on];
    s.rake = { tip, out, tall: u * up };
    s.over = reach;
    for (const q of [before, after]) {
      const from = q === before ? s.ia : top.i,
        k = q.pts.findIndex((w) => w.i === from);
      q.pts.splice(k + 1, 0, { i, p: tip });
    }
  }
};
const mitre = (p: Side, q: Side, op: number, oq: number): Point => {
  const [cx, cy] = q.a,
    det = p.dx * q.dy - p.dy * q.dx,
    most = Math.max(Math.abs(op), Math.abs(oq));
  if (Math.abs(det) < 0.12) return [cx + q.dy * oq, cy - q.dx * oq];
  const x = (oq * p.dx - op * q.dx) / det,
    y = (oq * p.dy - op * q.dy) / det,
    l = Math.hypot(x, y),
    k = l > 2.6 * most ? (2.6 * most) / l : 1;
  return [cx + x * k, cy + y * k];
};
const corner = (p: Side, q: Side): Point => mitre(p, q, p.over, q.over);

const slab = (d: Draft, s: Side, poly: Point[], look: number, tone: number, lift = 0) => {
  const f = Math.hypot(1, s.slope),
    n: Spot = [(s.dy * s.slope) / f, (-s.dx * s.slope) / f, 1 / f];
  d.put(
    poly.map(([u, h]) => [...place(s, u, h), s.slope * h + lift]),
    n,
    poly.map(([u, h]) => [u, h * f]),
    look,
    tone,
  );
};
const under = (d: Draft, s: Side, poly: Point[], lift = 0) => {
  const f = Math.hypot(1, s.slope),
    back = [...poly].reverse();
  d.put(
    back.map(([u, h]) => [...place(s, u, h), s.slope * h - THICK + lift]),
    [(-s.dy * s.slope) / f, (s.dx * s.slope) / f, -1 / f],
    back.map(([u, h]) => [h, u]),
    LOOK.board,
    d.body.wood,
  );
};
const lath = (
  d: Draft,
  a: Spot,
  b: Spot,
  out: Point,
  tall = FASCIA,
  above = 0.03,
  look: number = LOOK.trim,
  tone = d.body.wood,
) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  if (l < 0.02) return;
  d.put(
    [
      [a[0], a[1], a[2] + above - tall],
      [b[0], b[1], b[2] + above - tall],
      [b[0], b[1], b[2] + above],
      [a[0], a[1], a[2] + above],
    ],
    [...out, 0],
    [
      [0, 0],
      [l, 0],
      [l, tall],
      [0, tall],
    ],
    look,
    tone,
  );
};

const KERB = { high: 0.2, wide: 0.28, tall: 0.42 };
const kerb = (d: Draft, rings: Rings, beside: (x: number, y: number) => boolean) => {
  for (const ring of rings) {
    const sides = ring.flatMap((p, k): Side[] => {
      const q = ring[(k + 1) % ring.length],
        long = Math.hypot(q[0] - p[0], q[1] - p[1]),
        dx = (q[0] - p[0]) / long,
        dy = (q[1] - p[1]) / long;
      return long < 0.02
        ? []
        : [
            {
              ia: k,
              ib: k + 1,
              a: p,
              dx,
              dy,
              long,
              slope: 0,
              over: [0.2, 0.5, 0.8].some((t) =>
                beside(p[0] + dx * long * t + dy * 0.7, p[1] + dy * long * t - dx * 0.7),
              )
                ? 0
                : d.body.eave * 0.7,
              party: false,
              rake: null,
              pts: [],
            },
          ];
    });
    sides.forEach((s, k) => {
      const before = sides[(k + sides.length - 1) % sides.length],
        after = sides[(k + 1) % sides.length],
        [a, b, e, f] = [
          corner(before, s),
          corner(s, after),
          mitre(s, after, -KERB.wide, -KERB.wide),
          mitre(before, s, -KERB.wide, -KERB.wide),
        ],
        z = KERB.high,
        up = (p: Point, h = z): Spot => [...p, h],
        w = s.over + KERB.wide;
      d.put(
        [up(a), up(b), up(e), up(f)],
        [0, 0, 1],
        [
          [0, 0],
          [s.long, 0],
          [s.long, w],
          [0, w],
        ],
        LOOK.trim,
        d.body.wood,
      );
      lath(d, up(a), up(b), [s.dy, -s.dx], KERB.tall, 0);
      lath(d, up(e), up(f), [-s.dy, s.dx], KERB.high, 0);
      if (s.over > 0.05)
        d.put(
          [up(b, z - KERB.tall), up(a, z - KERB.tall), up(s.a, z - KERB.tall), up(place(s, s.long, 0), z - KERB.tall)],
          [0, 0, -1],
          [
            [s.long, 0],
            [0, 0],
            [0, s.over],
            [s.long, s.over],
          ],
          LOOK.board,
          d.body.wood,
        );
    });
  }
};

const panels = (d: Draft, s: Side, deep: number, crosses: Cross[]) => {
  const f = Math.hypot(1, s.slope),
    step = PANEL.tall / f,
    shape = [s.pts.map((q) => local(s, q.p))],
    us = shape[0].map((p) => p[0]),
    hs = shape[0].map((p) => p[1]),
    u0 = Math.min(...us),
    h1 = Math.min(Math.max(...hs), deep) - 0.35,
    columns = Math.floor((Math.max(...us) - u0) / PANEL.wide),
    rows = Math.floor((h1 - 0.45) / step),
    start = 0.45 + Math.max(0, h1 - 0.45 - rows * step) / 2;
  if (rows < 1 || columns < 3) return;
  const left = u0 + (Math.max(...us) - u0 - columns * PANEL.wide) / 2;
  const free = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: columns }, (_, c) =>
      [0, 0.5, 1].every((p) =>
        [0, 1].every((q) => {
          const w: Point = [left + (c + p) * PANEL.wide, start + (r + q) * step];
          return within(shape, ...w) && gap(shape, ...w) > 0.28 && !crosses.some((x) => hidden(x, w, 0.35));
        }),
      ),
    ),
  );
  for (let turn = 0; turn < 3; turn += 1) {
    const best = largest(free, PANEL.columns, PANEL.rows);
    if (best.rows * best.columns < 4 || best.columns < 3) return;
    const x0 = left + best.column * PANEL.wide,
      x1 = x0 + best.columns * PANEL.wide,
      y0 = start + best.row * step,
      y1 = y0 + best.rows * step,
      n: Spot = [(s.dy * s.slope) / f, (-s.dx * s.slope) / f, 1 / f],
      ring: Point[] = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      on = (p: Point, by: number): Spot => [...place(s, ...p), s.slope * p[1] + by];
    d.put(
      ring.map((p) => on(p, 0.12)),
      n,
      [
        [0, 0],
        [best.columns, 0],
        [best.columns, best.rows],
        [0, best.rows],
      ],
      LOOK.panel,
      0,
    );
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % 4],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        ou = (q[1] - p[1]) / l,
        oh = -(q[0] - p[0]) / l;
      lath(d, on(p, 0.12), on(q, 0.12), [s.dx * ou - s.dy * oh, s.dy * ou + s.dx * oh], 0.12, 0, LOOK.trim, 9);
    });
    for (let r = best.row; r < best.row + best.rows; r += 1)
      for (let c = best.column; c < best.column + best.columns; c += 1) free[r][c] = false;
  }
};
const tables = (d: Draft, ring: Rings, towers: Rings[]) => {
  const outer = ring[0],
    main = outer
      .map((p, k) => {
        const q = outer[(k + 1) % outer.length];
        return [q[0] - p[0], q[1] - p[1]] as Point;
      })
      .sort((p, q) => Math.hypot(...q) - Math.hypot(...p))[0],
    l = Math.hypot(...main),
    axes: Point[] = [
      [main[0] / l, main[1] / l],
      [-main[1] / l, main[0] / l],
      [-main[0] / l, -main[1] / l],
      [main[1] / l, -main[0] / l],
    ],
    [ex, ey] = axes.sort((p, q) => q[0] - p[0])[0];
  const us = outer.map(([x, y]) => x * ex + y * ey),
    vs = outer.map(([x, y]) => y * ex - x * ey),
    u0 = Math.min(...us),
    v0 = Math.min(...vs),
    columns = Math.floor(Math.max(...us) - u0),
    rows = Math.floor(Math.max(...vs) - v0),
    at = (u: number, v: number): Point => [(u + u0) * ex - (v + v0) * ey, (u + u0) * ey + (v + v0) * ex];
  if (columns * rows > 20000) return;
  const free = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: columns }, (_, c) => {
        const p = at(c + 0.5, r + 0.5);
        return (
          within(ring, ...p) && gap(ring, ...p) > 2.1 && towers.every((t) => !within(t, ...p) && gap(t, ...p) > 2.3)
        );
      }),
    ),
    best = largest(free, 19, 13);
  if (best.columns < 5 || best.rows < 3) return;
  const lines = Math.floor((best.rows - TABLE.deep) / TABLE.pitch) + 1,
    wide = best.columns,
    f = Math.hypot(TABLE.deep, TABLE.high - TABLE.low),
    n: Spot = [(ey * (TABLE.high - TABLE.low)) / f, (-ex * (TABLE.high - TABLE.low)) / f, TABLE.deep / f];
  for (let k = 0; k < lines; k += 1) {
    const v = best.row + k * TABLE.pitch,
      [a, b, c, e] = [
        at(best.column, v),
        at(best.column + wide, v),
        at(best.column + wide, v + TABLE.deep),
        at(best.column, v + TABLE.deep),
      ],
      cells = Math.round(wide / PANEL.wide);
    d.put(
      [
        [...a, TABLE.low],
        [...b, TABLE.low],
        [...c, TABLE.high],
        [...e, TABLE.high],
      ],
      n,
      [
        [0, 0],
        [cells, 0],
        [cells, 1],
        [0, 1],
      ],
      LOOK.panel,
      0,
    );
    lath(d, [...a, TABLE.low], [...b, TABLE.low], [ey, -ex], TABLE.low, 0, LOOK.trim);
    lath(d, [...c, TABLE.high], [...e, TABLE.high], [-ey, ex], TABLE.high, 0, LOOK.board);
    for (const [p, q, z0, z1, w] of [
      [b, c, TABLE.low, TABLE.high, 1],
      [e, a, TABLE.high, TABLE.low, -1],
    ] as const)
      d.put(
        [
          [...p, 0],
          [...q, 0],
          [...q, z1],
          [...p, z0],
        ],
        [ex * w, ey * w, 0],
        [
          [0, 0],
          [TABLE.deep, 0],
          [TABLE.deep, z1],
          [0, z0],
        ],
        LOOK.board,
        d.body.wood,
      );
  }
};

const crossOn = (
  s: Side,
  row: Row,
  body: Body,
  tallest: number,
  styles: Ask["styles"],
): { cross: Cross; style: number; seed: number }[] => {
  const p = local(s, [row.ax - body.x, row.ay - body.y]),
    q = local(s, [row.bx - body.x, row.by - body.y]),
    long = q[0] - p[0];
  if (Math.abs(p[1]) > 0.4 || Math.abs(q[1]) > 0.4 || long < 6.5) return [];
  const n = plots(long),
    shape = [s.pts.map((w) => local(s, w.p))],
    out: { cross: Cross; style: number; seed: number }[] = [];
  for (let k = 0; k < n; k += 1) {
    const seed = body.seed + k * 3.7,
      um = p[0] + ((k + 0.5) * long) / n;
    if (long / n > 19 || hash(seed, 77) > 0.7) continue;
    for (let wide = Math.min((long / n) * 0.84, (2 * tallest) / 0.66, 10.5); wide > 3.6; wide *= 0.82) {
      const tall = Math.min((wide / 2) * Math.min(1, s.slope) * 0.97, tallest),
        deep = tall / s.slope,
        steep = (2 * tall) / wide,
        drop = (s.slope * s.over) / steep,
        cross: Cross = {
          u0: um - wide / 2,
          u1: um + wide / 2,
          um,
          tall,
          deep,
          steep,
          from: -s.over,
          to: um + wide / 2 + drop,
        };
      const ok =
        cross.u0 - drop > 0.1 &&
        cross.to < s.long - 0.1 &&
        within(shape, um, deep + 0.12) &&
        [0.35, 0.7].every(
          (t) =>
            within(shape, um - (wide / 2) * (1 - t) - 0.05, deep * t) &&
            within(shape, um + (wide / 2) * (1 - t) + 0.05, deep * t),
        );
      if (ok) {
        out.push({ cross, style: styleAt(body.seed, k, n, styles.length), seed });
        break;
      }
    }
  }
  return out;
};
const pitched = (
  d: Draft,
  sides: Side[],
  deep: number,
  tallest: number,
  sun: boolean,
  styles: Ask["styles"],
  gables: Gable[],
) => {
  const { body } = d,
    H = body.rise + body.base;
  for (const s of sides) {
    const before = sides.find((q) => q.ib === s.ia),
      after = sides.find((q) => q.ia === s.ib),
      out: Point = [s.dy, -s.dx],
      turn = Math.atan2(s.dy, s.dx);
    if (!before || !after) continue;
    if (s.rake) {
      const slope = before.slope,
        tall = s.rake.tall * slope,
        w = local(s, s.rake.tip)[0],
        row = body.rows.find((r) => {
          const p = local(s, [r.ax - body.x, r.ay - body.y]),
            q = local(s, [r.bx - body.x, r.by - body.y]);
          return Math.abs(p[1]) < 0.6 && Math.abs(q[1]) < 0.6 && p[0] < w && q[0] > w;
        }),
        style = row
          ? styleAt(
              body.seed,
              Math.floor(
                (plots(Math.hypot(row.bx - row.ax, row.by - row.ay)) *
                  (w - local(s, [row.ax - body.x, row.ay - body.y])[0])) /
                  Math.hypot(row.bx - row.ax, row.by - row.ay),
              ),
              plots(Math.hypot(row.bx - row.ax, row.by - row.ay)),
              styles.length,
            )
          : Math.floor(body.seed) % styles.length;
      d.put(
        [
          [...place(s, 0, -0.04), 0],
          [...place(s, s.long, -0.04), 0],
          [...place(s, w, -0.04), tall],
        ],
        [...out, 0],
        [
          [0, 0],
          [s.long, 0],
          [w, tall],
        ],
        LOOK.board,
        styles[style].timber,
      );
      if (!s.party) {
        const [x, y] = place(s, w, 0);
        gables.push({
          x: body.x + x,
          y: body.y + y,
          z: H,
          turn,
          wide: Math.min(w, s.long - w) * 2,
          tall,
          style,
          seed: body.seed,
        });
      }
      continue;
    }
    const a = local(s, corner(before, s)),
      b = local(s, corner(s, after)),
      ends = s.pts.map((q) => local(s, q.p)),
      skirts: Point[][] = [[a, b, [s.long, 0], [0, 0]]],
      edge: [Point, Point, Side][] = [];
    if (before.rake) {
      const tip = local(s, before.rake.tip),
        far = local(s, before.rake.out);
      skirts.push([a, [0, 0], tip, far]);
      edge.push([far, a, before]);
    }
    if (after.rake) {
      const tip = local(s, after.rake.tip),
        far = local(s, after.rake.out);
      skirts.push([[s.long, 0], b, far, tip]);
      edge.push([b, far, after]);
    }
    const crosses = s.party ? [] : body.rows.flatMap((r) => crossOn(s, r, body, tallest, styles)),
      clear = (poly: Point[]) => crosses.reduce<Point[][]>((list, c) => list.flatMap((p) => cut(p, c.cross)), [poly]);
    for (const piece of [...split(ends), ...skirts.flatMap((p) => split(p))].flatMap(clear)) {
      const down = Number.isFinite(deep) ? keep(piece, (p) => deep - p[1]) : piece,
        flat = Number.isFinite(deep) ? keep(piece, (p) => p[1] - deep) : [];
      if (down.length) slab(d, s, down, LOOK.shingle, body.tone);
      if (flat.length)
        d.put(
          flat.map((p) => [...place(s, ...p), s.slope * deep]),
          [0, 0, 1],
          flat,
          LOOK.deck,
          0,
        );
      down.forEach((p, k) => {
        const q = down[(k + 1) % down.length];
        if (Math.abs(p[1] - deep) > 1e-6 || Math.abs(q[1] - deep) > 1e-6 || Math.abs(p[0] - q[0]) < 0.02) return;
        const [l, r] = p[0] < q[0] ? [p[0], q[0]] : [q[0], p[0]],
          z = s.slope * deep;
        lath(d, [...place(s, l, deep - 0.05), z], [...place(s, r, deep - 0.05), z], out, 0.3, 0.2);
        d.put(
          [
            [...place(s, l, deep - 0.05), z + 0.2],
            [...place(s, r, deep - 0.05), z + 0.2],
            [...place(s, r, deep + 0.3), z + 0.2],
            [...place(s, l, deep + 0.3), z + 0.2],
          ],
          [0, 0, 1],
          [
            [l, 0],
            [r, 0],
            [r, 0.35],
            [l, 0.35],
          ],
          LOOK.trim,
          body.wood,
        );
        lath(d, [...place(s, r, deep + 0.3), z], [...place(s, l, deep + 0.3), z], [-out[0], -out[1]], 0.2, 0.2);
      });
    }
    for (const p of skirts.flatMap((p) => split(p)).flatMap(clear)) under(d, s, p);
    const stops = [
        a,
        ...crosses
          .map(({ cross }) => cross)
          .sort((p, q) => p.um - q.um)
          .flatMap((c): Point[] => [
            [c.um * 2 - c.to, -s.over],
            [c.to, -s.over],
          ]),
        b,
      ],
      high = ([u, h]: Point): Spot => [...place(s, u, h), s.slope * h];
    if (s.over > 0.05) for (let k = 0; k < stops.length; k += 2) lath(d, high(stops[k]), high(stops[k + 1]), out);
    for (const [p, q, r] of edge) lath(d, high(p), high(q), [r.dy, -r.dx]);
    for (const { cross: c, style, seed } of crosses) {
      const f = Math.hypot(1, c.steep),
        low1 = -s.slope * s.over,
        l = c.um * 2 - c.to,
        on = (u: number, h: number, z: number): Spot => [...place(s, u, h), z],
        tone = styles[style].timber;
      const A = on(l, c.from, low1),
        F = on(c.um, c.from, c.tall),
        B = on(c.to, c.from, low1),
        C = on(c.um, c.deep, c.tall),
        slant = (c.to - c.um) * f;
      for (const [w, tri, uv] of [
        [
          -1,
          [A, F, C],
          [
            [c.from, 0],
            [c.from, slant],
            [c.deep, slant],
          ],
        ],
        [
          1,
          [F, B, C],
          [
            [c.from, slant],
            [c.from, 0],
            [c.deep, slant],
          ],
        ],
      ] as [number, Spot[], Point[]][]) {
        const n: Spot = [(s.dx * w * c.steep) / f, (s.dy * w * c.steep) / f, 1 / f],
          foot = on(c.um + (w * (c.u1 - c.u0)) / 2, 0, 0),
          ridge = on(c.um, 0, c.tall),
          lower = (p: Spot): Spot => [p[0], p[1], p[2] - THICK],
          eaves = w < 0 ? [A, foot, ridge, F] : [F, ridge, foot, B];
        d.put(tri, n, uv, LOOK.shingle, body.tone);
        d.put(
          eaves.map(lower),
          [-n[0], -n[1], -n[2]],
          [
            [0, 0],
            [0, s.over],
            [slant, s.over],
            [slant, 0],
          ],
          LOOK.board,
          tone,
        );
      }
      lath(d, A, F, out, FASCIA, 0.03, LOOK.trim, tone);
      lath(d, F, B, out, FASCIA, 0.03, LOOK.trim, tone);
      d.put(
        [on(c.u0, -0.04, 0), on(c.u1, -0.04, 0), on(c.um, -0.04, c.tall)],
        [...out, 0],
        [
          [0, 0],
          [c.u1 - c.u0, 0],
          [(c.u1 - c.u0) / 2, c.tall],
        ],
        LOOK.board,
        tone,
      );
      const [x, y] = place(s, c.um, 0);
      gables.push({ x: body.x + x, y: body.y + y, z: H, turn, wide: c.u1 - c.u0, tall: c.tall, style, seed });
    }
    if (sun && s.dx > 0.5)
      panels(
        d,
        s,
        deep,
        crosses.map((c) => c.cross),
      );
  }
};

interface Known {
  box: number[];
  ring: Rings;
  z: number;
  first: boolean;
}
const known = new Map<string, Known[]>();
const around = (key: string): Known[] => {
  const [i, j] = key.split(",").map(Number);
  return [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => known.get(`${i + a},${j + b}`) ?? []));
};
const spanned = (d: Draft, k: Float32Array, all: Known[], styles: Ask["styles"]): Link | null => {
  const [ax, ay, bx, by, wide, base, from, to, seed] = k,
    long = Math.hypot(bx - ax, by - ay),
    dx = (bx - ax) / long,
    dy = (by - ay) / long,
    inside = [
      [ax - dx * 1.8, ay - dy * 1.8],
      [bx + dx * 1.8, by + dy * 1.8],
    ].flatMap(([x, y]) => [-0.45, 0, 0.45].map((s): Point => [x - dy * s * wide, y + dx * s * wide]));
  const room =
      Math.min(
        ...inside.map(([x, y]) =>
          Math.max(
            -Infinity,
            ...all
              .filter(({ box: b, ring }) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && within(ring, x, y))
              .map((o) => o.z),
          ),
        ),
      ) - base,
    pitch = 0.62,
    ridge = (wide / 2) * pitch,
    top = [to, from + 3.3].find((z) => z + ridge + 0.3 < room);
  if (!top) return null;
  d.body = {
    x: ax,
    y: ay,
    base,
    top: 0,
    rise: 0,
    mid: [(ax + bx) / 2, (ay + by) / 2],
    seed,
    tone: Math.floor(hash(seed, 11) * 4),
    wood: styles[Math.floor(seed) % styles.length].timber,
    eave: 0.5,
    rows: [],
  };
  for (const w of [-1, 1]) {
    const s: Side = {
        ia: 0,
        ib: 0,
        a: [(dy * wide * w) / 2 + (w < 0 ? dx * long : 0), (-dx * wide * w) / 2 + (w < 0 ? dy * long : 0)],
        dx: dx * w,
        dy: dy * w,
        long,
        slope: pitch,
        over: 0.5,
        party: false,
        rake: null,
        pts: [],
      },
      sheet: Point[] = [
        [0, -0.5],
        [long, -0.5],
        [long, wide / 2],
        [0, wide / 2],
      ],
      high = (u: number): Spot => [...place(s, u, -0.5), top - 0.5 * pitch];
    slab(d, s, sheet, LOOK.shingle, d.body.tone, top);
    under(
      d,
      s,
      [
        [0, -0.5],
        [long, -0.5],
        [long, 0],
        [0, 0],
      ],
      top,
    );
    lath(d, high(0), high(long), [s.dy, -s.dx]);
  }
  return { ax, ay, bx, by, wide, base, from, to: top, seed };
};
const box = (ring: Point[]) => [
  Math.min(...ring.map((p) => p[0])),
  Math.min(...ring.map((p) => p[1])),
  Math.max(...ring.map((p) => p[0])),
  Math.max(...ring.map((p) => p[1])),
];
/** No wall stands above the roof next to it: splinters in the map data that belong to no roof go, and the rest ends where the roof is. */
const trim = (W: Float32Array, tops: Float32Array, roof: Field, skip: Uint8Array) => {
  for (let k = 0; k < W.length; k += 8) {
    const [ax, ay, bx, by, from, , base, own] = W.subarray(k, k + 8),
      l = Math.hypot(bx - ax, by - ay),
      nx = (0.3 * (by - ay)) / l,
      ny = (0.3 * (ax - bx)) / l;
    if (skip[own] || !tops[k / 8] || l < 0.05) continue;
    const beside = [0.2, 0.5, 0.8].map((t) => {
        const x = ax + (bx - ax) * t,
          y = ay + (by - ay) * t;
        return (
          Math.max(heightIn(roof, x + nx, y + ny) ?? -Infinity, heightIn(roof, x - nx, y - ny) ?? -Infinity) - base
        );
      }),
      line = Math.min(...beside);
    if (tops[k / 8] > line + 0.3) tops[k / 8] = line > low(from) + 0.1 ? line : 0;
  }
};
export const plan = (ask: Ask): Plan => {
  const { roofs: R, walls: W, seeds, styles } = ask,
    d = new Draft(),
    gables: Gable[] = [],
    tops = new Float32Array(W.length / 8),
    covered = new Uint8Array(W.length / 8),
    today: number[] = [],
    mids = Array.from(seeds, () => [0, 0, 0]),
    rows: Row[][] = Array.from(seeds, () => []),
    sheets: Map<number, number[][]>[] = Array.from(seeds, () => new Map());
  let failed = 0;
  for (let k = 0; k < W.length; k += 8) {
    const [ax, ay, bx, by, from, to, base, own] = W.subarray(k, k + 8),
      m = mids[own];
    m[0] += ax;
    m[1] += ay;
    m[2] += 1;
    tops[k / 8] = low(to);
    rows[own].push({ ax, ay, bx, by, from, to, base, own, at: k / 8 });
  }
  for (let k = 0; k < R.length; k += 9) {
    const [ax, ay, bx, by, cx, cy, z, base, own] = R.subarray(k, k + 9),
      sheet = sheets[own];
    if (ask.skip[own]) continue;
    today.push(ax, ay, base + z, bx, by, base + z, cx, cy, base + z);
    d.tops.push(ax, ay, base + low(z), bx, by, base + low(z), cx, cy, base + low(z));
    sheet.set(z, [...(sheet.get(z) ?? []), [ax, ay, bx, by, cx, cy]]);
  }
  known.set(
    ask.key,
    sheets.flatMap((sheet, own) =>
      [...sheet].flatMap(([z, list]) =>
        outlines(list).map(
          (ring): Known => ({
            box: box(ring[0]),
            ring,
            z: (rows[own][0]?.base ?? 0) + low(z),
            first: z === Math.min(...sheet.keys()),
          }),
        ),
      ),
    ),
  );
  const all = around(ask.key),
    others = all.filter((o) => o.first),
    points = (known.get(ask.key) ?? []).flatMap((o) => o.ring[0]),
    here = box(points.length ? points : [[0, 0]]),
    near = others.filter(
      ({ box: b }) => b[0] < here[2] + 2 && b[2] > here[0] - 2 && b[1] < here[3] + 2 && b[3] > here[1] - 2,
    );
  const taken = (x: number, y: number) =>
    near.some(({ box: b, ring }) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && within(ring, x, y));
  sheets.forEach((sheet, own) => {
    const levels = [...sheet.keys()].sort((a, b) => a - b),
      seed = seeds[own],
      roll = (k: number) => hash(seed, k);
    for (let from = 0; from < levels.length; ) {
      let to = from + 1;
      while (to < levels.length && low(levels[to]) - low(levels[from]) < STEP) to += 1;
      const start = levels[from],
        top = levels[to - 1],
        lots = rows[own].filter((r) => r.to === start),
        towers = to < levels.length ? outlines(sheet.get(levels[to]) ?? []) : [],
        style = styles[Math.floor(seed) % styles.length];
      for (const r of rows[own])
        if (r.to > start && r.to <= top) tops[r.at] = 0;
        else if (r.to === start) tops[r.at] = low(top);
      for (const real of outlines(sheet.get(start) ?? [])) {
        const [x, y] = real[0][0],
          shift = (rings: Rings): Rings => rings.map((r) => r.map(([a, b]): Point => [a - x, b - y])),
          base = lots[0]?.base ?? 0,
          mine = lots.filter((r) => gap(real, (r.ax + r.bx) / 2, (r.ay + r.by) / 2) < 0.6);
        d.body = {
          x,
          y,
          base,
          top,
          rise: low(top),
          mid: [mids[own][0] / mids[own][2], mids[own][1] / mids[own][2]],
          seed,
          tone: Math.floor(roll(11) * 4),
          wood: style.timber,
          eave: 0.3 + style.eave * 0.4,
          rows: mine,
        };
        const shape = shift(real);
        if (to - from > 1) {
          for (const t of split(...shape))
            d.put(
              t.map((p): Spot => [...p, 0.01]),
              [0, 0, 1],
              t,
              LOOK.deck,
              0,
            );
          for (const r of mine) {
            const l = Math.hypot(r.bx - r.ax, r.by - r.ay),
              n = plots(l),
              out: Point = [(r.by - r.ay) / l, (r.ax - r.bx) / l];
            for (let k = 0; k < n; k += 1) {
              const at = (t: number): Point => [r.ax + (r.bx - r.ax) * t - x, r.ay + (r.by - r.ay) * t - y],
                a = at(k / n),
                b = at((k + 1) / n),
                drop = low(start) - low(top),
                tone = styles[styleAt(seed, k, n, styles.length)].timber;
              d.put(
                [
                  [...a, drop],
                  [...b, drop],
                  [...b, 0],
                  [...a, 0],
                ],
                [...out, 0],
                [
                  [(k * l) / n, drop],
                  [((k + 1) * l) / n, drop],
                  [((k + 1) * l) / n, 0],
                  [(k * l) / n, 0],
                ],
                LOOK.board,
                tone,
              );
            }
          }
        }
        let clean = tidy(shape);
        const lot = shift(
            outlines(sheet.get(levels[0]) ?? []).find((o) => within(o, ...real[0][0]) || gap(o, ...real[0][0]) < 0.1) ??
              real,
          ),
          box1 =
            clean.length === 1 && (clean[0].length > 14 || (from > 0 && clean[0].length > 4))
              ? boxed(clean[0], (p) => within(lot, ...p) || gap(lot, ...p) < 0.4)
              : null;
        if (box1) clean = [box1];
        const bones = towers.length || clean[0].length > 18 ? null : sidesOf(clean);
        if (!bones) failed += towers.length || clean[0].length > 18 ? 0 : 1;
        const small = bones && bones.most <= BIG,
          flat = !bones || bones.most < 1.3 || (!small && roll(21) < 0.3) || (small && roll(21) < 0.12);
        if (flat) {
          const inner = real[0][0],
            strange = near.filter((o) => !within(o.ring, ...inner) && gap(o.ring, ...inner) > 0.1),
            other = (a: number, b: number) =>
              strange.some(({ box: q, ring }) => a > q[0] && a < q[2] && b > q[1] && b < q[3] && within(ring, a, b));
          const closed = from > 0 ? shut(shape, SLIT) : null,
            open = closed ? runs(closed[0], shape) : [],
            fits = closed && open.every(([[a, b], [c, e]]) => !other((a + c) / 2 + x, (b + e) / 2 + y)),
            edge = fits ? closed : shape;
          if (fits) {
            for (const t of split(...closed))
              d.put(
                t.map((p): Spot => [...p, 0.012]),
                [0, 0, 1],
                t,
                LOOK.deck,
                0,
              );
            const drop = low(Math.min(...lots.map((r) => r.from), start)) - low(top);
            for (const [a, b] of open) {
              const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
              d.put(
                [
                  [...a, drop],
                  [...b, drop],
                  [...b, 0],
                  [...a, 0],
                ],
                [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
                [
                  [0, drop],
                  [l, drop],
                  [l, 0],
                  [0, 0],
                ],
                LOOK.board,
                style.timber,
              );
            }
            for (const r of mine) {
              const m: Point = [(r.ax + r.bx) / 2 - x, (r.ay + r.by) / 2 - y];
              if (within(closed, ...m) && gap(closed, ...m) > 0.15) tops[r.at] = 0;
            }
          }
          kerb(d, edge, (a, b) => other(a + x, b + y));
          for (const r of mine) covered[r.at] = 1;
          if (roll(31) < 0.6) tables(d, edge, towers.map(shift));
          continue;
        }
        const slope = small
            ? Math.min(PITCH.small, PITCH.tallest / bones.most) * (0.82 + 0.18 * roll(41))
            : (SKIRT.tall * (0.85 + 0.3 * roll(41))) / SKIRT.deep,
          deep = small ? Infinity : SKIRT.deep;
        for (const s of bones.sides) {
          s.slope = slope;
          const steps = Math.max(3, Math.ceil(s.long / 1.5)),
            beside = Array.from({ length: steps }, (_, k) => place(s, (s.long * (k + 0.5)) / steps, -0.8)).filter(
              ([a, b]) => taken(a + x, b + y),
            ).length;
          s.party = beside > steps / 2;
          s.over = beside ? 0 : d.body.eave;
        }
        if (small) {
          const hip = roll(51) < 0.25;
          rakes(bones.sides, (s) => s.party || !hip);
        }
        pitched(d, bones.sides, deep, slope * Math.min(deep, bones.most) * 0.93, roll(31) < 0.7, styles, gables);
        for (const r of mine) covered[r.at] = 1;
      }
      from = to;
    }
  });
  trim(W, tops, field(d.tops), ask.skip);
  const edges = W.slice(),
    links: Link[] = [];
  for (let k = 0; k < edges.length; k += 8) {
    edges[k + 4] = low(edges[k + 4]);
    edges[k + 5] = tops[k / 8];
    if (!tops[k / 8]) edges.set([edges[k], edges[k + 1], 1e4, 1e4], k + 2);
  }
  for (let k = 0; k < ask.links.length; k += 9) {
    const l = spanned(d, ask.links.subarray(k, k + 9), all, styles);
    if (l) links.push(l);
  }
  return {
    key: ask.key,
    at: new Float32Array(d.at),
    normal: new Float32Array(d.normal),
    face: new Float32Array(d.face),
    kind: new Float32Array(d.kind),
    mid: new Float32Array(d.mid),
    index: new Uint32Array(d.index),
    gables,
    tops,
    covered,
    edges,
    links,
    today: field(today),
    dream: field(d.tops),
    failed,
  };
};
