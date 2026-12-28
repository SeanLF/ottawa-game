import { ShapeUtils, Vector2 } from "three";
import { penOf } from "./bands.ts";
import type { Point } from "./classic.ts";
import type { sheet } from "./sheet.ts";
import list from "./shelters.json" with { type: "json" };
interface Own {
  dome?: number;
  post?: Point;
  tile?: Point;
  seat?: Point;
  panel?: Point;
  every?: number;
  steep?: number;
  eave?: number;
  name?: string;
}
interface Row {
  own: number;
  kind: string;
  name: string | null;
  at: Point;
  z: number;
  turn: number;
  long: number;
  wide: number;
  ring: Point[];
}

type Foot = [number, number, ...(number | number[])[]];
const DARK = [0.035, 0.038, 0.042],
  WOOD = [0.34, 0.205, 0.11],
  PALE = [0.46, 0.31, 0.18],
  TILES = [
    [0.2, 0.13, 0.085],
    [0.085, 0.15, 0.11],
    [0.13, 0.135, 0.14],
  ];
const OWN: Record<number, Own> = {
  198326714: {
    post: [0.3, 0.335, 0.265],
    tile: [0.13, 0.135, 0.14],
    seat: [0.13, 0.035, 0.03],
    panel: [0.62, 0.58, 0.44],
    every: 1.25,
    steep: 0.62,
    eave: 3.1,
    name: "Summer Pavilion",
  },
  780983010: { dome: 3.4, post: [0.47, 0.46, 0.43], tile: [0.075, 0.235, 0.205], eave: 2.9 },
};
const frame = ({ at: [x, y], z, turn }: { at: Point; z: number; turn: number }) => {
  const t = (turn * Math.PI) / 180,
    [c, k] = [Math.cos(t), Math.sin(t)];
  return {
    p: (u: number, e: number, h: number): Point => [x + u * c - e * k, y + u * k + e * c, z + h],
    u: [c, k, 0],
    n: [-k, c, 0],
  };
};
const pane = (s: ReturnType<typeof sheet>, a: Point, b: Point, c: Point, d: Point, n: Point) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  s.put(
    "glass",
    [a, b, c, d],
    n,
    [
      [0, 0, l, 3],
      [l, 0, l, 3],
      [l, 2, l, 3],
      [0, 2, l, 3],
    ],
    3,
  );
};
const bench = (
  s: ReturnType<typeof sheet>,
  { p, n }: { p: (u: number, e: number, h: number) => Point; n: Point },
  [u0, u1]: number[],
  e: number,
  tone: Point,
  detail: boolean,
) => {
  if (!detail) return;
  for (const k of [-0.15, 0, 0.15])
    s.bar(p(u0, e + k, 0.46), p(u1, e + k, 0.46), 0.13, "plaster", [0, 0, 1], 0.045, tone);
  for (const u of [u0 + 0.2, u1 - 0.2]) s.bar(p(u, e, -0.15), p(u, e, 0.44), 0.34, "plaster", n, 0.06, DARK);
};
const glass = (s: ReturnType<typeof sheet>, row: Row, detail: boolean) => {
  const f = frame(row),
    { p, u, n } = f,
    L = row.long / 2 - 0.08,
    W = row.wide / 2 - 0.08,
    H = 2.42,
    d = penOf(s),
    bays = Math.max(1, Math.round((L * 2) / 1.7)),
    at = (k: number) => -L + (k * L * 2) / bays,
    thin = detail ? 0.07 : 0.1;
  const post = (a: number, e: number) => s.bar(p(a, e, -0.4), p(a, e, H), thin, "plaster", n, thin, DARK),
    rail = (a: Point, b: Point, z: number, tall: number) =>
      s.bar([...a.slice(0, 2), a[2] + z], [...b.slice(0, 2), b[2] + z], 0.05, "plaster", [0, 0, 1], tall, DARK);
  const roof: Point[] = [
      [-L - 0.14, -W - 0.12],
      [L + 0.14, -W - 0.12],
      [L + 0.14, W + 0.3],
      [-L - 0.14, W + 0.3],
    ],
    ring = (z: number): Point[] => roof.map(([a, e]) => p(a, e, z));
  d.face(ring(H + 0.16), [0, 0, 1], "flat", [0.075, 0.08, 0.085]);
  d.face(ring(H).reverse(), [0, 0, -1], "plaster", PALE);
  roof.forEach((_, k) => {
    const [a, b] = [ring(H)[k], ring(H)[(k + 1) % 4]],
      up = (q: Point): Point => [q[0], q[1], q[2] + 0.16],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    d.face([a, b, up(b), up(a)], [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0], "plaster", DARK);
  });
  for (let k = 0; k <= bays; k += detail ? 1 : bays) post(at(k), -W);
  const front = Math.max(1, Math.round((L * 2) / 5));
  for (let k = 0; k <= front; k += 1) post(-L + (k * L * 2) / front, W);
  if (!detail) return;
  const rails: [number, number][] = [
    [0.16, 0.06],
    [H - 0.06, 0.12],
  ];
  for (const [z, tall] of rails) {
    rail(p(-L, -W, 0), p(L, -W, 0), z, tall);
    for (const e of [-L, L]) rail(p(e, -W, 0), p(e, W, 0), z, tall);
  }
  rail(p(-L, W, 0), p(L, W, 0), H - 0.06, 0.12);
  for (let k = 0; k < bays; k += 1)
    pane(
      s,
      p(at(k) + 0.04, -W, 0.2),
      p(at(k + 1) - 0.04, -W, 0.2),
      p(at(k + 1) - 0.04, -W, H - 0.13),
      p(at(k) + 0.04, -W, H - 0.13),
      n,
    );
  const cross = Math.max(1, Math.round((W * 2) / 2));
  for (const e of [-L, L])
    for (let k = 0; k < cross; k += 1) {
      const [a, b]: number[] = [-W + (k * W * 2) / cross + 0.04, -W + ((k + 1) * W * 2) / cross - 0.04];
      pane(s, p(e, a, 0.2), p(e, b, 0.2), p(e, b, H - 0.13), p(e, a, H - 0.13), u);
      if (k) post(e, a - 0.04);
    }
  const seats =
    L > 5.5
      ? [
          [-L * 0.8, -L * 0.8 + 3],
          [L * 0.8 - 3, L * 0.8],
        ]
      : [[-L + 0.5, Math.min(L - 1.1, -L + 3.4)]];
  for (const q of seats) if (q[1] - q[0] > 0.8) bench(s, f, q, -W + 0.32, WOOD, detail);
  const m = [L - 0.05, Math.min(W - 0.15, 0.4)],
    sheet = (e0: number, e1: number, z0: number, z1: number, off: number, look: string | number, tone: Point) =>
      d.face(
        [p(m[0] - off, e0, z0), p(m[0] - off, e1, z0), p(m[0] - off, e1, z1), p(m[0] - off, e0, z1)],
        u.map((v) => -v),
        look,
        tone,
      );
  sheet(m[1] - 0.75, m[1], 0.85, 1.95, 0, "plaster", DARK);
  sheet(m[1] - 0.7, m[1] - 0.05, 0.9, 1.72, 0.01, "plaster", [0.62, 0.61, 0.57]);
  sheet(m[1] - 0.7, m[1] - 0.05, 1.76, 1.9, 0.01, "plaster", [0.4, 0.03, 0.03]);
};
const wider = (ring: Point[], by: number): Point[] =>
  ring.map((q, k) => {
    const [a, b] = [ring[(k - 1 + ring.length) % ring.length], ring[(k + 1) % ring.length]],
      n = [
        [a, q],
        [q, b],
      ].map(([v, w]) => {
        const l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1;
        return [(w[1] - v[1]) / l, (v[0] - w[0]) / l];
      }),
      m = [n[0][0] + n[1][0], n[0][1] + n[1][1]],
      f = by / Math.max(0.5, 1 + n[0][0] * n[1][0] + n[0][1] * n[1][1]);
    return [q[0] + m[0] * f, q[1] + m[1] * f];
  });
