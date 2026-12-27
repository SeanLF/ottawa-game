import { ASHLAR, BOARD, CANVAS, LAMP, OAK, PAINT } from "./kinds.ts";
import { placed, type Stop, wide } from "./lane.ts";
import type { Post } from "../core/room.ts";
import rules from "./life.json" with { type: "json" };
import { beam, BOTH, face, FROST, type Heap, ICE, ICE_TODAY, type Spot } from "./sweep.ts";

const LEGS = 1.6;

export type Place = (along: number, over: number, high: number) => Spot;
export const facing = (stop: Stop, side: 1 | -1, back: number): { put: Place; from: number } => {
  const from = (side > 0 ? stop.left : stop.right) - back,
    nx = -stop.uy * side,
    ny = stop.ux * side;
  return {
    from,
    put: (along, over, high) => [
      stop.x + stop.ux * along + nx * (from + over),
      stop.y + stop.uy * along + ny * (from + over),
      stop.level + high,
    ],
  };
};
const stairs = (h: Heap, put: Place) => {
  for (let k = 0; k < 5; k += 1)
    beam(h, put(-2.2, -k * 0.42, 0.02), put(2.2, -k * 0.42, 0.02), 0.42, 0.78 - k * 0.16, BOARD, -9, ICE_TODAY);
  for (const s of [-2.45, 2.45]) beam(h, put(s, 0.3, 0.02), put(s, -1.9, 0.02), 0.26, 0.46, OAK, -9, ICE_TODAY);
};
/** How high the seat of such a bench is over its floor. */
export const BENCH = 0.47;
export const bench = (h: Heap, put: Place, show = ICE) => {
  beam(h, put(-1.3, 0, 0.4), put(1.3, 0, 0.4), 0.44, 0.07, BOARD, -9, show);
  for (const s of [-1, 1]) beam(h, put(s, -0.18, 0.02), put(s, 0.18, 0.02), 0.14, 0.38, OAK, -9, show);
};
/** A hut stands before the ice does: on legs in the water, with its shutters closed until people skate. */
const hut = (h: Heap, put: Place, tone: number, open: boolean) => {
  const [long, deep, high] = rules.winter.hut,
    l = long / 2,
    d = deep / 2,
    top = high + 0.85,
    over = 0.32;
  for (const s of [-1, 1]) beam(h, put(-l, s * d * 0.7, 0), put(l, s * d * 0.7, 0), 0.2, 0.16, OAK, -9, BOTH);
  for (const s of [-1, 1])
    for (const o of [-1, 1])
      beam(
        h,
        put(s * (l - 0.3) - 0.12, o * d * 0.7, -LEGS),
        put(s * (l - 0.3) + 0.12, o * d * 0.7, -LEGS),
        0.24,
        LEGS + 0.02,
        OAK,
        -9,
        BOTH,
      );
  if (!open)
    for (const s of [-1, 0, 1])
      beam(
        h,
        put((s * long) / 3 - long / 6 + 0.07, -d - 0.05, 1.08),
        put((s * long) / 3 + long / 6 - 0.07, -d - 0.05, 1.08),
        0.06,
        0.95,
        BOARD,
        -9,
        BOTH,
      );
  const wall = (a: Spot, b: Spot, low: number, up: number) => {
    beam(h, [a[0], a[1], a[2] + low], [b[0], b[1], b[2] + low], 0.1, up - low, tone, -9, BOTH);
  };
  wall(put(-l, d, 0.16), put(l, d, 0.16), 0, high - 0.28);
  wall(put(-l, -d, 0.16), put(l, -d, 0.16), 0, 0.9);
  wall(put(-l, -d, 0.16), put(l, -d, 0.16), 1.95, high - 0.28);
  for (const s of [-l, l]) wall(put(s, -d, 0.16), put(s, d, 0.16), 0, high - 0.16);
  for (const s of [-l, -l / 3, l / 3, l])
    beam(h, put(s - 0.06, -d, 1.0), put(s + 0.06, -d, 1.0), 0.12, 1.2, OAK, -9, BOTH);
  beam(h, put(-l + 0.1, -d - 0.16, 1.02), put(l - 0.1, -d - 0.16, 1.02), 0.42, 0.06, BOARD, -9, BOTH);
  beam(h, put(-l + 0.06, 0.2, 0.3), put(l - 0.06, 0.2, 0.3), 0.05, 1.9, BOARD, -9, BOTH);
  face(
    h,
    [
      put(-l + 0.12, -d + 0.02, 1.8),
      put(l - 0.12, -d + 0.02, 1.8),
      put(l - 0.12, -d + 0.02, 1.95),
      put(-l + 0.12, -d + 0.02, 1.95),
    ],
    [
      [0, 0],
      [long, 0],
      [long, 0.15],
      [0, 0.15],
    ],
    LAMP,
    -9,
    BOTH,
  );
  for (const s of [-1.35, 1.35])
    beam(h, put(s, -d - 0.1, high - 0.3), put(s, -d - 0.02, high - 0.3), 0.08, 0.72, OAK, -9, BOTH);
  for (const s of [-l, l])
    face(
      h,
      [put(s, -d, high), put(s, d, high), put(s, 0, top)],
      [
        [0, 0],
        [deep, 0],
        [d, top - high],
      ],
      tone,
      -9,
      BOTH,
    );
  for (const s of [-1, 1])
    face(
      h,
      [
        put(-l - over, s * (d + over), high - 0.28),
        put(l + over, s * (d + over), high - 0.28),
        put(l + over, 0, top + 0.04),
        put(-l - over, 0, top + 0.04),
      ],
      [
        [0, 0],
        [long, 0],
        [long, 2],
        [0, 2],
      ],
      BOARD,
      -9,
      BOTH,
    );
  face(
    h,
    [
      put(-l + 0.1, -d - 0.05, high - 0.12),
      put(l - 0.1, -d - 0.05, high - 0.12),
      put(l - 0.1, -d - 1.25, high - 0.5),
      put(-l + 0.1, -d - 1.25, high - 0.5),
    ],
    [
      [0, 0],
      [long, 0],
      [long, 1.2],
      [0, 1.2],
    ],
    CANVAS,
    -9,
    BOTH,
  );
};
const hearth = (h: Heap, put: Place) => {
  const { round, seat } = rules.winter.fire,
    corner = (k: number, r: number, high: number) =>
      put(Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r, high);
  for (let k = 0; k < 8; k += 1) beam(h, corner(k, round, 0), corner(k + 1.04, round, 0), 0.24, 0.32, ASHLAR, -9, ICE);
  for (const [a, b, z] of [
    [0.3, 4.3, 0.12],
    [2.1, 6.1, 0.2],
    [1.2, 5.2, 0.28],
  ])
    beam(h, corner(a, round * 0.7, z), corner(b, round * 0.7, z), 0.13, 0.12, OAK, -9, ICE);
  for (const s of [-1, 1]) {
    beam(h, put(s * seat, -0.9, 0.24), put(s * seat, 0.9, 0.24), 0.36, 0.2, OAK, -9, ICE);
    for (const o of [-0.6, 0.6]) beam(h, put(s * seat, o - 0.1, 0), put(s * seat, o + 0.1, 0), 0.3, 0.26, OAK, -9, ICE);
  }
};
const pole = (h: Heap, put: Place) => {
  const { along, high } = rules.winter.flag;
  beam(h, put(along - 0.05, 0, 0), put(along + 0.05, 0, 0), 0.1, high, OAK, -9, FROST);
};
/** What one bumps into at a hut. */
export const wallsAt = (n: Stop): Post[] => {
  const {
      huts,
      hut: [long, deep],
    } = rules.winter,
    p = placed(n);
  if (!wide(n) || p.hut < 0) return [];
  const { put } = facing(n, p.side, huts.back);
  return [-1, 1].map((s) => {
    const [x, y] = put((s * (long - deep)) / 2, 0, 0);
    return { x, y, r: deep / 2 };
  });
};
/** And on the ice around it: fires with their seats, and benches. */
export const postsAt = (n: Stop): Post[] => {
  const { benches, fire } = rules.winter,
    p = placed(n),
    out: Post[] = [];
  if (!wide(n)) return out;
  const add = (back: number, spots: readonly number[], r: number): void => {
    const { put } = facing(n, p.side, back);
    for (const a of spots) {
      const [x, y] = put(a, 0, 0);
      out.push({ x, y, r });
    }
  };
  if (p.fire) {
    add(fire.back, [0], fire.round);
    add(fire.back, [-fire.seat, fire.seat], 0.3);
  }
  if (p.bench) add(benches.back, [-1, 0, 1], 0.3);
  return out;
};
export const onIce = (h: Heap, stops: Stop[]) => {
  const { benches, fire } = rules.winter;
  for (const n of stops) {
    const p = placed(n);
    if (p.stairs) for (const s of [1, -1] as const) stairs(h, facing(n, s, 0.15).put);
    if (p.stairs) pole(h, facing(n, p.side, 0.5).put);
    if (!wide(n)) continue;
    if (p.fire) hearth(h, facing(n, p.side, fire.back).put);
    if (p.bench) bench(h, facing(n, p.side, benches.back).put);
  }
};
export const cabins = (h: Heap, stops: Stop[], open: boolean): void => {
  const { huts, kinds } = rules.winter;
  for (const n of stops) {
    const p = placed(n);
    if (wide(n) && p.hut >= 0)
      hut(h, facing(n, p.side, huts.back).put, kinds[p.hut].paint ? PAINT + kinds[p.hut].paint / 10 : BOARD, open);
  }
};
