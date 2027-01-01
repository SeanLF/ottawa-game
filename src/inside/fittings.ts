import { z } from "zod";
import { sortName } from "../design/item-kind.ts";
import type { Blueprint } from "./blueprint.ts";
import { CHAPTER } from "./chapter.ts";
import kinds from "./fittings.json" with { type: "json" };
import { COMMONS } from "./commons.ts";
import { HOTEL } from "./hotel.ts";
import { JOINERY } from "./joinery.ts";
import { MADE, pieceOf } from "./made.ts";
import { MARKET } from "./market.ts";
import { PARLOUR } from "./parlour.ts";
import { STATION } from "./station.ts";
import { AIRPORT } from "./airport.ts";
import { FAIR } from "./fair.ts";
import { MUSEUM } from "./museum.ts";
import { Mason, type Side } from "./mason.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";
import { putSeat } from "./seats.ts";

const STUFFS = [
  "stone",
  "vault",
  "trim",
  "marble",
  "carpet",
  "wood",
  "metal",
  "cloth",
  "moss",
  "ruby",
  "paint",
  "glow",
  "glass",
  "frost",
] as const;
export type Stuff = (typeof STUFFS)[number];
export type Kit = Record<Stuff, Mason>;
type Thing = Blueprint["things"][number];
const kind = z.strictObject({
  size: z.array(z.number()),
  keeps: z.string(),
  seats: z.array(z.array(z.number())),
  every: z.number().optional(),
  deep: z.boolean().optional(),
  carries: z.boolean().optional(),
  sort: sortName,
});
type Kind = z.infer<typeof kind>;
const KINDS: Record<string, Kind> = z.record(z.string(), kind).parse(kinds);
export interface Laid {
  kind: string;
  level: number;
  at: Point;
  turn: number;
  wide: number;
  deep: number;
  up: number;
  size: readonly number[];
  picture?: string;
}
export interface Place {
  level: number;
  at: Point;
  turn: number;
}
const rad = (d: number): number => (d * Math.PI) / 180;
export const laidOf = (h: Pick<Blueprint, "things">): Laid[] =>
  h.things.flatMap((t: Thing) => {
    const kind = KINDS[t.kind];
    if (!kind) throw new Error(`no fitting ${t.kind}`);
    return Array.from(
      { length: t.count },
      (_, k): Laid => ({
        kind: t.kind,
        level: t.level,
        at: [t.at[0] + t.step[0] * k, t.at[1] + t.step[1] * k],
        turn: rad(t.turn),
        wide: t.size[0] ?? kind.size[0],
        deep: kind.deep ? (t.size[1] ?? kind.size[1]) : kind.size[1],
        up: t.up,
        size: t.size,
        ...(t.picture && { picture: t.picture }),
      }),
    );
  });
export const hangs = (t: Laid): boolean => KINDS[t.kind].keeps === "none";
const from = ({ at: [x, y], turn }: Laid, left: number, ahead: number): Point => [
  x + Math.cos(turn) * ahead - Math.sin(turn) * left,
  y + Math.sin(turn) * ahead + Math.cos(turn) * left,
];
const placesOf = (t: Laid): number[][] => {
  const { seats, every } = KINDS[t.kind],
    n = every ? Math.floor((t.wide - 0.3) / every) : 0;
  return every ? Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * every, 0.04, 0]) : seats;
};
export const seatsIn = (all: readonly Laid[]): Place[] =>
  all.flatMap((t) =>
    placesOf(t).map(
      ([left, ahead, turn]): Place => ({ level: t.level, at: from(t, left, ahead), turn: t.turn + rad(turn) }),
    ),
  );
export const kitOf = (): Kit => Object.fromEntries(STUFFS.map((k) => [k, new Mason()])) as Kit;
const tops = new Map<string, number>();
const topOf = (t: Laid): number => {
  const shape = `${t.kind} ${t.wide} ${t.deep} ${t.size.join()}`;
  let top = tops.get(shape);
  if (top === undefined) {
    const kit = kitOf();
    fit(kit, { ...t, at: [0, 0], turn: 0 }, 0);
    top = 0;
    for (const { at } of Object.values(kit)) for (let k = 1; k < at.length; k += 3) top = Math.max(top, at[k]);
    tops.set(shape, top);
  }
  return top;
};
export const tallOf = (t: Laid): number | undefined => {
  if (KINDS[t.kind].carries) return undefined;
  const top = topOf(t);
  return top ? t.up + top : undefined;
};
export const roundsOf = (all: readonly Laid[]): (Place & { r: number; tall?: number })[] =>
  all.flatMap((t) => {
    const { keeps } = KINDS[t.kind],
      long = Math.max(t.wide, t.deep),
      slim = Math.min(t.wide, t.deep) / 2;
    if (keeps === "round") return [{ level: t.level, at: t.at, turn: 0, r: Math.min(0.6, slim), tall: tallOf(t) }];
    if (keeps !== "long") return [];
    const n = Math.ceil(long / 0.8),
      tall = tallOf(t);
    return Array.from({ length: n }, (_, k) => {
      const s = ((k + 0.5) / n - 0.5) * (long - slim);
      const at = t.wide >= t.deep ? from(t, s, 0) : from(t, 0, s);
      return { level: t.level, at, turn: 0, r: Math.max(0.35, slim), tall };
    });
  });
