import { covers, edges, topAt } from "./shape.ts";
import type { sheet } from "./sheet.ts";

type Point = number[];
type WallFace = { a: Point; b: Point; down: Point; n: Point };
type PutFn = (
  kind: "solid" | "glass",
  points: Point[],
  n: Point,
  walls: Point[],
  look: string,
  tone: number[] | undefined,
) => void;
type BarFn = (a: Point, b: Point, w: number, look: string, up: Point, tall: number, tone: number[] | undefined) => void;
type WallFn = (kind: "solid" | "glass", wall: WallFace, look: string | number, tone: number[] | undefined) => void;
interface PutDraw {
  put: PutFn;
}
interface LookDraw {
  put: (
    kind: "solid" | "glass",
    points: Point[],
    n: Point,
    walls: Point[],
    look: string | number,
    tone: number[] | undefined,
  ) => void;
}
interface PartLike {
  ring: Point[];
  holes: Point[][];
  roof: Point[][];
}
interface BarDraw {
  bar: BarFn;
}
interface PutBarDraw extends PutDraw, BarDraw {}
interface WallDraw extends PutBarDraw {
  wall: WallFn;
}
interface Eave {
  a: Point;
  b: Point;
  long: number;
  out: Point;
  steep: number;
}

interface LetterOptions {
  at: Point;
  face: number;
  from: number;
  tone?: number[];
  out?: number;
  look?: string;
  upright?: boolean;
}
interface Lettering {
  points: Point[];
  faces: number[][];
  sides: number[][];
}

const cross = (a: Point, b: Point): Point => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  minus = (a: Point, b: Point): Point => a.map((v, k) => v - b[k]),
  unit = (v: Point): Point => {
    const l = Math.hypot(...v) || 1;
    return v.map((q) => q / l);
  };
const spun = ([u, v]: number[], turn: number): Point => {
  const t = (turn * Math.PI) / 180;
  return [+(u * Math.cos(t) - v * Math.sin(t)).toFixed(2), +(u * Math.sin(t) + v * Math.cos(t)).toFixed(2)];
};
interface FrameSpec {
  uv?: Point;
  span?: Point;
  poly?: Point[];
  face?: number;
  turn?: number;
  [key: string]: unknown;
}
export const framed = (frame: number, { uv, span, poly, ...rest }: FrameSpec) => ({
  ...rest,
  ...(uv && { at: spun(uv, frame) }),
  ...(rest.face !== undefined && { face: rest.face + frame }),
  ...((uv || span) && { turn: (rest.turn ?? 0) + frame }),
  ...(poly && { ring: poly.map((p) => spun(p, frame)) }),
  ...(span && {
    ring: [
      [0, 2],
      [1, 2],
      [1, 3],
      [0, 3],
    ].map(([a, b]) => spun([span[a], span[b]], frame)),
  }),
});
interface TracedSpec {
  at: Point;
  long: number;
  wide: number;
  turn?: number;
  round?: number;
  sides?: number;
  ring?: Point[];
  height?: number;
  [key: string]: unknown;
}
export const traced = ({ at, long, wide, turn = 0, round = 0, sides = 24, ring = undefined, ...rest }: TracedSpec) => {
  const t = (turn * Math.PI) / 180,
    put = (u: number, v: number): Point => [
      +(at[0] + u * Math.cos(t) - v * Math.sin(t)).toFixed(2),
      +(at[1] + u * Math.sin(t) + v * Math.cos(t)).toFixed(2),
    ];
  return {
    holes: [],
    measured: [0, rest.height ?? 0, 0],
    ...rest,
    ring:
      ring ??
      (round
        ? Array.from({ length: sides }, (_, k) => {
            const a = ((k + 0.5) / sides) * Math.PI * 2;
            return put(Math.cos(a) * round, Math.sin(a) * round);
          })
        : [put(-long / 2, -wide / 2), put(long / 2, -wide / 2), put(long / 2, wide / 2), put(-long / 2, wide / 2)]),
  };
};
export const eaves = (parts: PartLike[], part: PartLike, least: number, above = 0): Eave[] =>
  edges(part.roof).rim.flatMap(({ a, b, n }) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long],
      x = (a[0] + b[0]) / 2 + out[0] * 0.5,
      y = (a[1] + b[1]) / 2 + out[1] * 0.5;
    const low = Math.min(...part.roof.flat().map((p) => p[2])),
      steep = (n[0] * out[0] + n[1] * out[1]) / Math.max(n[2], 0.01);
    if (
      long < least ||
      a[2] < above ||
      steep < 0.8 ||
      steep > 8 ||
      Math.abs(a[2] - b[2]) > 0.08 * long ||
      Math.min(a[2], b[2]) > low + 1.5
    )
      return [];
    return parts.some((o) => o !== part && covers(o, x, y) && (topAt(o.roof, x, y) ?? 0) > Math.max(a[2], b[2]) + 0.4)
      ? []
      : [{ a, b, long, out, steep }];
  });
