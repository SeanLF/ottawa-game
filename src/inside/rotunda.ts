import type { Blueprint } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import { type Arch, boss, facet, lancets, onArches, pointed, rib, soffits } from "./gothic.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

type Room = Blueprint["rooms"][number];
export type Fan = Extract<Room["ceiling"], { kind: "fan" }>;
const GREY = (v: number): Tint => [v, v, v],
  GREEN: Tint = [0.018, 0.05, 0.038],
  INK: Tint = [0.03, 0.035, 0.035],
  WARM: Tint = [1.25, 0.86, 0.5],
  ROUND = 96,
  RINGS = 12,
  THICK = 0.45;
/** The arches on one side of it: a wide one between two narrow ones. */
export const ARCHES = [
    { off: -2.18, half: 0.62 },
    { off: 0, half: 1.22 },
    { off: 2.18, half: 0.62 },
  ],
  STRAIGHT = 2.55;
const LIGHTS = [-1.68, -0.56, 0.56, 1.68],
  SILL = 5.75;

/** The corners where its outer piers stand. */
export const cornersAt = ([x, y]: Point, inner: number, sides: number): Point[] =>
  Array.from({ length: sides }, (_, k): Point => {
    const a = -Math.PI / 2 - Math.PI / sides + (2 * Math.PI * k) / sides,
      r = inner / Math.cos(Math.PI / sides);
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
/** A fan vault: it climbs away from every pier like a trumpet, until two of them meet. */
export const fanned = (
  { spring, core, reach }: Fan,
  crown: number,
  piers: readonly Point[],
  x: number,
  y: number,
): number => {
  const far = Math.min(...piers.map(([a, b]) => Math.hypot(x - a, y - b))),
    u = Math.max(0, Math.min(1, (far - core) / (reach - core)));
  return spring + (crown - spring) * Math.sqrt(1 - (1 - u) ** 2);
};
const inlay = (kit: Kit, [x, y]: Point, z: number): void => {
  const ring = (
      stuff: "paint" | "trim",
      low: (a: number) => number,
      top: (a: number) => number,
      up: number,
      tint: Tint | ((j: number, k: number) => Tint),
      parts = ROUND,
    ): void => {
      kit[stuff].sheet(
        [low, top].map((f) =>
          Array.from({ length: parts + 1 }, (_, k): Spot => {
            const a = (2 * Math.PI * k) / parts,
              r = f(a);
            return [x + r * Math.cos(a), y + r * Math.sin(a), z + up];
          }),
        ),
        tint,
      );
    },
    wave = (a: number): number => 3.75 + 0.34 * Math.sin(a * 12);
  ring(
    "trim",
    () => 0.6,
    () => 7.1,
    0.006,
    (_, k) => GREY(k % 4 ? 1.02 : 0.93),
  );
  ring(
    "paint",
    () => 6.75,
    () => 7.3,
    0.01,
    GREEN,
  );
  ring(
    "paint",
    () => 4.7,
    () => 5.15,
    0.01,
    GREEN,
  );
  ring(
    "paint",
    (a) => wave(a) - 0.24,
    (a) => wave(a) + 0.24,
    0.01,
    INK,
    ROUND * 2,
  );
  ring(
    "paint",
    () => 0.5,
    (a) => 1.05 + 0.6 * Math.abs((((a * 8) / Math.PI) % 2) - 1),
    0.01,
    INK,
  );
};
/** An eight-sided hall with one column in its middle, arches with a gallery over them all round, and a fan vault. */
export const fan = function* (kit: Kit, r: Room, z: number, c: Fan): Generator<"frame", void> {
  const mid: Point = [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2],
    outer = (r.box[2] - r.box[0]) / 2,
    half = c.inner * Math.tan(Math.PI / r.sides),
    corners = cornersAt(mid, c.inner, r.sides),
    piers = [mid, ...corners],
    up = (x: number, y: number): number => z + fanned(c, r.high, piers, x, y);
  const turns = Array.from({ length: r.sides }, (_, k) => -Math.PI / 2 + (2 * Math.PI * k) / r.sides),
    arches = ARCHES.map((a): Arch => ({ at: half + a.off, half: a.half, straight: STRAIGHT })),
    holes = LIGHTS.map((s) => pointed(half + s, 0.42, SILL, 1.15, 4));
  inlay(kit, mid, z);
  for (const turn of turns) {
    const p = facet(mid, c.inner, turn, half),
      back = facet(mid, outer, turn, outer * Math.tan(Math.PI / r.sides)),
      n = 14,
      more = THICK * Math.tan(Math.PI / r.sides),
      at = (s: number, out: number, h: number): Spot => [...p.spot(s, out), z + h];
    const head: Point[] = [
      [0, 0],
      [2 * half, 0],
      ...Array.from({ length: n + 1 }, (_, k): Point => {
        const s = 2 * half * (1 - k / n),
          [x, y] = p.spot(s, 0);
        return [s, up(x, y) - z];
      }),
    ];
    kit.stone.face(p.line, z, onArches(head, arches), holes, GREY(0.98));
    soffits(kit.stone, kit.trim, p, z, arches, THICK, GREY(0.84));
    lancets(kit.trim, kit.trim, p, z, holes, 0.9, GREY(0.95), WARM);
    for (const a of arches) {
      const foot = STRAIGHT + 0.55,
        tip = STRAIGHT + a.half * Math.sqrt(3) + 0.62;
      for (const e of [-1, 1])
        kit.trim.beam(at(a.at + e * (a.half + 0.24), 0.08, foot), at(a.at, 0.08, tip), 0.15, GREY(1.08));
      kit.trim.block(p.spot(a.at, 0.1), turn, [-0.12, 0.12], [-0.13, 0.13], [z + tip - 0.1, z + tip + 0.28], GREY(1.1));
    }
    kit.trim.course(
      [p.spot(2 * half, 0), p.spot(0, 0)],
      [
        [0, z + SILL - 0.75],
        [0.12, z + SILL - 0.7],
        [0.12, z + SILL - 0.6],
        [0.05, z + SILL - 0.55],
        [0.05, z + SILL - 0.14],
        [0.14, z + SILL - 0.1],
        [0.14, z + SILL],
        [0, z + SILL + 0.02],
      ],
      GREY(1.04),
    );
    kit.trim.quad(
      [
        at(-more, -THICK, c.low),
        at(2 * half + more, -THICK, c.low),
        [...back.spot(back.long, 0), z + c.low],
        [...back.spot(0, 0), z + c.low],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GREY(0.72),
    );
    rib(
      kit.trim,
      (t) => {
        const [x, y] = p.spot(2 * half * t, 0.05);
        return [x, y, up(x, y) - 0.05];
      },
      n,
      0.2,
      GREY(1.02),
    );
  }
  yield "frame";
  const far = (a: number): number => {
    const step = (2 * Math.PI) / r.sides,
      off = ((((a + Math.PI / 2 + step / 2) % step) + step) % step) - step / 2;
    return c.inner / Math.cos(off);
  };
  kit.stone.sheet(
    Array.from({ length: RINGS + 1 }, (_, j) =>
      Array.from({ length: ROUND + 1 }, (_, k): Spot => {
        const a = (2 * Math.PI * k) / ROUND,
          d = c.core + (far(a) - c.core) * (j / RINGS),
          x = mid[0] + d * Math.cos(a),
          y = mid[1] + d * Math.sin(a);
        return [x, y, up(x, y)];
      }),
    ),
    GREY(0.94),
    (j, k) => [k * 0.4, j * 0.62],
  );
  const meet = c.inner / Math.cos(Math.PI / r.sides) / 2,
    spray = ([x, y]: Point, turn: number, long: number): void =>
      rib(
        kit.trim,
        (t) => {
          const d = c.core * 0.92 + (long - c.core * 0.92) * t ** 1.6,
            a = x + d * Math.cos(turn),
            b = y + d * Math.sin(turn);
          return [a, b, up(a, b) - 0.06];
        },
        7,
        0.17,
        GREY(1.05),
      );
  for (let k = 0; k < 16; k += 1) spray(mid, (Math.PI * k) / 8, k % 2 ? meet : meet / Math.cos(Math.PI / r.sides));
  yield "frame";
  for (const [k, p] of corners.entries()) {
    const inward = Math.atan2(mid[1] - p[1], mid[0] - p[0]);
    for (const [e, long] of [
      [-2, 0.83],
      [-1, 1.08],
      [0, 1],
      [1, 1.08],
      [2, 0.83],
    ])
      spray(p, inward + (e * Math.PI) / r.sides, meet * long);
    boss(
      kit.trim,
      [
        mid[0] + (c.inner / 2 + 0.75) * Math.cos(turns[k]),
        mid[1] + (c.inner / 2 + 0.75) * Math.sin(turns[k]),
        z + r.high - 0.1,
      ],
      0.36,
      GREY(1.1),
    );
  }
};