const feet = (row: Row): Foot[] => {
  const own = OWN[row.own] ?? {};
  if (own.dome)
    return [0.6, 2.2, 3.7, 5.3].map((t) => [
      row.at[0] + Math.cos(t) * row.long * 0.36,
      row.at[1] + Math.sin(t) * row.long * 0.36,
    ]);
  const ring = wider(row.ring, -0.2),
    out: Foot[] = [],
    every = own.every ?? 4.2;
  let run = Infinity;
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(l / every));
    for (let q = 0; q < n; q += 1) {
      if (run >= 1.2) {
        out.push([
          a[0] + ((b[0] - a[0]) * q) / n,
          a[1] + ((b[1] - a[1]) * q) / n,
          [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          q,
          n,
        ]);
        run = 0;
      }
      run += l / n;
    }
  });
  return out;
};
const roofed = (s: ReturnType<typeof sheet>, row: Row, detail: boolean) => {
  const own = OWN[row.own] ?? {},
    d = penOf(s),
    z = row.z,
    area = Math.abs(ShapeUtils.area(row.ring.map(([x, y]) => new Vector2(x, y)))),
    E = z + (own.eave ?? (area > 70 ? 3 : 2.55)),
    tile: Point = own.tile ?? TILES[row.own % 3],
    wood: Point = own.post ?? WOOD,
    eave: Point[] = wider(row.ring, own.dome ? 0.4 : 0.45),
    flat = area > 150 && !own.dome,
    f = frame(row);
  const side = (list: Point[]) => {
    const [a, b, c] = list,
      u = b.map((v, i) => v - a[i]),
      w = c.map((v, i) => v - a[i]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...n);
    if (l < 1e-5) return;
    const m = n.map((v) => (v / l) * Math.sign(n[2] || 1)),
      walls = list.map((q) => [Math.hypot(q[0] - a[0], q[1] - a[1]), q[2] - z, 1e6, -1e6]);
    d.face(list, m, own.dome ? "plaster" : "slate", tile, walls);
    if (detail)
      d.face(
        list.map((q) => [q[0], q[1], q[2] - 0.12]),
        m.map((v) => -v),
        "plaster",
        wood.map((v) => v * 1.15),
      );
  };
  for (const [x, y] of feet(row)) {
    s.bar(
      [x, y, z - 0.6],
      [x, y, E - 0.05],
      own.dome ? 0.45 : own.every ? 0.15 : 0.18,
      own.dome ? "concrete" : "plaster",
      f.n,
      own.dome ? 0.45 : own.every ? 0.15 : 0.18,
      wood,
    );
    if (own.dome && detail) s.bar([x, y, z - 0.5], [x, y, z + 0.6], 0.72, "concrete", f.n, 0.72, wood);
  }
  eave.forEach((a, k) => {
    const b = eave[(k + 1) % eave.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    d.face(
      [
        [...a, E - 0.16],
        [...b, E - 0.16],
        [...b, E + 0.02],
        [...a, E + 0.02],
      ],
      [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
      "plaster",
      own.dome ? tile : wood,
    );
  });
  if (flat)
    for (const t of ShapeUtils.triangulateShape(
      eave.map(([x, y]) => new Vector2(x, y)),
      [],
    )) {
      const q = t.map((k) => eave[k]);
      d.face(
        q.map((v) => [...v, E + 0.02]),
        [0, 0, 1],
        "flat",
        [0.3, 0.3, 0.29],
      );
      d.face(
        q.map((v) => [...v, E - 0.16]),
        [0, 0, -1],
        "plaster",
        PALE,
      );
    }
  else if (own.dome) {
    const dome = own.dome,
      n = detail ? 6 : 3,
      at = ([x, y]: Point, k: number): Point => {
        const t = (k / n) * Math.PI * 0.5,
          c = Math.cos(t);
        return [row.at[0] + (x - row.at[0]) * c, row.at[1] + (y - row.at[1]) * c, E + dome * Math.sin(t)];
      };
    eave.forEach((a, k) => {
      const b = eave[(k + 1) % eave.length];
      for (let q = 0; q < n; q += 1) {
        side([at(a, q), at(b, q), at(b, q + 1)]);
        if (q < n - 1) side([at(a, q), at(b, q + 1), at(a, q + 1)]);
      }
    });
  } else {
    const half = Math.max(0, (row.long - row.wide) / 2),
      ridge = half < 0.6 ? 0 : half,
      up = E + (own.steep ?? 0.42) * (row.wide / 2 + 0.45),
      top = ([x, y]: Point): Point => {
        const u = Math.max(-ridge, Math.min(ridge, (x - row.at[0]) * f.u[0] + (y - row.at[1]) * f.u[1]));
        return [row.at[0] + f.u[0] * u, row.at[1] + f.u[1] * u, up];
      };
    eave.forEach((a, k) => {
      const b = eave[(k + 1) % eave.length],
        [p, q] = [top(a), top(b)],
        [e, g] = [
          [...a, E + 0.02],
          [...b, E + 0.02],
        ];
      side([e, g, q]);
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) side([e, q, p]);
    });
    if (!ridge && detail) s.bar([...row.at, up - 0.1], [...row.at, up + 0.45], 0.12, "plaster", f.n, 0.12, wood);
  }
  if (!detail) return;
  if (own.panel) {
    const ring = wider(row.ring, -0.2);
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        at = (t: number, h: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z + h],
        gap = 1.25 / l;
      const spans: [number, number][] = [
        [0, 0.5 - gap],
        [0.5 + gap, 1],
      ];
      for (const [t0, t1] of spans) {
        s.bar(at(t0, 0.5), at(t1, 0.5), 0.05, "plaster", [0, 0, 1], 0.72, own.panel);
        for (const h of [0.1, 0.92])
          s.bar(at(t0, h), at(t1, h), 0.13, "plaster", [0, 0, 1], 0.1, h > 0.5 ? own.seat : wood);
      }
      s.bar(at(0, 2.35), at(1, 2.35), 0.1, "plaster", [0, 0, 1], 0.14, wood);
      s.bar(at(0, 2.68), at(1, 2.68), 0.05, "plaster", [0, 0, 1], 0.52, own.panel);
    });
  }
  if (!own.dome)
    for (const e of [-1, 1])
      if (row.wide > 3.8)
        bench(
          s,
          f,
          [-Math.min(1.4, row.long * 0.22), Math.min(1.4, row.long * 0.22)],
          e * (row.wide / 2 - (row.ring.length > 4 ? 1.1 : 0.75)),
          own.seat ?? PALE,
          detail,
        );
};
const strip = ([a, b]: Point[], r = 0.09): Point[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = [((b[1] - a[1]) / l) * r, ((a[0] - b[0]) / l) * r];
  return [
    [a[0] - n[0], a[1] - n[1]],
    [a[0] + n[0], a[1] + n[1]],
    [b[0] + n[0], b[1] + n[1]],
    [b[0] - n[0], b[1] - n[1]],
  ].map((p) => p.map((v) => +v.toFixed(2)));
};
const block = ([x, y]: [number, number, ...unknown[]], r: number): Point[] =>
  [
    [x - r, y - r],
    [x + r, y - r],
    [x + r, y + r],
    [x - r, y + r],
  ].map((p) => p.map((v) => +v.toFixed(2)));