const TAKEN = 0.4,
  RING = 12;
export const vacant = (seats: readonly Place[], people: readonly { level: number; at: readonly number[] }[]): Place[] =>
  seats.filter(
    (s) => !people.some((p) => p.level === s.level && Math.hypot(p.at[0] - s.at[0], p.at[1] - s.at[1]) < TAKEN),
  );
export const wallsOf = (all: readonly Laid[], level: number): Segment[] =>
  all
    .filter((t) => t.level === level)
    .flatMap((t): Segment[] => {
      const { keeps } = KINDS[t.kind],
        a = t.wide / 2,
        b = t.deep / 2,
        line = (...[p, q, r, s]: Segment): Segment => [...from(t, p, q), ...from(t, r, s)];
      if (keeps === "wall") return [line(-a, 0, a, 0)];
      if (keeps === "ring")
        return Array.from({ length: RING }, (_, k): Segment => {
          const p = (j: number): Point => {
            const q = (2 * Math.PI * j) / RING;
            return [a * Math.cos(q), a * Math.sin(q)];
          };
          return line(...p(k), ...p(k + 1));
        });
      if (keeps === "stall") return [line(-a, b, a, b), line(-a, -b, -a, b), line(a, -b, a, b)];
      return keeps === "box" ? [line(-a, b, a, b), line(-a, -b, -a, b), line(a, -b, a, b), line(-a, -b, a, -b)] : [];
    });

const GREY = (v: number): Tint => [v, v, v],
  RED: Tint = [0.5, 0.012, 0.02],
  WHITE: Tint = [0.86, 0.85, 0.82],
  DARK: Tint = [0.035, 0.028, 0.025];
const LEAF: Point[] = [
  [0.03, -0.5],
  [0.03, -0.2],
  [0.3, -0.25],
  [0.27, -0.14],
  [0.5, 0.06],
  [0.42, 0.1],
  [0.46, 0.28],
  [0.31, 0.24],
  [0.27, 0.31],
  [0.13, 0.16],
  [0.18, 0.42],
  [0.1, 0.37],
  [0, 0.55],
];
const leafAt = (x: number, y: number, size: number): Point[] =>
  [
    ...LEAF,
    ...LEAF.slice(0, -1)
      .reverse()
      .map(([a, b]): Point => [-a, b]),
  ].map(([a, b]) => [x + a * size, y + b * size]);
const ball = (r: number, n = 7): Side[] =>
  Array.from({ length: n }, (_, k) => {
    const a = (Math.PI * k) / (n - 1);
    return [Math.max(0.001, r * Math.sin(a)), r - r * Math.cos(a)] as const;
  });
const cast = (into: Mason, id: string, [x, y]: Point, turn: number, z: number): void => {
  const { at, uv, ink, index } = pieceOf(id),
    a = turn + Math.PI / 2,
    c = Math.cos(a),
    s = Math.sin(a),
    o = into.at.length / 3;
  for (let k = 0; k < at.length; k += 3)
    into.at.push(x + c * at[k] + s * at[k + 2], z + at[k + 1], -(y + s * at[k] - c * at[k + 2]));
  for (const v of uv) into.uv.push(v);
  for (const v of ink) into.ink.push(v);
  for (const k of index) into.index.push(o + k);
};

