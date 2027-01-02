import * as THREE from "three";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { hash } from "../../../base/core/hash-noise.ts";
import { guests, type Spot as Plant, plotOf } from "../../nature/plants/shrubs.ts";
import { BOTH, beam, DREAM, face, type Heap, heap, type Spot, TODAY, WARM } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { BENCH, bench, type Place } from "../../nature/water/skate-facilities.ts";
import { CANVAS, IRON, LAMP, OAK, WHITE } from "../../nature/water/surface-codes.ts";
import type { Fixture } from "../../street/furniture/lamps.ts";
import { boxOf } from "../rinks/ice-sheets.ts";
import { post } from "../rinks/rink-meshes.ts";
import { type Court, spot, type Yard } from "./court-layouts.ts";
import type { Point } from "./court-lines.ts";
import { ground } from "./court-surface.ts";
import rules from "./courts.json" with { type: "json" };
import { hang, hung, type Netting, netting } from "./netting.ts";

type Height = (x: number, y: number) => number | null;
interface Seat {
  x: number;
  y: number;
  z: number;
  face: number;
}
export interface Gate {
  x: number;
  y: number;
  z: number;
  turn: number;
}
export interface Made {
  group: THREE.Group;
  box: [number, number, number, number];
  posts: Topped<Post>[];
  nets: Topped<Post>[];
  wall: Topped<Post>[];
  seats: Seat[];
  gates: Gate[];
  lamps: Fixture[];
  level: (x: number, y: number) => number;
}
const KNOT = [0.045, 0.004, 0];
export const dots = (a: Point, b: Point, every: number, r: number, tall: (share: number) => number): Topped<Post>[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
  return Array.from({ length: n + 1 }, (_, k) => ({
    x: a[0] + ((b[0] - a[0]) * k) / n,
    y: a[1] + ((b[1] - a[1]) * k) / n,
    r,
    tall: tall(k / n),
  }));
};
export const net = (
  h: Heap,
  n: Netting,
  court: Court,
  z: (x: number, y: number) => number,
): { ends: Topped<Post>[]; line: Topped<Post>[] } => {
  const {
      size: [, w],
      net: { out, post: tall, middle },
    } = rules.sports[court.sport],
    half = w / 2 + out,
    many = 10,
    top = (v: number): number => middle + (tall - middle) * (Math.abs(v) / half) ** 1.5,
    at = (v: number): Spot => {
      const [x, y] = spot(court, 0, v);
      return [x, y, z(x, y) + top(v)];
    },
    foot = (v: number): Spot => {
      const [x, y] = spot(court, 0, v);
      return [x, y, z(x, y) + 0.03];
    };
  for (const s of [-half, half]) {
    const [x, y, low] = foot(s);
    post(h, [x, y, low - 0.2], 0.09, tall + 0.24, IRON, TODAY);
    post(h, [x, y, low - 0.2], 0.14, tall + 0.26, OAK, DREAM);
  }
  for (let k = 0; k < many; k += 1) {
    const a = -half + (2 * half * k) / many,
      b = -half + (2 * half * (k + 1)) / many,
      p = at(a),
      q = at(b),
      lower = (s: Spot): Spot => [s[0], s[1], s[2] - 0.055];
    beam(h, lower(p), lower(q), 0.024, 0.06, WHITE, -9, WARM);
    hang(
      n,
      [foot(a), foot(b), lower(q), lower(p)],
      [
        [a, 0],
        [b, 0],
        [b, q[2] - foot(b)[2]],
        [a, p[2] - foot(a)[2]],
      ],
      KNOT,
      WARM,
    );
  }
  const mid = foot(0);
  post(h, [mid[0], mid[1], mid[2]], 0.05, middle - 0.05, WHITE, WARM);
  const ends = [-half, half].map((v): Topped<Post> => {
    const [x, y] = spot(court, 0, v);
    return { x, y, r: 0.1, tall };
  });
  return { ends, line: dots(spot(court, 0, -half), spot(court, 0, half), 0.35, 0.12, (u) => top(half * (2 * u - 1))) };
};
const frame = (h: Heap, green: Plant[], yard: Yard, z: (x: number, y: number) => number): Topped<Post>[] => {
  const { tall, from, to, bay } = rules.canvas,
    wall: Topped<Post>[] = [],
    half = rules.gate.wide / 2;
  yard.ring.forEach((a, side) => {
    const b = yard.ring[(side + 1) % 4],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / l,
      uy = (b[1] - a[1]) / l,
      along = Math.abs(Math.cos(Math.atan2(uy, ux) - yard.turn)) > 0.7,
      at = (s: number, high: number): Spot => {
        const x = a[0] + ux * s,
          y = a[1] + uy * s;
        return [x, y, z(x, y) + high];
      };
    const open = yard.gates
        .map(([x, y]) => ({ s: (x - a[0]) * ux + (y - a[1]) * uy, off: Math.abs((y - a[1]) * ux - (x - a[0]) * uy) }))
        .filter(({ s, off }) => off < 0.4 && s > 0 && s < l)
        .map(({ s }) => s)
        .sort((p, q) => p - q),
      runs: [number, number][] = [];
    let last = 0;
    for (const s of open) {
      runs.push([last, s - half]);
      last = s + half;
    }
    runs.push([last, l]);
    for (const [p, q] of runs) {
      if (q - p < 0.3) continue;
      const n = Math.max(1, Math.round((q - p) / bay)),
        step = (q - p) / n;
      wall.push(...dots([a[0] + ux * p, a[1] + uy * p], [a[0] + ux * q, a[1] + uy * q], 0.5, 0.14, () => tall));
      for (let k = 0; k <= n; k += 1) post(h, at(p + step * k, -0.3), 0.13, tall + 0.3, OAK, DREAM);
      for (let k = 0; k < n; k += 1) {
        const s = p + step * k,
          t = s + step;
        for (const high of [from - 0.06, to]) beam(h, at(s, high), at(t, high), 0.07, 0.07, OAK, -9, DREAM);
        if (!along) {
          const sag = 0.05,
            m = (s + t) / 2,
            low = [at(s + 0.09, from), at(m, from + sag), at(t - 0.09, from)],
            top = [at(s + 0.09, to), at(m, to - sag), at(t - 0.09, to)];
          for (const c of [0, 1])
            face(
              h,
              [low[c], low[c + 1], top[c + 1], top[c]],
              [
                [s + (c * step) / 2, 0],
                [s + ((c + 1) * step) / 2, 0],
                [s + ((c + 1) * step) / 2, 2],
                [s + (c * step) / 2, 2],
              ],
              CANVAS,
              -9,
              DREAM,
            );
          continue;
        }
        for (let r = 1; r < 5; r += 1)
          beam(h, at(s + (step * r) / 5, from), at(s + (step * r) / 5, from), 0.03, to - from, OAK, -9, DREAM);
        const m = at((s + t) / 2, 0),
          c = hash(a[0] + s * 3.1, a[1]);
        green.push({
          kind: "climber",
          x: m[0] + uy * 0.06,
          y: m[1] - ux * 0.06,
          z: m[2],
          high: to + 0.1 + 0.3 * c,
          wide: step * 1.04,
          turn: Math.atan2(uy, ux),
          only: "solarpunk",
        });
        for (let r = 0; r < 3; r += 1) {
          const q2 = hash(a[0] + s + r * 7.1, a[1] + r),
            g = at(s + (step * (r + 0.2 + 0.6 * q2)) / 3, 0);
          green.push({
            kind: q2 > 0.5 ? "bloom" : "cover",
            x: g[0] + uy * 0.55,
            y: g[1] - ux * 0.55,
            z: g[2],
            high: 0.4 + 0.35 * q2,
            wide: 0.7 + 0.4 * q2,
            turn: q2 * 6,
            only: "solarpunk",
          });
        }
      }
    }
  });
  return wall;
};
export const build = (yard: Yard, height: Height): Made | null => {
  const [A, B, C, D] = yard.ring,
    mid: Point = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2],
    spots: Point[] = [],
    lamps: Fixture[] = [],
    posts: Topped<Post>[] = [],
    nets: Topped<Post>[] = [],
    seats: Seat[] = [],
    h = heap(),
    n = netting();
  if (yard.light)
    for (const [a, b] of [
      [A, B],
      [C, D],
    ]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        many = Math.max(1, Math.round(l / rules.lamp.apart));
      for (let k = 0; k < many; k += 1) {
        const t = (k + 0.5) / many,
          x = a[0] + (b[0] - a[0]) * t,
          y = a[1] + (b[1] - a[1]) * t,
          d = Math.hypot(mid[0] - x, mid[1] - y);
        spots.push([x + ((mid[0] - x) / d) * 0.45, y + ((mid[1] - y) / d) * 0.45]);
      }
    }
  const laid = ground(yard, height);
  if (!laid) return null;
  const z = (x: number, y: number) => height(x, y) ?? height(...mid) ?? 0,
    group = new THREE.Group();
  for (const court of yard.courts) {
    const { ends, line } = net(h, n, court, z);
    posts.push(...ends);
    nets.push(...line);
  }
  for (const [x, y] of spots) {
    const d = Math.hypot(mid[0] - x, mid[1] - y),
      ux = (mid[0] - x) / d,
      uy = (mid[1] - y) / d,
      low = z(x, y),
      top = low + rules.lamp.tall;
    post(h, [x, y, low - 0.3], 0.13, rules.lamp.tall + 0.4, IRON, TODAY);
    post(h, [x, y, low - 0.3], 0.2, rules.lamp.tall + 0.4, OAK, DREAM);
    for (const s of [-0.5, 0.5]) {
      const p: Spot = [x + ux * 0.5 - uy * s, y + uy * 0.5 + ux * s, top - 0.05];
      beam(h, [x, y, top], [p[0], p[1], top], 0.07, 0.07, OAK, -9, BOTH);
      post(h, p, 0.36, 0.14, LAMP, BOTH);
      lamps.push({
        at: [p[0], p[2], -p[1]],
        lumens: rules.lamp.lumens / 2,
        kelvin: rules.lamp.kelvin,
        ...(rules.lamp.aim === "down" && { aim: "down" as const }),
      });
    }
    posts.push({ x, y, r: 0.14, tall: rules.lamp.tall + 0.1 });
  }
  const [long, inward] = rules.bench,
    sides = [
      [A, B],
      [C, D],
    ] as const,
    far = ([a, b]: readonly [Point, Point]) =>
      Math.min(...yard.gates.map(([x, y]) => Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y)), 99),
    [a, b] = [...sides].sort((p, q) => far(p) - far(q))[0],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l;
  for (const s of [l / 2 - long, l / 2 + long]) {
    const place: Place = (u, v, high) => {
      const x = a[0] + ux * (s + u) - uy * (inward - v),
        y = a[1] + uy * (s + u) + ux * (inward - v);
      return [x, y, z(x, y) + high];
    };
    bench(h, place, BOTH);
    for (const u of [-1, 0, 1]) {
      const [x, y] = place(u, 0, 0);
      posts.push({ x, y, r: 0.28, low: true, tall: BENCH });
    }
    for (const u of [-0.75, 0.05, 0.8]) {
      const [x, y, up] = place(u, 0, 0);
      seats.push({ x, y, z: up, face: Math.atan2(ux, -uy) });
    }
  }
  const green: Plant[] = [],
    wall = yard.fenced ? frame(h, green, yard, z) : [],
    cloth = hung(n);
  if (green.length) {
    const plot = plotOf(...mid, green);
    guests.add(plot);
    group.addEventListener("removed", () => {
      guests.delete(plot);
    });
  }
  group.userData.lamps = lamps;
  group.add(built(h), ...laid, ...(cloth ? [cloth] : []));
  const [x0, y0, x1, y1] = boxOf(yard.ring);
  return {
    group,
    box: [x0 - 1, y0 - 1, x1 + 1, y1 + 1],
    posts,
    nets,
    wall,
    seats,
    lamps,
    gates: yard.gates.map(([x, y, turn]) => ({ x, y, z: z(x, y), turn })),
    level: z,
  };
};
