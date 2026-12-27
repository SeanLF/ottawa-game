import type { Raised } from "../bridge/raised";
import { BOARD, OAK, SLAB, WHITE } from "./kinds.ts";
import type { Row } from "./locks";
import rules from "./shore.json" with { type: "json" };
import { beam, BOTH, face, type Heap, type Spot } from "./sweep.ts";

type Flat = readonly [x: number, y: number];
const {
    thick,
    beam: bar,
    out,
    pier,
    along,
    climb,
    ends,
    tip: LEAN,
    walk: { from, to, rail, every, onto },
  } = rules.gate,
  RISE = 0.19,
  STONE = 0.02,
  UP = 0.42,
  BODY = 1.8,
  LIP = 0.015,
  OVER = 0.4,
  KNEE = 0.35,
  /** The floor reaches under the beam and past the rail: those two hold him, not the edge of the floor. */ FEW = -0.2,
  EDGE = 0.3,
  /** The rail stops his middle, so its wall stands a little farther out than the wood. */ RAIL = 0.86,
  /** From the end of the rail the water's edge of the stone is shut at a slant, so that whoever walks straight at the water comes to the planks. */ LEADS = 0.25;
/** Where the winch stands: metres up the canal from the hinge, and metres from the water. */
export const WINCH = [2.6, 2.7] as const;
/** A pair of lock gates as he meets it: both hinges, the point where the leaves meet, and the height of the stone. `u` leads up the canal, against which the leaves lean. */
export const gateOf = ([ax, ay, bx, by, ux, uy, high, , above, below]: Row) => {
  const mx = (ax + bx) / 2,
    my = (ay + by) / 2,
    half = Math.hypot(bx - ax, by - ay) / 2,
    top = Math.max(above, below, high + 0.45),
    mitre: Flat = [mx + ux * half * LEAN, my + uy * half * LEAN],
    leaves = [
      [ax, ay],
      [bx, by],
    ].map(([x, y]) => {
      const nx = (x - mx) / half,
        ny = (y - my) / half,
        long = Math.hypot(x - mitre[0], y - mitre[1]),
        vx = (x - mitre[0]) / long,
        vy = (y - mitre[1]) / long,
        side = Math.sign(vx * uy - vy * ux) || 1;
      return {
        long,
        way: [vx, vy] as Flat,
        /** On land: metres up the canal from the hinge, and metres from the water. */
        land: (d: number, o: number): Flat => [x + ux * d + nx * o, y + uy * d + ny * o],
        /** On the leaf: metres from the mitre, and metres down the canal from its middle. */
        leaf: (s: number, off: number): Flat => [
          mitre[0] + vx * s + vy * side * off,
          mitre[1] + vy * s - vx * side * off,
        ],
      };
    });
  return {
    top,
    stone: top + STONE,
    below,
    mitre,
    u: [ux, uy] as Flat,
    leaves,
    /** The middle of the walk, `off` metres down the canal from the leaves: there both halves of it meet. */ corner: (
      off: number,
    ): Flat => {
      const d = off * Math.hypot(1, LEAN);
      return [mitre[0] - ux * d, mitre[1] - uy * d];
    },
    rungs: Math.round((top - below) / RISE),
  };
};
type Gate = ReturnType<typeof gateOf>;
/** The landing of the steps ends so many metres before the hinge. */
export const LANDS = 0.2;
const STAIRS = [2.35 - 0.85, 2.35 + 0.85] as const,
  SIDES = [pier / 2 - 0.1 - pier / 2 - 0.08, pier / 2 - 0.1 + pier / 2 + 0.08] as const,
  FAR = [-along[0] - 0.08, along[1] + 0.08] as const;
