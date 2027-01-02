import { normal } from "./footprint-shapes.ts";
import table from "./looks.json" with { type: "json" };

type Point = number[];
type Kind = "solid" | "glass" | "clear" | "lamp";
type Look = string | number;
interface Heap {
  at: number[];
  up: number[];
  wall: number[];
  tone: number[];
  index: number[];
}
interface SheetWall {
  a: Point;
  b: Point;
  down: Point;
  n: Point;
}
interface Mesh {
  at: Point[];
  up: Point[];
  index: number[];
  look: string;
  tone?: number[];
}
const tones: Record<string, number[]> = table.tones,
  looks: string[] = table.looks;

export const cross = (a: Point, b: Point) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  unit = (v: Point) => {
    const l = Math.hypot(...v) || 1;
    return v.map((q) => q / l);
  },
  dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const sheet = (ox: number, oy: number) => {
  const heap: Record<Kind, Heap> = {
    solid: { at: [], up: [], wall: [], tone: [], index: [] },
    glass: { at: [], up: [], wall: [], tone: [], index: [] },
    clear: { at: [], up: [], wall: [], tone: [], index: [] },
    lamp: { at: [], up: [], wall: [], tone: [], index: [] },
  };
  const put = (
    kind: Kind,
    points: Point[],
    n: Point,
    walls: Point[],
    look: Look,
    tone?: number[],
    round: Point[] | undefined = undefined,
  ) => {
    const h = heap[kind],
      o = h.at.length / 3,
      [plain, sort = "0"] = String(look).split(":"),
      c = tone ?? tones[plain] ?? [1, 1, 1],
      id = kind === "glass" ? Number(look) : looks.indexOf(plain) + Number(sort) / 8;
    if (id < 0) throw new Error(`no look ${look}`);
    points.forEach(([x, y, z], k) => {
      h.at.push(x - ox, z, oy - y);
      const m = round?.[k] ?? n;
      h.up.push(m[0], m[2], -m[1]);
      h.wall.push(...walls[k]);
      h.tone.push(...c, id / table.steps);
    });
    for (let k = 2; k < points.length; k += 1) h.index.push(o, o + k - 1, o + k);
  };
  const wall = (kind: Kind, { a, b, down, n }: SheetWall, look: Look, tone: number[] | undefined) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      top = Math.max(a[2], b[2]);
    put(
      kind,
      [[a[0], a[1], down[0]], [b[0], b[1], down[1]], b, a],
      [...n, 0],
      [
        [0, down[0], long, top],
        [long, down[1], long, top],
        [long, b[2], long, top],
        [0, a[2], long, top],
      ],
      look,
      tone,
    );
  };
  const roof = (kind: Kind, list: Point[][], look: Look, tone: number[] | undefined) => {
    const planes = new Map<string, { q: Point[]; n: Point }[]>();
    for (const t of list) {
      let n = normal(t),
        q = t;
      if (n[2] < 0) {
        q = [t[0], t[2], t[1]];
        n = normal(q);
      }
      const key = n.map((v) => v.toFixed(2)).join();
      planes.set(key, [...(planes.get(key) ?? []), { q, n }]);
    }
    for (const same of planes.values()) {
      const [{ n }] = same,
        along = Math.abs(n[2]) > 0.999 ? [1, 0, 0] : unit(cross([0, 0, 1], n)),
        rise = cross(n, along),
        us = same.flatMap(({ q }) => q.map((p) => dot(p, along))),
        vs = same.flatMap(({ q }) => q.map((p) => dot(p, rise))),
        u0 = Math.min(...us),
        v0 = Math.min(...vs),
        wide = Math.max(...us) - u0,
        tall = Math.max(...vs) - v0;
      for (const { q } of same)
        put(
          kind,
          q,
          n,
          q.map((p) => [dot(p, along) - u0, dot(p, rise) - v0, wide, -tall]),
          look,
          tone,
        );
    }
  };
  const bar = (
    a: Point,
    b: Point,
    w: number,
    look: Look,
    up: Point = [0, 0, 1],
    tall: number = w,
    tone: number[] | undefined = undefined,
  ) => {
    const way = unit(b.map((v, k) => v - a[k])),
      side = unit(Math.abs(dot(way, up)) > 0.98 ? cross(way, [1, 0, 0]) : cross(way, up)),
      over = cross(side, way),
      long = Math.hypot(...b.map((v, k) => v - a[k])),
      ring = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([p, q]) => side.map((v, k) => (v * p * w + over[k] * q * tall) / 2));
    ring.forEach((r, k) => {
      const s = ring[(k + 1) % 4],
        n = unit(r.map((v, q) => v + s[q])),
        at = (p: Point, q: Point) => p.map((v, e) => v + q[e]),
        points = [at(a, r), at(b, r), at(b, s), at(a, s)],
        [p, q, e] = points;
      const fine =
        dot(
          cross(
            q.map((v, i) => v - p[i]),
            e.map((v, i) => v - q[i]),
          ),
          n,
        ) > 0;
      const flat = [
        [0, 0, w, long],
        [0, long, w, long],
        [w, long, w, long],
        [w, 0, w, long],
      ];
      put("solid", fine ? points : points.reverse(), n, fine ? flat : flat.reverse(), look, tone);
    });
    const ends: [Point, number][] = [
      [a, -1],
      [b, 1],
    ];
    for (const [p, s] of ends) {
      const q = ring.map((r) => p.map((v, k) => v + r[k])),
        n = way.map((v) => v * s);
      put(
        "solid",
        dot(
          cross(
            q[1].map((v, k) => v - q[0][k]),
            q[2].map((v, k) => v - q[1][k]),
          ),
          n,
        ) > 0
          ? q
          : q.reverse(),
        n,
        [
          [0, 0, w, 0.5],
          [w, 0, w, 0.5],
          [w, tall, w, 0.5],
          [0, tall, w, 0.5],
        ],
        look,
        tone,
      );
    }
  };
  const mesh = ({ at, up, index, look, tone }: Mesh, x: number, y: number) => {
    const h = heap.solid,
      o = h.at.length / 3,
      id = looks.indexOf(look);
    at.forEach((p, k) => {
      h.at.push(p[0] + x - ox, p[2], oy - p[1] - y);
      h.up.push(up[k][0], up[k][2], -up[k][1]);
      h.wall.push(0, 0, 0, 0);
      h.tone.push(...(tone ?? tones[look]), id / table.steps);
    });
    for (const k of index) h.index.push(o + k);
  };
  return { heap, put, wall, roof, bar, mesh };
};
