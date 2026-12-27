import { across } from "./large.ts";
import { chance } from "./rules.ts";
import type { Lamp, Spot } from "./tubes.ts";

/** A cable from one front to the one opposite, with so many lanterns on it. */
export interface Span {
  from: Spot;
  to: Spot;
  sag: number;
  lanterns: number;
  hue: number;
  own: number;
}
const APART = 10,
  SHARE = 0.55,
  NARROWEST = 7,
  WIDEST = 24,
  LOWEST = 6.9,
  ROOF = 7.5,
  HIGHEST = 3.5,
  SAG = 0.055,
  EVERY = 2.1,
  OFF = 0.3,
  HUES = [1, 2, 3, 4, 2, 0],
  JOINTS = 10,
  THIN = 0.02,
  SWAY = 0.07;
/** Cables and strings of lanterns across the narrow busy streets, between the places where large signs hang. Only one of two opposite walls asks, so none hangs twice. */
export const spansOf = (
  walls: ArrayLike<number>,
  may: (x: number, y: number) => boolean,
  busy: (mx: number, my: number, nx: number, ny: number) => boolean,
  free: (house: number) => boolean = () => true,
): Span[] => {
  const out: Span[] = [];
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ax = walls[k],
      ay = walls[k + 1],
      long = Math.hypot(walls[k + 2] - ax, walls[k + 3] - ay),
      ux = (walls[k + 2] - ax) / long,
      uy = (walls[k + 3] - ay) / long,
      nx = uy,
      ny = -ux,
      to = walls[k + 5],
      base = walls[k + 6];
    if (
      long < 4.5 ||
      nx + ny * 1.7 <= 0 ||
      walls[k + 4] > 0.5 ||
      to < ROOF ||
      !free(walls[k + 7]) ||
      !busy(ax + (ux * long) / 2, ay + (uy * long) / 2, nx, ny)
    )
      continue;
    const slots = Math.max(1, Math.round(long / APART));
    for (let n = 0; n < slots; n += 1) {
      const lot = chance(ax * 0.7 + ay, n + 50),
        s = (n * long) / slots + 0.5,
        x = ax + ux * s + nx * OFF,
        y = ay + uy * s + ny * OFF;
      if (lot > SHARE) continue;
      const met = across(walls, x, y, nx, ny, WIDEST);
      if (
        !met ||
        met.far < NARROWEST ||
        !met.faces ||
        walls[met.wall + 5] < ROOF ||
        !free(walls[met.wall + 7]) ||
        !may(x + (nx * met.far) / 2, y + (ny * met.far) / 2)
      )
        continue;
      const high = LOWEST + Math.min(HIGHEST, (Math.min(to, walls[met.wall + 5]) - ROOF) * 0.5 * chance(lot, 1)),
        strung = chance(lot, 2) < 0.68;
      out.push({
        from: [x, y, base + high],
        to: [x + nx * met.far, y + ny * met.far, walls[met.wall + 6] + high],
        sag: met.far * SAG * (strung ? 1 : 1.3),
        lanterns: strung ? Math.max(3, Math.round(met.far / EVERY) - 1) : 0,
        hue: HUES[Math.floor(chance(lot, 3) * HUES.length)],
        own: chance(lot, 4),
      });
    }
  }
  return out;
};
const at = ({ from, to, sag }: Span, t: number): Spot => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t - 4 * sag * t * (1 - t),
];
export const lampsUnder = (spans: readonly Span[]): Lamp[] =>
  spans
    .filter((s) => s.lanterns)
    .map((s) => {
      const [x, y, z] = at(s, 0.5);
      return { x, y, z: z - 0.5, hue: s.hue, much: 0.9 };
    });

type Four = (
  corners: readonly (readonly number[])[],
  look: readonly (readonly number[])[],
  lit: readonly number[],
) => void;
/** Half the width of a lantern at each height below its cable, for a lantern of size 1. */
const BODY = [
    [0.05, 0.11],
    [0.16, 0.24],
    [0.38, 0.24],
    [0.5, 0.11],
  ],
  SIDES = 6;
/** Draws a cable as two crossed ribbons, and its lanterns as small six-sided bodies. All of it swings a little: the last two numbers of a corner are when and how far. */
export const strung = (four: Four, span: Span): void => {
  const { from, to, lanterns, hue, own } = span,
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    nx = -(to[1] - from[1]) / long,
    ny = (to[0] - from[0]) / long,
    when = own * 40,
    far = (t: number) => SWAY * Math.sin(Math.PI * t);
  for (const [ox, oy, oz] of [
    [0, 0, THIN],
    [nx * THIN, ny * THIN, 0],
  ])
    for (let k = 0; k < JOINTS; k += 1) {
      const t = k / JOINTS,
        u = (k + 1) / JOINTS,
        [ax, ay, az] = at(span, t),
        [bx, by, bz] = at(span, u);
      four(
        [
          [ax - ox, ay - oy, az - oz],
          [bx - ox, by - oy, bz - oz],
          [bx + ox, by + oy, bz + oz],
          [ax + ox, ay + oy, az + oz],
        ],
        [
          [0, 0, when, far(t)],
          [0, 0, when, far(u)],
          [0, 0, when, far(u)],
          [0, 0, when, far(t)],
        ],
        [hue, 3, own, 1],
      );
    }
  for (let n = 0; n < lanterns; n += 1) {
    const t = (n + 1) / (lanterns + 1),
      [x, y, z] = at(span, t),
      size = 1.1 + 0.6 * chance(own, n + 5),
      lit = [hue, 3, chance(own, n + 9), 0],
      swing = far(t);
    for (let b = 1; b < BODY.length; b += 1)
      for (let s = 0; s < SIDES; s += 1) {
        const [[d0, r0], [d1, r1]] = [BODY[b - 1], BODY[b]],
          [c0, s0, c1, s1] = [s, s + 1].flatMap((q) => [
            Math.cos((q * 2 * Math.PI) / SIDES) * size,
            Math.sin((q * 2 * Math.PI) / SIDES) * size,
          ]);
        four(
          [
            [x + c0 * r1, y + s0 * r1, z - d1 * size],
            [x + c1 * r1, y + s1 * r1, z - d1 * size],
            [x + c1 * r0, y + s1 * r0, z - d0 * size],
            [x + c0 * r0, y + s0 * r0, z - d0 * size],
          ],
          [
            [s, 1 - d1 * 2, when, swing],
            [s + 1, 1 - d1 * 2, when, swing],
            [s + 1, 1 - d0 * 2, when, swing],
            [s, 1 - d0 * 2, when, swing],
          ],
          lit,
        );
      }
  }
};
