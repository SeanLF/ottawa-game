import * as THREE from "three";
import { post } from "../rinks/build";
import type { Post } from "../core/room";
import { BOARD, CANVAS, OAK, PAINT, SNOW } from "../water/kinds";
import { built } from "../water/stone";
import { beam, BOTH, face, heap, type Heap, type Spot } from "../water/sweep";
import type { Course } from "./course.ts";
import ground from "./ground.json";
import { ice } from "./look";

/** The deck lies so far under the ice, and its beams so far. */
const DECK = 0.32,
  UNDER = 0.72,
  THICK = 0.12,
  PART = 56,
  LEVEL = -99,
  GREEN = PAINT + 0.4,
  OCHRE = PAINT + 0.3,
  FLOOR = 2.6;
/** The ground under one edge of the track: 1 is the left one, 0 the middle, -1 the right one. */
const under = (s: number, side: number): number => {
  const k = Math.min(ground.length - 2, Math.max(0, Math.floor(s / 2))),
    t = Math.min(1, Math.max(0, s / 2 - k)),
    n = 1 - side;
  return ground[k][n] * (1 - t) + ground[k + 1][n] * t;
};
/** The trestles stand clear of the gates of the locks. */
const trestles = (c: Course): number[] => {
  const { first, each, bays } = c.plan.locks,
    bay = each / bays,
    out: number[] = [];
  for (let s = (first + bay / 2) % bay; s < c.long; s += bay)
    if (
      Math.min(c.top(s, 0) - under(s, 1), c.top(s, 0) - under(s, -1)) > DECK + 0.5 ||
      Math.max(c.top(s, 0) - under(s, 1), c.top(s, 0) - under(s, -1)) > 1.3
    )
      out.push(s);
  return out;
};
/** Whether the boards leave a way out here. */
const gap = (c: Course, s: number, side: number): boolean =>
  c.plan.open.some(([from, to, on]) => on === side && s >= from && s <= to);
const spotOf =
  (c: Course) =>
  (s: number, d: number, up: number): Spot => {
    const [x, y] = c.spot(s, d),
      { half } = c.at(s);
    return [x, y, c.top(s, Math.max(-half, Math.min(half, d))) + up];
  };