export const fit = (kit: Kit, t: Laid, z: number): void => {
  if (t.kind.startsWith(MADE)) {
    cast(kit.paint, t.kind.slice(MADE.length), t.at, t.turn, z);
    return;
  }
  const { at, turn, wide, size } = t,
    put = (stuff: Stuff, ahead: Point, left: Point, up: Point, tint: Tint = GREY(1)): void => {
      kit[stuff].block(at, turn, ahead, left, [z + up[0], z + up[1]], tint);
    },
    line = (ahead: number, half: number): Segment => [...from(t, -half, ahead), ...from(t, half, ahead)],
    half = wide / 2;
  const chair = (ahead: number, scale = 1, left = 0): void => {
    const seed = Math.round(t.at[0] * 97 + t.at[1] * 89 + ahead * 31 + left * 53 + scale * 7);
    putSeat(kit.paint, "chair", seed, {
      as: t.kind === "chair" ? "throne" : t.kind === "armchair" ? "armchair" : "chair",
      at: from(t, left, ahead),
      turn: t.turn,
      z,
      backScale: scale,
    });
  };
  const draw: Record<string, () => void> = {
    bench: () => {
      for (const side of [-1, 1]) {
        const seed = Math.round(t.at[0] * 97 + t.at[1] * 89 + side * 11);
        putSeat(kit.paint, "bench-back", seed, {
          at: from(t, 0, side * (t.deep / 4)),
          turn: t.turn + (side > 0 ? 0 : Math.PI),
          z,
          wide: t.wide,
          deep: t.deep / 2,
        });
      }
    },
    settle: () => {
      put("wood", [-0.28, 0.3], [-half, half], [0.36, 0.42]);
      put("cloth", [-0.24, 0.28], [-half + 0.06, half - 0.06], [0.42, 0.47]);
      for (const q of [-half + 0.1, half - 0.1]) put("wood", [-0.24, 0.26], [q - 0.05, q + 0.05], [0, 0.36], GREY(0.8));
    },
    desk: () => {
      put("wood", [0.28, 0.84], [-0.6, 0.6], [0.72, 0.78], GREY(1.1));
      put("paint", [0.34, 0.76], [-0.42, 0.42], [0.78, 0.785], [0.16, 0.035, 0.04]);
      put("wood", [0.76, 0.82], [-0.58, 0.58], [0.02, 0.72]);
      for (const s of [-1, 1]) {
        put("wood", [0.32, 0.8], [s * 0.45 - 0.13, s * 0.45 + 0.13], [0.02, 0.72], GREY(0.9));
        put("wood", [0.815, 0.84], [s * 0.29 - 0.22, s * 0.29 + 0.22], [0.14, 0.6], GREY(0.72));
      }
      chair(-0.36);
    },
    table: () => {
      put("wood", [-2.1, 2.1], [-0.8, 0.8], [0.74, 0.82], GREY(1.15));
      put("wood", [-2, 2], [-0.7, 0.7], [0.62, 0.74], GREY(0.85));
      for (const a of [-1.55, 0, 1.55]) put("wood", [a - 0.2, a + 0.2], [-0.55, 0.55], [0, 0.62], GREY(0.8));
      put("paint", [-0.5, 0.5], [-0.3, 0.3], [0.82, 0.825], [0.05, 0.12, 0.07]);
    },
    counter: () => {
      put("stone", [-0.35, 0.35], [-half, half], [0, 1], GREY(0.9));
      put("wood", [-0.45, 0.45], [-half - 0.08, half + 0.08], [1, 1.07]);
      put("metal", [0.35, 0.37], [-half + 0.2, half - 0.2], [0.18, 0.86]);
      put("paint", [-0.3, -0.24], [-0.75, -0.2], [1.07, 1.42], DARK);
    },
    throne: () => {
      const high = size[1] ?? 5,
        face = line(0, half),
        hole = { at: half, half: half * 0.56, low: 0, top: high * 0.78 };
      kit.paint.face(
        face,
        z,
        [
          [0, 0],
          [hole.at - hole.half, 0],
          [hole.at - hole.half, hole.top],
          [hole.at + hole.half, hole.top],
          [hole.at + hole.half, 0],
          [wide, 0],
          [wide, high],
          [0, high],
        ],
        [],
        WHITE,
        0.3,
      );
      kit.paint.face(
        face,
        z,
        [
          [0, 0],
          [wide, 0],
          [wide, high],
          [0, high],
        ],
        [],
        [0.7, 0.68, 0.65],
        0.02,
      );
      for (const s of [-1, 1]) {
        put("paint", [0, 0.3], [s * half - 0.01, s * half + 0.01], [0, high], WHITE);
        put("paint", [0, 0.3], [s * hole.half - 0.01, s * hole.half + 0.01], [0, hole.top], GREY(0.55));
      }
      put("paint", [0, 0.3], [-hole.half, hole.half], [hole.top - 0.02, hole.top], GREY(0.5));
      put("metal", [-0.02, 0.36], [-half - 0.04, half + 0.04], [high, high + 0.07]);
      kit.metal.face(face, z, leafAt(half, high * 0.88, 0.75), [], GREY(1.5), 0.33);
    },
    chair: () => {
      chair(0, 1.55);
      put("metal", [-0.34, -0.2], [-0.34, 0.34], [1.86, 1.96], GREY(1.3));
      for (const s of [-1, 1]) put("metal", [-0.33, -0.21], [s * 0.31 - 0.03, s * 0.31 + 0.03], [0.5, 2.02], GREY(1.3));
    },
    flag: () => {
      kit.metal.turned(
        at,
        z,
        [
          [0.17, 0],
          [0.17, 0.04],
          [0.03, 0.07],
          [0.022, 2.5],
          [0.045, 2.56],
          [0.001, 2.68],
        ],
        GREY(1.3),
        10,
      );
      const width = 0.62,
        folds = 13,
        row = (up: number, spread: number): Spot[] =>
          Array.from({ length: folds }, (_, k) => {
            const u = k / (folds - 1),
              [x, y] = from(t, 0.03 + u * width * spread, 0.05 * Math.sin(u * 17) * spread);
            return [x, y, z + up - u * 0.22];
          });
      const rows = [row(2.42, 0.7), row(1.9, 0.82), row(1.2, 1)];
      for (const [a, b, ink] of [
        [0, 4, RED],
        [4, 9, WHITE],
        [9, 13, RED],
      ] as const)
        kit.paint.sheet(
          rows.map((r) => r.slice(Math.max(0, a - (a ? 1 : 0)), b)),
          ink,
        );
      kit.paint.face([...from(t, 0.17, 0), ...from(t, 0.5, 0)], z + 1.52, leafAt(0.16, 0, 0.3), [], RED, 0.07);
    },
    standard: () => {
      kit.metal.turned(
        at,
        z,
        [
          [0.24, 0],
          [0.24, 0.05],
          [0.1, 0.12],
          [0.05, 0.3],
          [0.035, 0.5],
          [0.03, 2.1],
          [0.09, 2.16],
          [0.1, 2.2],
        ],
        GREY(1),
        14,
      );
      kit.glow.turned(at, z + 2.2, ball(0.2, 9), GREY(1), 16);
    },
    lantern: () => {
      const drop = size[1] ?? 2;
      kit.metal.turned(
        at,
        z,
        [
          [0.015, 0],
          [0.015, drop],
        ],
        GREY(0.8),
        6,
      );
      for (const [r, up] of [
        [0.52, 0],
        [0.44, 0.34],
      ] as const)
        kit.metal.turned(
          at,
          z + up,
          [
            [r, -0.03],
            [r + 0.03, 0],
            [r, 0.03],
            [r - 0.03, 0],
            [r, -0.03],
          ],
          GREY(1.1),
          24,
        );
      kit.glow.turned(
        at,
        z - 0.34,
        [
          [0.001, 0],
          [0.2, 0.03],
          [0.4, 0.17],
          [0.49, 0.34],
        ],
        GREY(1),
        24,
      );
      kit.glow.turned(
        at,
        z,
        [
          [0.42, 0.02],
          [0.42, 0.32],
        ],
        GREY(1),
        24,
      );
    },
    clock: () => {
      const r = wide / 2,
        face = line(0.1, r),
        ring = (q: number): Point[] =>
          Array.from({ length: 40 }, (_, k) => [
            r + q * Math.cos((k * Math.PI) / 20),
            q * Math.sin((k * Math.PI) / 20),
          ]),
        up = size[1] ?? 0;
      kit.metal.face(face, z + up, ring(r), [ring(r * 0.93)], GREY(0.8), 0.04);
      kit.paint.face(face, z + up, ring(r * 0.95), [], [0.8, 0.77, 0.68]);
      for (let k = 0; k < 12; k += 1) {
        const a = (k * Math.PI) / 6,
          c = Math.cos(a),
          s = Math.sin(a),
          n = 0.022;
        kit.paint.face(
          face,
          z + up,
          [
            [0.7, -n],
            [0.88, -n],
            [0.88, n],
            [0.7, n],
          ].map(([p, q]): Point => [r + r * p * c - q * s, r * p * s + q * c]),
          [],
          DARK,
          0.02,
        );
      }
      for (const [long, a, n] of [
        [0.5, 2.1, 0.035],
        [0.78, 0.62, 0.024],
      ]) {
        const c = Math.cos(a),
          s = Math.sin(a);
        kit.paint.face(
          face,
          z + up,
          [
            [-0.12, -n],
            [long, -n],
            [long, n],
            [-0.12, n],
          ].map(([p, q]): Point => [r + r * p * c - q * s, r * p * s + q * c]),
          [],
          DARK,
          0.03,
        );
      }
    },
    screen: () => {
      const high = size[1] ?? 5,
        seed = at[0] > 0 ? 1.7 : 0.3,
        hill = (up: number, tall: number, pace: number): Point[] => [
          [0, 0],
          [wide, 0],
          ...Array.from({ length: 25 }, (_, k): Point => {
            const s = wide * (1 - k / 24);
            return [
              s,
              high * (up + tall * (0.5 + 0.3 * Math.sin(s * pace + seed) + 0.2 * Math.sin(s * pace * 2.3 + seed * 3))),
            ];
          }),
        ];
      put("metal", [-0.1, 0.02], [-half, half], [0, high], GREY(0.75));
      for (const [k, shape] of [hill(0.42, 0.34, 0.75), hill(0.26, 0.2, 1.15), hill(0.1, 0.13, 1.9)].entries())
        kit.metal.face(line(0.02, half), z, shape, [], GREY(1.35 - k * 0.32), 0.012 * (k + 1));
      for (let s = 0.4; s < wide; s += 0.75 + 0.35 * Math.sin(s * 5 + seed)) {
        const tall = high * (0.13 + 0.1 * Math.abs(Math.sin(s * 3.7 + seed)));
        kit.metal.face(
          line(0.02, half),
          z,
          [
            [s - tall * 0.2, 0.12],
            [s + tall * 0.2, 0.12],
            [s, 0.12 + tall],
          ],
          [],
          GREY(0.42),
          0.05,
        );
      }
      for (let s = 0; s <= wide + 0.01; s += wide / Math.round(wide / 1.6))
        put("metal", [-0.12, 0.09], [s - half - 0.03, s - half + 0.03], [0, high], GREY(0.5));
      for (const up of [0, high - 0.08]) put("metal", [-0.14, 0.1], [-half, half], [up, up + 0.12], GREY(0.6));
    },
    gallery: () => {
      const up = size[1] ?? 4.4,
        deep = size[2] ?? 2.2;
      put("trim", [-deep, 0], [-half, half], [up - 0.35, up], GREY(0.9));
      put("paint", [-0.05, 0], [-half, half], [up, up + 0.95], [0.72, 0.74, 0.74]);
      put("metal", [-0.08, 0.03], [-half, half], [up + 0.95, up + 1.02], GREY(1.4));
      put("wood", [-0.02, 0.05], [-half, half], [up - 0.42, up - 0.3], GREY(0.6));
      for (const [row, rise] of [
        [-1.05, 0],
        [-1.75, 0.3],
      ]) {
        if (-row > deep - 0.3) continue;
        put("paint", [row - 0.35, row + 0.35], [-half, half], [up, up + rise + 0.01], DARK);
        for (let s = -half + 0.4; s < half - 0.3; s += 0.62) {
          put("paint", [row - 0.05, row + 0.25], [s - 0.24, s + 0.24], [up + rise + 0.38, up + rise + 0.46], DARK);
          put("paint", [row - 0.14, row - 0.05], [s - 0.24, s + 0.24], [up + rise + 0.4, up + rise + 0.95], DARK);
        }
      }
    },
    bar: () => {
      put("wood", [-0.05, 0.05], [-half, half], [0.86, 0.94]);
      put("wood", [-0.04, 0.04], [-half, half], [0, 0.12], GREY(0.8));
      for (let s = -half + 0.06; s <= half; s += 0.24)
        put("wood", [-0.025, 0.025], [s - 0.03, s + 0.03], [0.12, 0.86], GREY(0.85));
    },
  };
  const made =
    JOINERY[t.kind] ??
    COMMONS[t.kind] ??
    CHAPTER[t.kind] ??
    PARLOUR[t.kind] ??
    HOTEL[t.kind] ??
    MARKET[t.kind] ??
    STATION[t.kind] ??
    AIRPORT[t.kind] ??
    FAIR[t.kind] ??
    MUSEUM[t.kind];
  if (made) made({ kit, t, z, half, put, line, spot: (left, ahead) => from(t, left, ahead), chair, leaf: leafAt });
  else draw[t.kind]();
};