const floor = (ring: readonly Flat[], z: (x: number, y: number) => number): Raised => {
  const xs = ring.map(([x]) => x),
    ys = ring.map(([, y]) => y),
    x0 = Math.min(...xs) - 1,
    y0 = Math.min(...ys) - 1,
    n = Math.ceil(Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) / 2) + 2;
  return {
    low: true,
    rings: [[...ring, ring[0]].map(([x, y]) => [x, y, z(x, y), z(x, y)])],
    grid: {
      x: x0,
      y: y0,
      n,
      z: Array.from({ length: n * n }, (_, k) => z(x0 + 0.5 + (k % n) * 2, y0 + 0.5 + Math.floor(k / n) * 2)),
    },
  };
};
const planks = ({ corner, leaves: [a, b] }: Gate, inner: number, outer: number, end: number): Flat[] => [
  a.leaf(a.long + end, inner),
  corner(inner),
  b.leaf(b.long + end, inner),
  b.leaf(b.long + end, outer),
  corner(outer),
  a.leaf(a.long + end, outer),
];
/** How high the steps are, `d` metres up the canal from the hinge. */
const stepAt = ({ below, top, rungs }: Gate, d: number): number =>
  below + (top - below) * ((d + climb + ends) / climb + 0.5 / rungs);
/** The stone at both ends of a gate and the steps up to it. */
export const stones = (row: Row): Raised[] => {
  const g = gateOf(row),
    { stone, rungs, u } = g;
  return g.leaves.flatMap(({ land }) => {
    const [fx, fy] = land(0, 0),
      z = (x: number, y: number): number => stepAt(g, (x - fx) * u[0] + (y - fy) * u[1]),
      rect = (d0: number, d1: number, [o0, o1]: readonly [number, number]): Flat[] => [
        land(d0, o0),
        land(d1, o0),
        land(d1, o1),
        land(d0, o1),
      ];
    return [
      floor(rect(...FAR, SIDES), () => stone),
      ...(rungs > 0
        ? [
            floor(rect(-climb - ends, -ends, STAIRS), z),
            floor(rect(-ends, -LANDS, [STAIRS[0] - 0.05, STAIRS[1]]), () => stone),
          ]
        : []),
    ];
  });
};
/** The walk over a gate: for feet only. */
export const walk = (row: Row): Raised => {
  const g = gateOf(row);
  return floor(planks(g, FEW, to + EDGE, onto), () => g.stone);
};
/** What stops him, eight numbers a wall as src/player/rails.ts has them: the balance beams from under his head to over his knees, the rail that leads him along the planks, the winches, and the sides of the stone for whoever stands lower. */
export const bars = (row: Row): number[] => {
  const g = gateOf(row),
    { leaves, corner, top, stone, rungs, below } = g,
    parts = Math.ceil(rungs / 2);
  return leaves.flatMap(({ land, leaf, long }) => {
    const wall = (a: Flat, b: Flat, foot: number, high: number, lifted = 0): number[] => [
        ...a,
        ...b,
        lifted,
        high - foot - OVER,
        foot,
        -1,
      ],
      round = (d0: number, d1: number, o0: number, o1: number, foot: number, high: number): number[] => {
        const ring = [land(d0, o0), land(d1, o0), land(d1, o1), land(d0, o1)];
        return ring.flatMap((p, k) => wall(p, ring[(k + 1) % 4], foot, high));
      },
      [d, o] = WINCH;
    const flank = STAIRS.flatMap((side) =>
      Array.from({ length: parts }, (_, k) => {
        const from = -climb - ends + (climb * k) / parts;
        return wall(land(from, side), land(from + climb / parts, side), below - 4, stepAt(g, from) - KNEE);
      }).flat(),
    );
    return [
      ...wall(leaf(0.1, 0), leaf(long + out, 0), top + UP - BODY, top + UP + bar - 0.1, 0.3),
      ...wall(corner(RAIL), leaf(long - 0.15, RAIL), stone - 1, stone + rail - 0.1),
      ...wall(leaf(long - 0.15, RAIL), land(FAR[0], LEADS), stone - KNEE, stone + rail - 0.1),
      ...round(d - 0.36, d + 0.36, o - 0.55, o + 0.55, stone - 1, stone + 0.6),
      ...round(...FAR, ...SIDES, stone - 6, stone - KNEE),
      ...flank,
      ...(parts ? wall(land(-ends, STAIRS[1]), land(-LANDS, STAIRS[1]), stone - 6, stone - KNEE) : []),
    ];
  });
};
/** Is this on or at a walk over a gate, where he goes sideways past the beam? */
export const slim = (row: Row, x: number, y: number): boolean => {
  const { mitre, leaves, u } = gateOf(row),
    dx = x - mitre[0],
    dy = y - mitre[1];
  if (Math.hypot(dx, dy) > leaves[0].long + 3) return false;
  return (
    -(dx * u[0] + dy * u[1]) > -0.5 &&
    leaves.some(({ way: [vx, vy], long }) => {
      const s = dx * vx + dy * vy,
        off = Math.abs(dx * vy - dy * vx);
      return s > -1 && s < long + onto + 0.3 && off < to + 0.5;
    })
  );
};