/** What stands of the track between two places on the way. */
const timber = (c: Course, from: number, to: number): Heap => {
  const h = heap(),
    at = spotOf(c),
    show = BOTH,
    { board, gate, finish } = c.plan;
  const strip = (
    s0: number,
    s1: number,
    edge: (half: number) => readonly [number, number],
    low: number,
    high: number,
    kind: number,
  ): void => {
    const [a0, a1] = edge(c.at(s0).half),
      [b0, b1] = edge(c.at(s1).half),
      sides = (d0: number, d1: number, over: 1 | -1): void => {
        const p = [at(s0, d0, low), at(s1, d1, low), at(s1, d1, high), at(s0, d0, high)],
          look: [number, number][] = [
            [s0, low],
            [s1, low],
            [s1, high],
            [s0, high],
          ];
        face(h, over > 0 ? p : p.reverse(), over > 0 ? look : look.reverse(), kind, LEVEL, show);
      },
      lid = (z: number, over: 1 | -1): void => {
        const p = [at(s0, a0, z), at(s1, b0, z), at(s1, b1, z), at(s0, a1, z)],
          look: [number, number][] = [
            [s0, a0],
            [s1, b0],
            [s1, b1],
            [s0, a1],
          ];
        face(h, over > 0 ? p : p.reverse(), over > 0 ? look : look.reverse(), kind, LEVEL, show);
      };
    sides(a0, b0, 1);
    sides(a1, b1, -1);
    lid(high, 1);
    lid(low, -1);
  };
  const cloth = (s0: number, s1: number, off: number, side: number, low: number, high: number, kind: number): void => {
    const d = (s: number): number => side * (c.at(s).half + off),
      p = [at(s0, d(s0), low), at(s1, d(s1), low), at(s1, d(s1), high), at(s0, d(s0), high)];
    face(
      h,
      side > 0 ? p.reverse() : p,
      side > 0
        ? [
            [s0, high],
            [s1, high],
            [s1, low],
            [s0, low],
          ]
        : [
            [s0, low],
            [s1, low],
            [s1, high],
            [s0, high],
          ],
      kind,
      LEVEL,
      show,
    );
  };
  for (let s = from; s < to; s += 1) {
    const e = Math.min(to, s + 1),
      mid = (s + e) / 2;
    for (const side of [-1, 1] as const) {
      const out =
        (a: number, b: number) =>
        (half: number): readonly [number, number] =>
          side > 0 ? [half + a, half + b] : [-half - b, -half - a];
      strip(s, e, out(-0.12, 0.16), -UNDER, -DECK + 0.02, OAK);
      if (gap(c, mid, side)) {
        strip(s, e, out(0, THICK), -DECK, 0.02, OAK);
        continue;
      }
      strip(s, e, out(0, THICK), -DECK, board, BOARD);
      strip(s, e, out(-0.02, THICK + 0.03), board, board + 0.06, OAK);
      strip(s, e, out(-0.025, 0.02), -0.02, 0.2, OCHRE);
      const panel = Math.floor(mid / 6),
        more = (panel * 7 + (side > 0 ? 3 : 0)) % 4;
      if (more < 2 && mid - panel * 6 > 0.5 && mid - panel * 6 < 5.5)
        cloth(s, e, THICK + 0.045, side, -0.05, board - 0.08, more ? GREEN : CANVAS);
      const low = under(mid, side) - 0.2,
        over = c.top(mid, side * c.at(mid).half) - low;
      if (over < 1.5) cloth(s, e, THICK + 0.01, side, -over, -DECK, OAK);
    }
    if (s >= FLOOR - 1) {
      const p = [-1, 0, 1].map((q) => [at(s, q * c.at(s).half, -DECK), at(e, q * c.at(e).half, -DECK)]);
      for (const k of [0, 1])
        face(
          h,
          [p[k + 1][0], p[k + 1][1], p[k][1], p[k][0]],
          [
            [s, k * 3],
            [e, k * 3],
            [e, k * 3 + 3],
            [s, k * 3 + 3],
          ],
          BOARD,
          LEVEL,
          show,
        );
    }
  }
  for (const s of trestles(c)) {
    if (s < from || s >= to) continue;
    const { half } = c.at(s),
      feet = [1, -1].map((side) => {
        const d = side * (half + 0.02),
          top = at(s, d, -UNDER),
          z = under(s, side) - 0.5;
        return { d, top, foot: [top[0], top[1], z] as Spot };
      });
    for (const { foot, top } of feet) post(h, foot, 0.24, top[2] - foot[2], OAK, show);
    const [l, r] = feet,
      low = Math.min(l.top[2], r.top[2]);
    beam(h, [l.top[0], l.top[1], l.top[2] - 0.26], [r.top[0], r.top[1], r.top[2] - 0.26], 0.2, 0.28, OAK, LEVEL, show);
    const bays = Math.max(1, Math.round((low - Math.max(l.foot[2], r.foot[2])) / 4.2)),
      foot = Math.max(l.foot[2], r.foot[2]) + 0.6;
    if (low - foot > 1.6)
      for (let k = 0; k < bays; k += 1) {
        const a = foot + ((low - foot) * k) / bays,
          b = foot + ((low - foot) * (k + 1)) / bays - 0.3;
        beam(h, [l.foot[0], l.foot[1], a], [r.foot[0], r.foot[1], b], 0.08, 0.2, OAK, LEVEL, show);
        beam(h, [r.foot[0], r.foot[1], a], [l.foot[0], l.foot[1], b], 0.08, 0.2, OAK, LEVEL, show);
        if (k) beam(h, [l.foot[0], l.foot[1], a - 0.1], [r.foot[0], r.foot[1], a - 0.1], 0.1, 0.2, OAK, LEVEL, show);
      }
  }
  const arch = (s: number, tall: number): void => {
    const { half } = c.at(s),
      l = at(s, half + 0.32, -UNDER),
      r = at(s, -half - 0.32, -UNDER),
      up = c.top(s, 0) + tall;
    for (const p of [l, r]) post(h, p, 0.28, up + 0.35 - p[2], OAK, show);
    beam(h, [l[0], l[1], up], [r[0], r[1], up], 0.24, 0.3, OAK, LEVEL, show);
    const { way } = c.at(s),
      fx = Math.cos(way),
      fy = Math.sin(way),
      wide = Math.hypot(l[0] - r[0], l[1] - r[1]);
    for (const off of [-0.14, 0.14]) {
      const a: Spot = [l[0] + fx * off, l[1] + fy * off, 0],
        b: Spot = [r[0] + fx * off, r[1] + fy * off, 0],
        z = [up + 0.24, up - 0.75];
      face(
        h,
        [
          [a[0], a[1], z[1]],
          [b[0], b[1], z[1]],
          [b[0], b[1], z[0]],
          [a[0], a[1], z[0]],
        ],
        [
          [0, 0],
          [wide, 0],
          [wide, 1],
          [0, 1],
        ],
        CANVAS,
        LEVEL,
        show,
      );
    }
  };
  if (gate >= from && gate < to) arch(gate, 3.2);
  if (finish >= from && finish < to) arch(finish, 3.9);
  if (from === 0) {
    const {
        stairs: { long, half: wide, foot },
        high,
      } = c.plan,
      half = c.at(0).half,
      top = high[0][1],
      count = Math.round((top - foot) / 0.17);
    for (let s = 0; s < FLOOR; s += 0.65) {
      const e = Math.min(FLOOR, s + 0.65),
        p = [at(s, half, 0), at(s, -half, 0), at(e, -half, 0), at(e, half, 0)];
      face(
        h,
        p,
        [
          [0, s],
          [half * 2, s],
          [half * 2, e],
          [0, e],
        ],
        BOARD,
        LEVEL,
        show,
      );
    }
    for (const side of [-1, 1]) {
      const a = at(0, side * wide, -UNDER),
        b = at(0, side * (half + THICK), -UNDER);
      beam(h, a, b, THICK, UNDER + 1.15, BOARD, LEVEL, show);
      beam(h, [a[0], a[1], top + 1.15], [b[0], b[1], top + 1.15], THICK + 0.05, 0.06, OAK, LEVEL, show);
    }
    for (let k = 0; k < count; k += 1) {
      const s = (-long * (k + 0.5)) / count,
        z = top - ((top - foot) * (k + 1)) / count,
        a = at(s, wide, 0),
        b = at(s, -wide, 0);
      beam(h, [a[0], a[1], z], [b[0], b[1], z], long / count + 0.03, 0.09, BOARD, LEVEL, show);
    }
    for (const side of [-1, 1]) {
      const a = at(0, side * (wide + 0.06), 0),
        b = at(-long, side * (wide + 0.06), 0);
      beam(h, [a[0], a[1], top - 0.35], [b[0], b[1], foot - 0.35], 0.1, 1.35, BOARD, LEVEL, show);
      beam(h, [a[0], a[1], top + 1], [b[0], b[1], foot + 1], 0.15, 0.06, OAK, LEVEL, show);
      for (const u of [0.35, 0.7]) {
        const p = at(-long * u, side * (wide + 0.06), 0),
          z = foot - 0.4;
        post(h, [p[0], p[1], z], 0.18, top + (foot - top) * u - 0.3 - z, OAK, show);
      }
    }
  }
  if (to >= c.long) {
    const s = c.long,
      half = c.at(s).half,
      a = at(s, half + THICK, -DECK),
      b = at(s, -half - THICK, -DECK);
    beam(h, a, b, 0.16, DECK + 1.15, BOARD, LEVEL, show);
    for (let k = 0; k < 9; k += 1) {
      const u = (k / 4 - 1) * half,
        v = ((k + 1) / 4 - 1) * half;
      if (k > 7) break;
      const bump = (q: number): number => 0.75 + 0.22 * Math.sin(q * 2.1) + 0.12 * Math.sin(q * 5.3);
      for (const [s0, s1, z0, z1] of [
        [s - 2.6, s - 1.2, 0, 0.72],
        [s - 1.2, s - 0.1, 0.72, 1],
      ] as const)
        face(
          h,
          [at(s0, v, z0 * bump(v)), at(s0, u, z0 * bump(u)), at(s1, u, z1 * bump(u)), at(s1, v, z1 * bump(v))],
          [
            [s0, v],
            [s0, u],
            [s1, u],
            [s1, v],
          ],
          SNOW,
          LEVEL,
          show,
        );
    }
  }
  return h;
};
/** Everything of the track, one piece at a time, the ice first. */
export const pieces = function* (c: Course): Generator<THREE.Mesh> {
  yield ice(c, FLOOR);
  for (let s = 0; s < c.long; s += PART) yield built(timber(c, s, Math.min(c.long, s + PART)));
};
/** What stops whoever walks beside or under it: the boards at the height of the ice, the legs from the ground. */
export const bars = (c: Course): Post[] => {
  const out: Post[] = [],
    put = (s: number, d: number, z: number, r: number): void => {
      const [x, y] = c.spot(s, d);
      out.push({ x, y, r, z });
    };
  for (let s = 0; s <= c.long; s += 0.8)
    for (const side of [-1, 1])
      if (!gap(c, s, side)) {
        const { half } = c.at(s);
        put(s, side * (half + 0.35), c.top(s, side * half), 0.35);
      }
  const half = c.at(c.long).half;
  for (let d = -half; d <= half; d += 0.8) put(c.long + 0.35, d, c.top(c.long, d), 0.35);
  for (const s of trestles(c)) for (const side of [-1, 1]) put(s, side * (c.at(s).half + 0.02), under(s, side), 0.16);
  return out;
};