const spots = (row: Row) => {
  const f = frame(row),
    n = Math.max(1, Math.ceil(row.long / Math.max(1.5, row.wide))),
    r = +(row.wide / 2 + 0.5).toFixed(1);
  return Array.from({ length: n }, (_, k) => {
    const [x, y] = f.p(((k + 0.5) / n - 0.5) * (row.long - 0.4), 0, 0);
    return [+x.toFixed(1), +y.toFixed(1), r];
  });
};
const walls = (row: Row): Point[][] => {
  if (row.kind !== "glass") return feet(row).map((p) => block(p, OWN[row.own]?.dome ? 0.36 : 0.12));
  const { p } = frame(row),
    L = row.long / 2 - 0.08,
    W = row.wide / 2 - 0.08;
  return [
    [p(-L, -W, 0), p(L, -W, 0)],
    [p(-L, -W, 0), p(-L, W, 0)],
    [p(L, -W, 0), p(L, W, 0)],
  ].map((e) => strip(e));
};
export const SHELTERS = list.map((row) => ({
  name: row.kind === "glass" ? "Bus shelter" : (OWN[row.own]?.name ?? "Shelter"),
  file: `shelter-${row.own}`,
  x: row.at[0],
  y: row.at[1],
  z: 0,
  r: +(row.long / 2).toFixed(1),
  own: [row.own],
  many: true,
  clears: spots(row),
  free: spots(row),
  ...(row.kind === "glass" && { instead: ["shelter", 8] }),
  walls: walls(row),
  draw: (s: ReturnType<typeof sheet>, _x: number, _y: number, detail: boolean) =>
    (row.kind === "glass" ? glass : roofed)(s, row, detail),
}));