const face = (
  s: PutDraw,
  points: Point[],
  look: string,
  tone: number[] | undefined,
  away: Point,
  flat?: Point[],
): void => {
  const n = unit(cross(minus(points[1], points[0]), minus(points[2], points[0]))),
    sign = n[0] * away[0] + n[1] * away[1] + n[2] * away[2] < 0 ? -1 : 1;
  s.put(
    "solid",
    points,
    n.map((v) => v * sign),
    flat ?? points.map(() => [0, 1, 0.5, 1]),
    look,
    tone,
  );
};
interface DormerSpec {
  every: number;
  wide: number;
  high: number;
  inset?: number;
}
export const dormers = (
  s: PutDraw,
  eave: Eave,
  { every, wide, high, inset = 0.5 }: DormerSpec,
  look: { wall: string; roof: string },
  tones: { wall?: number[]; roof?: number[] },
) => {
  const { a, b, long, out, steep } = eave,
    count = Math.max(1, Math.round(long / every)),
    way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    peak = wide * 0.62;
  for (let k = 0; k < count; k += 1) {
    const u = ((k + 0.5) * long) / count,
      at = (side: number, deep: number, up: number): Point => [
        a[0] + way[0] * (u + side) - out[0] * deep,
        a[1] + way[1] * (u + side) - out[1] * deep,
        a[2] + ((b[2] - a[2]) * u) / long + up,
      ],
      foot = inset * steep,
      top = foot + high,
      w = wide / 2,
      front = [...out, 0];
    face(
      s,
      [
        at(-w, inset, foot - 0.2),
        at(w, inset, foot - 0.2),
        at(w, inset, top),
        at(0, inset, top + peak),
        at(-w, inset, top),
      ],
      look.wall,
      tones.wall,
      front,
    );
    face(
      s,
      [
        at(-w * 0.62, inset - 0.05, foot + 0.35),
        at(w * 0.62, inset - 0.05, foot + 0.35),
        at(w * 0.62, inset - 0.05, top - 0.1),
        at(-w * 0.62, inset - 0.05, top - 0.1),
      ],
      "pane",
      tones.wall,
      front,
      [
        [0, 0, wide * 0.62, high - 0.45],
        [wide * 0.62, 0, wide * 0.62, high - 0.45],
        [wide * 0.62, high - 0.45, wide * 0.62, high - 0.45],
        [0, high - 0.45, wide * 0.62, high - 0.45],
      ],
    );
    for (const e of [-1, 1]) {
      face(s, [at(w * e, inset, foot), at(w * e, inset, top), at(w * e, top / steep, top)], look.roof, tones.roof, [
        way[0] * e,
        way[1] * e,
        0,
      ]);
      face(
        s,
        [
          at((w + 0.15) * e, inset - 0.2, top - 0.12),
          at(0, inset - 0.2, top + peak + 0.03),
          at(0, (top + peak) / steep, top + peak + 0.03),
          at((w + 0.15) * e, top / steep, top - 0.12),
        ],
        look.roof,
        tones.roof,
        [way[0] * e * 0.5, way[1] * e * 0.5, 1],
      );
    }
  }
};
export const battlements = (
  s: BarDraw,
  { a, b, n }: { a: Point; b: Point; n: Point },
  { every, wide, high }: { every: number; wide: number; high: number },
  look: string,
  tone: number[] | undefined,
) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    count = Math.floor((long + every - wide) / every);
  if (long < wide || Math.abs(a[2] - b[2]) > 0.05) return;
  for (let k = 0; k < count; k += 1) {
    const u = (long - (count - 1) * every) / 2 + k * every,
      x = a[0] + ((b[0] - a[0]) * u) / long - n[0] * 0.2,
      y = a[1] + ((b[1] - a[1]) * u) / long - n[1] * 0.2;
    s.bar([x, y, a[2] - 0.05], [x, y, a[2] + high], wide, look, [...n, 0], 0.4, tone);
  }
};
interface PanelOptions {
  at: Point;
  face: number;
  wide: number;
  from: number;
  to: number;
  look: string;
  tone?: number[];
  out?: number;
}
export const panel = (s: LookDraw, { at: [x, y], face: way, wide, from, to, look, tone, out = 0.08 }: PanelOptions) => {
  const t = (way * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t), 0],
    at = (u: number, z: number): Point => [x + n[0] * out - n[1] * u, y + n[1] * out + n[0] * u, z],
    high = to - from;
  s.put(
    look === "glass" ? "glass" : "solid",
    [at(-wide / 2, from), at(wide / 2, from), at(wide / 2, to), at(-wide / 2, to)],
    n,
    [
      [0, 0, wide, high],
      [wide, 0, wide, high],
      [wide, high, wide, high],
      [0, high, wide, high],
    ],
    look === "glass" ? 1 : look,
    tone,
  );
};
interface DoorOptions {
  at: Point;
  face: number;
  wide: number;
  from: number;
  to: number;
  tone?: number[];
  look?: string;
  stone?: string;
  rock?: number[];
  frame?: number;
  deep?: number;
  rows?: number;
}
export const doors = (
  s: PutBarDraw,
  {
    at: [x, y],
    face: way,
    wide,
    from,
    to,
    tone,
    look = "bronze",
    stone = "granite",
    rock,
    frame = 0.8,
    deep = 0.55,
    rows = 4,
  }: DoorOptions,
  detail: boolean,
) => {
  const t = (way * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t), 0],
    at = (u: number, d: number, z: number): Point => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    leaf = wide / 2 - 0.02,
    edge = wide / 2 + frame;
  const plate = (u0: number, u1: number, d: number, z0: number, z1: number, kind: string, c: number[] | undefined) =>
    s.put(
      "solid",
      [at(u0, d, z0), at(u1, d, z0), at(u1, d, z1), at(u0, d, z1)],
      n,
      [
        [0, 0, 0, 0],
        [u1 - u0, 0, 0, 0],
        [u1 - u0, z1 - z0, 0, 0],
        [0, z1 - z0, 0, 0],
      ],
      kind,
      c,
    );
  plate(-wide / 2, wide / 2, 0.06, from, to, "flat", [0.02, 0.016, 0.012]);
  for (const e of [-1, 1]) {
    s.bar(
      at(e * (wide / 2 + frame / 2), deep / 2, from),
      at(e * (wide / 2 + frame / 2), deep / 2, to),
      frame,
      stone,
      n,
      deep,
      rock,
    );
    plate(Math.min(e * 0.02, (e * wide) / 2), Math.max(e * 0.02, (e * wide) / 2), 0.1, from, to, look, tone);
    if (!detail || !rows) continue;
    for (let k = 0; k < rows; k += 1) {
      const each = (to - from - 0.3) / rows,
        z = from + 0.15 + k * each,
        u = e * (0.02 + leaf / 2);
      s.bar(at(u, 0.12, z + 0.12), at(u, 0.12, z + each - 0.12), leaf * 0.74, look, n, 0.09, tone);
    }
    s.bar(at(e * 0.16, 0.24, from + 0.9), at(e * 0.16, 0.24, from + 2.1), 0.05, "bronze", n, 0.05, [0.42, 0.29, 0.13]);
  }
  s.bar(at(-edge, deep / 2, to + frame / 2), at(edge, deep / 2, to + frame / 2), deep, stone, [0, 0, 1], frame, rock);
  s.bar(
    at(-edge - 0.2, deep / 2 + 0.1, to + frame + 0.12),
    at(edge + 0.2, deep / 2 + 0.1, to + frame + 0.12),
    deep + 0.2,
    stone,
    [0, 0, 1],
    0.24,
    rock,
  );
};
interface LinedOptions {
  look: string;
  high: number;
  wide: number;
  inset?: number;
  from?: number;
}
export const lined = (
  s: BarDraw,
  { a, b, n }: { a: Point; b: Point; n: Point },
  { look, high, wide, inset = 0, from = 0 }: LinedOptions,
  tone: number[] | undefined,
) => {
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.6 || Math.abs(a[2] - b[2]) > 0.05) return;
  const at = ([x, y, z]: Point): Point => [
    x - n[0] * (inset + wide / 2),
    y - n[1] * (inset + wide / 2),
    z + from + high / 2,
  ];
  s.bar(at(a), at(b), wide, look, [0, 0, 1], high, tone);
};
interface RecessOptions {
  wall: string;
  tone?: number[];
  detail: boolean;
  deep?: number;
  every?: number;
}
export const recess = (
  s: WallDraw,
  w: WallFace,
  bands: number[][],
  { wall, tone, detail, deep = 2.6, every = 3.1 }: RecessOptions,
) => {
  const long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    low = Math.max(...w.down),
    top = Math.min(w.a[2], w.b[2]),
    open = long < 4 ? [] : bands.filter(([from, to]) => from >= low && to <= top - 0.2).sort((p, q) => p[0] - q[0]),
    way = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long];
  const at = (u: number, d: number, z: number): Point => [
      w.a[0] + way[0] * u - w.n[0] * d,
      w.a[1] + way[1] * u - w.n[1] * d,
      z,
    ],
    side = 0.5,
    end = long - 0.5,
    piece = (from: number[], to: Point, u0: number, u1: number) =>
      s.wall(
        "solid",
        { a: [...at(u0, 0, 0).slice(0, 2), to[0]], b: [...at(u1, 0, 0).slice(0, 2), to[1]], down: from, n: w.n },
        wall,
        tone,
      );
  let from = w.down;
  for (const [z0, z1] of open) {
    piece(from, [z0, z0], 0, long);
    piece([z0, z0], [z1, z1], 0, side);
    piece([z0, z0], [z1, z1], end, long);
    const room = [
      [at(side, deep, z0), at(end, deep, z0), at(end, deep, z1), at(side, deep, z1), [...w.n, 0]],
      [at(side, 0, z0), at(end, 0, z0), at(end, deep, z0), at(side, deep, z0), [0, 0, 1]],
      [at(side, 0, z1), at(side, deep, z1), at(end, deep, z1), at(end, 0, z1), [0, 0, -1]],
      [at(side, 0, z0), at(side, deep, z0), at(side, deep, z1), at(side, 0, z1), [...way, 0]],
      [at(end, 0, z0), at(end, 0, z1), at(end, deep, z1), at(end, deep, z0), [-way[0], -way[1], 0]],
    ];
    for (const [a, b, c, d, n] of room)
      s.put(
        "solid",
        [a, b, c, d],
        n,
        [
          [0, 0, 0, 0],
          [1, 0, 0, 0],
          [1, 1, 0, 0],
          [0, 1, 0, 0],
        ],
        "floor",
        [0.4, 0.27, 0.16],
      );
    s.wall("glass", { a: at(side, 0.12, z1), b: at(end, 0.12, z1), down: [z0, z0], n: w.n }, 1, undefined);
    if (detail) {
      const count = Math.max(1, Math.round((end - side) / every));
      for (let k = 0; k <= count; k += 1) {
        const u = side + ((end - side) * k) / count;
        s.bar(at(u, 0.06, z0), at(u, 0.06, z1), 0.13, "steel", [...w.n, 0], 0.3, undefined);
      }
    }
    from = [z1, z1];
  }
  piece(from, [w.a[2], w.b[2]], 0, long);
};
interface BayRow {
  first: number;
  last?: number;
  every?: number;
  wide: number;
  from: number;
  to: number;
  look?: string;
  tone?: number[];
  deep?: number;
  bow?: number;
  edge?: number[];
}
interface BaysOptions {
  look: string;
  tone?: number[];
  frame?: number;
  detail: boolean;
  mid?: boolean;
}
export const bays = (
  s: PutDraw,
  w: WallFace,
  rows: BayRow[],
  { look, tone, frame = 0, detail, mid = false }: BaysOptions,
) => {
  const long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    way = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long],
    t = (frame * Math.PI) / 180,
    axis =
      Math.abs(way[0] * Math.cos(t) + way[1] * Math.sin(t)) > 0.7
        ? [Math.cos(t), Math.sin(t)]
        : [-Math.sin(t), Math.cos(t)],
    start = mid ? -long / 2 : w.a[0] * axis[0] + w.a[1] * axis[1],
    turn = mid ? 1 : Math.sign(way[0] * axis[0] + way[1] * axis[1]),
    top = Math.min(w.a[2], w.b[2]),
    low = Math.max(...w.down),
    high = Math.max(w.a[2], w.b[2]);
  const holes = rows
    .flatMap((r) =>
      Array.from({ length: r.every ? Math.floor(((r.last ?? r.first) - r.first) / r.every + 1.01) : 1 }, (_, k) => {
        const u = (r.first + k * (r.every ?? 0) - start) * turn;
        return { r, u0: u - r.wide / 2, u1: u + r.wide / 2, z0: r.from, z1: r.to };
      }),
    )
    .filter((h) => h.u0 > 0.1 && h.u1 < long - 0.1 && h.z0 > low && h.z1 < top);
  const at = (u: number, d: number, z: number): Point => [
      w.a[0] + way[0] * u - w.n[0] * d,
      w.a[1] + way[1] * u - w.n[1] * d,
      z,
    ],
    stone = (u0: number, u1: number, z0: Point, z1: Point) =>
      s.put(
        "solid",
        [at(u0, 0, z0[0]), at(u1, 0, z0[1]), at(u1, 0, z1[1]), at(u0, 0, z1[0])],
        [...w.n, 0],
        [
          [u0, z0[0], long, high],
          [u1, z0[1], long, high],
          [u1, z1[1], long, high],
          [u0, z1[0], long, high],
        ],
        look,
        tone,
      );
  const lines = [...new Set(holes.flatMap((h) => [h.z0, h.z1]))].sort((p, q) => p - q),
    rise = [w.down, ...lines.map((z) => [z, z]), [w.a[2], w.b[2]]];
  for (let k = 1; k < rise.length; k += 1) {
    const [z0, z1] = [rise[k - 1], rise[k]],
      mid = (Math.max(...z0) + Math.min(...z1)) / 2;
    let u = 0;
    for (const h of holes.filter((q) => q.z0 < mid && q.z1 > mid).sort((p, q) => p.u0 - q.u0)) {
      stone(u, h.u0, z0, z1);
      u = h.u1;
    }
    stone(u, long, u ? z0 : [z0[0], z0[1]], z1);
  }
  for (const { r, u0, u1, z0, z1 } of holes) {
    const wide = u1 - u0,
      deep = detail || (r.deep ?? 0) > 1 ? (r.deep ?? 0.35) : 0,
      steps = r.bow && detail ? 10 : r.bow ? 3 : 1,
      arc = (k: number): number => {
        const x = (k / steps) * 2 - 1;
        return deep - (r.bow ?? 0) * (1 - x * x);
      },
      edge = r.edge ?? tone?.map((v) => v * 0.86);
    if (deep) {
      const sides: [Point[], Point][] = [
        [
          [at(u0, 0, z0), at(u1, 0, z0), at(u1, deep, z0), at(u0, deep, z0)],
          [0, 0, 1],
        ],
        [
          [at(u0, 0, z1), at(u0, deep, z1), at(u1, deep, z1), at(u1, 0, z1)],
          [0, 0, -1],
        ],
        [
          [at(u0, 0, z0), at(u0, deep, z0), at(u0, deep, z1), at(u0, 0, z1)],
          [...way, 0],
        ],
        [
          [at(u1, 0, z0), at(u1, 0, z1), at(u1, deep, z1), at(u1, deep, z0)],
          [-way[0], -way[1], 0],
        ],
      ];
      for (const [q, n] of sides)
        s.put(
          "solid",
          q,
          n,
          q.map(() => [0, 0, 1e6, 0]),
          "flat",
          edge,
        );
    }
    for (let k = 0; k < steps; k += 1) {
      const [p, q] = [(k * wide) / steps, ((k + 1) * wide) / steps],
        [d, e] = [arc(k), arc(k + 1)],
        slant = (e - d) / (q - p),
        size = Math.hypot(1, slant);
      s.put(
        "solid",
        [at(u0 + p, d, z0), at(u0 + q, e, z0), at(u0 + q, e, z1), at(u0 + p, d, z1)],
        [(w.n[0] + way[0] * slant) / size, (w.n[1] + way[1] * slant) / size, 0],
        [
          [p, 0, wide, z1 - z0],
          [q, 0, wide, z1 - z0],
          [q, z1 - z0, wide, z1 - z0],
          [p, z1 - z0, wide, z1 - z0],
        ],
        r.look ?? "curtain",
        r.tone,
      );
    }
  }
};
interface VaultOptions {
  at: Point;
  face: number;
  wide: number;
  deep: number;
  from: number;
  rise: number;
  thick?: number;
  look?: string;
  tone?: number[];
  under?: number[];
}
export const vault = (
  s: PutDraw,
  { at: [x, y], face: way, wide, deep, from, rise, thick = 0.35, look = "copper", tone, under }: VaultOptions,
  detail: boolean,
) => {
  const t = (way * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t), 0],
    steps = detail ? 16 : 6,
    at = (u: number, d: number, z: number): Point => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    row = Array.from({ length: steps + 1 }, (_, k): [number, number] => {
      const q = (k / steps) * 2 - 1;
      return [(q * wide) / 2, from + rise * (1 - q * q)];
    });
  for (let k = 0; k < steps; k += 1) {
    const [[u, z], [v, w]] = [row[k], row[k + 1]],
      l = Math.hypot(v - u, w - z),
      up = [((z - w) / l) * -n[1], ((z - w) / l) * n[0], (v - u) / l],
      flat = [
        [u, 0, 0, 0],
        [v, 0, 0, 0],
        [v, deep, 0, 0],
        [u, deep, 0, 0],
      ];
    s.put(
      "solid",
      [at(u, deep / 2, z), at(v, deep / 2, w), at(v, -deep / 2, w), at(u, -deep / 2, z)],
      up,
      flat,
      look,
      tone,
    );
    s.put(
      "solid",
      [
        at(u, deep / 2, z - thick),
        at(u, -deep / 2, z - thick),
        at(v, -deep / 2, w - thick),
        at(v, deep / 2, w - thick),
      ],
      up.map((q) => -q),
      flat,
      "flat",
      under ?? tone,
    );
    for (const e of [1, -1])
      s.put(
        "solid",
        [
          at(u, (e * deep) / 2, z - thick),
          at(v, (e * deep) / 2, w - thick),
          at(v, (e * deep) / 2, w),
          at(u, (e * deep) / 2, z),
        ],
        n.map((q) => q * e),
        flat,
        "steel",
        tone,
      );
  }
};
interface PorchOptions {
  path: Point[];
  deep: number;
  high: number;
  tones: number[][];
}
export const porch = (s: PutBarDraw, { path, deep, high, tones }: PorchOptions, detail: boolean) => {
  const none = [0, 0, 0, 0],
    ways = path.slice(1).map((b, k) => {
      const a = path[k],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { l, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: [(b[1] - a[1]) / l, (a[0] - b[0]) / l] };
    });
  const rim = path.map((p, k) => {
    const [u, v] = [ways[Math.max(0, k - 1)], ways[Math.min(ways.length - 1, k)]],
      m = [u.n[0] + v.n[0], u.n[1] + v.n[1]],
      w = (2 * deep) / (m[0] ** 2 + m[1] ** 2);
    return [p[0] + m[0] * w, p[1] + m[1] * w];
  });
  ways.forEach(({ l, n }, k) => {
    const [a, b, c, e] = [path[k], path[k + 1], rim[k + 1], rim[k]],
      mix = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t],
      count = Math.max(1, Math.round(l / (detail ? 0.45 : 1.8))),
      out = Math.hypot(1, (0.32 * high) / deep),
      up = [(n[0] * 0.32 * high) / deep / out, (n[1] * 0.32 * high) / deep / out, 1 / out];
    s.put(
      "solid",
      [
        [...e, 0.35],
        [...c, 0.35],
        [...b, 0.35],
        [...a, 0.35],
      ],
      [0, 0, 1],
      [e, c, b, a].map((p) => [...p, 0, 0]),
      "boards",
      [0.36, 0.33, 0.27],
    );
    s.put(
      "solid",
      [
        [...e, -1],
        [...c, -1],
        [...c, 0.35],
        [...e, 0.35],
      ],
      [...n, 0],
      [
        [0, 0, 1e6, 0],
        [l, 0, 1e6, 0],
        [l, 1.35, 1e6, 0],
        [0, 1.35, 1e6, 0],
      ],
      "boards",
      tones[0],
    );
    for (let q = 0; q < count; q += 1) {
      const [t0, t1] = [q / count, (q + 1) / count],
        [p0, p1, r0, r1] = [mix(a, b, t0), mix(a, b, t1), mix(e, c, t0), mix(e, c, t1)],
        tone = tones[detail ? 1 + (q % 2) : 1];
      s.put(
        "solid",
        [
          [...r0, high * 0.68],
          [...r1, high * 0.68],
          [...p1, high],
          [...p0, high],
        ],
        up,
        [none, none, none, none],
        "cloth",
        tone,
      );
      s.put(
        "solid",
        [
          [...r0, high * 0.68 - 0.32],
          [...r1, high * 0.68 - 0.32],
          [...r1, high * 0.68],
          [...r0, high * 0.68],
        ],
        [...n, 0],
        [none, none, none, none],
        "cloth",
        tone,
      );
    }
    const posts = Math.max(1, Math.round(l / 2.6));
    if (detail)
      for (let q = k ? 1 : 0; q <= posts; q += 1) {
        const p = mix(mix(e, c, q / posts), mix(a, b, q / posts), 0.06);
        s.bar([...p, 0.3], [...p, high * 0.7], 0.14, "boards", [...n, 0], 0.14, tones[0]);
      }
  });
};
export const slope = (s: PutDraw, points: Point[], { look, tone }: { look: string; tone?: number[] }) => {
  const [a, b, c, d] = points,
    less = (p: Point, q: Point): Point => p.map((v, k) => v - q[k]),
    u = less(b, a),
    v = less(c, a),
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    big = Math.hypot(...n),
    long = Math.hypot(...u),
    high = Math.hypot(...less(d, a));
  s.put(
    "solid",
    points,
    n.map((q) => q / big),
    [
      [0, 0, long, high],
      [long, 0, long, high],
      [long, high, long, high],
      [0, high, long, high],
    ],
    look,
    tone,
  );
};
export const letters = (
  s: ReturnType<typeof sheet>,
  { at: [x, y], face: way, from, tone, out = 0.12, look = "steel", upright = false }: LetterOptions,
  { points: flat, faces, sides }: Lettering,
  detail: boolean,
) => {
  const t = (way * Math.PI) / 180,
    points = upright ? flat.map(([u, v]) => [-v, u]) : flat,
    n = [Math.cos(t), Math.sin(t), 0],
    at = ([u, v]: number[], d: number): Point => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, from + v],
    none = [0, 0, 1e6, 0];
  for (const f of faces)
    s.put(
      "solid",
      f.map((k) => at(points[k], out)),
      n,
      f.map(() => none),
      look,
      tone,
    );
  if (detail)
    for (const [a, b] of sides) {
      const [p, q] = [points[a], points[b]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        e = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
      s.put(
        "solid",
        [at(p, 0.02), at(q, 0.02), at(q, out), at(p, out)],
        [-n[1] * e[0], n[0] * e[0], e[1]],
        [none, none, none, none],
        look,
        tone,
      );
    }
};
interface MastOptions {
  at: Point;
  wide: number;
  high: number;
  turn?: number;
  each?: number;
  tone?: number[];
  lamps?: number[];
}
export const mast = (s: BarDraw, { at: [x, y], wide, high, turn = 0, each = 3, tone, lamps }: MastOptions) => {
  const t = (turn * Math.PI) / 180,
    h = wide / 2,
    c = [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ].map(([u, v]) => [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t)]),
    rows = Math.round(high / each),
    side = [Math.cos(t), Math.sin(t), 0];
  c.forEach((p, k) => {
    const q = c[(k + 1) % 4];
    s.bar([...p, -1], [...p, high], 0.32, "steel", side, 0.32, tone);
    for (let r = 1; r <= rows; r += 1) {
      const z = (r * high) / rows,
        low = ((r - 1) * high) / rows;
      s.bar([...p, z], [...q, z], 0.2, "steel", [0, 0, 1], 0.2, tone);
      s.bar(r % 2 ? [...p, low] : [...q, low], r % 2 ? [...q, z] : [...p, z], 0.14, "steel", [0, 0, 1], 0.14, tone);
    }
  });
  if (!lamps) return;
  const [from, tiers, many] = lamps,
    face = [-Math.sin(t), Math.cos(t), 0];
  for (let r = 0; r < tiers; r += 1)
    for (let k = 0; k < many; k += 1) {
      const u = ((k + 0.5) / many - 0.5) * wide * 0.86,
        z = from + ((r + 0.5) * (high - from)) / tiers,
        p = (d: number): Point => [x + side[0] * u + face[0] * d, y + side[1] * u + face[1] * d, z];
      s.bar(p(h - 0.7), p(h + 0.05), 0.85, "steel", [0, 0, 1], 0.85, [0.05, 0.055, 0.055]);
      s.bar(p(h + 0.05), p(h + 0.09), 0.68, "floor", [0, 0, 1], 0.68, [0.62, 0.62, 0.58]);
    }
};