/** Draws the walk: planks on brackets beside the balance beams, level with the stone, and a white rail on its outer side. */
export const footway = (h: Heap, row: Row): void => {
  const { leaves, corner, stone, below } = gateOf(row),
    level = below - 9,
    z = stone + LIP,
    high = ([x, y]: Flat, up: number): Spot => [x, y, up];
  for (const { leaf, long, way } of leaves) {
    const end = long + 0.3,
      a = corner(from),
      b = leaf(end, from),
      c = leaf(end, to),
      d = corner(to),
      left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0,
      s = (p: Flat): number => (p[0] - a[0]) * way[0] + (p[1] - a[1]) * way[1];
    const quad = (ring: readonly Flat[], up: number, down: boolean): void => {
      const list = left === down ? [...ring].reverse() : ring;
      face(
        h,
        list.map((p) => high(p, up)),
        list.map((p) => [s(p), ring.indexOf(p) > 1 ? to - from : 0]),
        BOARD,
        level,
        BOTH,
      );
    };
    quad([a, b, c, d], z, false);
    quad([a, b, c, d], z - 0.07, true);
    for (const [p, q] of [
      [a, b],
      [c, d],
    ]) {
      const [e, f] = left ? [p, q] : [q, p];
      face(
        h,
        [high(e, z - 0.07), high(f, z - 0.07), high(f, z), high(e, z)],
        [
          [s(e), 0],
          [s(f), 0],
          [s(f), 0.07],
          [s(e), 0.07],
        ],
        BOARD,
        level,
        BOTH,
      );
    }
    const many = Math.max(2, Math.round(long / every)),
      posts = Array.from({ length: many }, (_, k) => 0.45 + ((long - 0.45) * k) / (many - 1));
    for (const at of posts) {
      beam(
        h,
        high(leaf(at, thick / 2 - 0.02), stone - 0.27),
        high(leaf(at, to), stone - 0.27),
        0.12,
        0.215,
        OAK,
        level,
      );
      const [px, py] = leaf(at, to - 0.04);
      beam(
        h,
        [px - way[0] * 0.035, py - way[1] * 0.035, z - 0.1],
        [px + way[0] * 0.035, py + way[1] * 0.035, z - 0.1],
        0.07,
        rail + 0.06,
        WHITE,
        level,
      );
    }
    beam(
      h,
      high(corner(to - 0.04), z + rail - 0.08),
      high(leaf(end, to - 0.04), z + rail - 0.08),
      0.09,
      0.08,
      WHITE,
      level,
    );
  }
  for (const { land } of leaves)
    beam(
      h,
      high(land(WINCH[0] - 0.5, WINCH[1]), stone - 0.6),
      high(land(WINCH[0] + 0.5, WINCH[1]), stone - 0.6),
      1.36,
      0.6,
      SLAB,
      level,
    );
};
