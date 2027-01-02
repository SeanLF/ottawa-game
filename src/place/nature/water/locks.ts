import { BOTH, beam, face, type Heap, type Spot } from "./extruded-banks.ts";
import { footway, LANDS, WINCH } from "./lock-crossing.ts";
import rules from "./shore-edges.json" with { type: "json" };
import { ASHLAR, FALL, IRON, MOSSY, OAK, SLAB, WHITE } from "./surface-codes.ts";

export type Row = [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  ux: number,
  uy: number,
  high: number,
  low: number,
  above: number,
  below: number,
  gate: number,
];
const crab = (h: Heap, x: number, y: number, z: number, ux: number, uy: number) => {
  const nx = -uy,
    ny = ux;
  for (const s of [-0.38, 0.38])
    for (const t of [-0.32, 0.32])
      beam(
        h,
        [x + ux * s + nx * t, y + uy * s + ny * t, z],
        [x + ux * s + nx * t * 0.35, y + uy * s + ny * t * 0.35, z + 0.72],
        0.07,
        0.07,
        IRON,
        z - 9,
      );
  beam(h, [x - ux * 0.5, y - uy * 0.5, z + 0.5], [x + ux * 0.5, y + uy * 0.5, z + 0.5], 0.26, 0.26, IRON, z - 9);
  beam(h, [x + ux * 0.56, y + uy * 0.56, z + 0.38], [x + ux * 0.6, y + uy * 0.6, z + 0.38], 0.5, 0.5, IRON, z - 9);
};
const fall = (h: Heap, [ax, ay, bx, by, ux, uy, high, low]: number[]) => {
  const cuts = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 3)),
    { steps, reach, deep } = rules.fall,
    at = (k: number, n: number): Spot => {
      const t = k / cuts,
        d = n / steps,
        rough = Math.sin(k * 2.3) * 0.5 + Math.sin(k * 5.1 + n) * 0.25,
        out = d * d * reach + rough * d;
      return [
        ax + (bx - ax) * t - ux * out,
        ay + (by - ay) * t - uy * out,
        high + 0.06 - (high - low + 0.5) * d ** 1.4,
      ];
    };
  const long = Math.hypot(bx - ax, by - ay) / cuts;
  for (let k = 0; k < cuts; k += 1)
    for (let n = 0; n < steps; n += 1)
      face(
        h,
        [at(k, n), at(k + 1, n), at(k + 1, n + 1), at(k, n + 1)],
        [
          [k * long, at(k, n)[2]],
          [(k + 1) * long, at(k + 1, n)[2]],
          [(k + 1) * long, at(k + 1, n + 1)[2]],
          [k * long, at(k, n + 1)[2]],
        ],
        FALL,
        low - 9,
        BOTH,
      );
  for (const [x, y] of [
    [ax, ay],
    [bx, by],
  ])
    beam(
      h,
      [x + ux * deep, y + uy * deep, low - 1.5],
      [x - ux * deep, y - uy * deep, low - 1.5],
      deep,
      high - low + 2.1,
      MOSSY,
      low - 9,
    );
};
export const lock = (h: Heap, [ax, ay, bx, by, ux, uy, high, low, above, below, gate]: Row) => {
  const mx = (ax + bx) / 2,
    my = (ay + by) / 2,
    half = Math.hypot(bx - ax, by - ay) / 2,
    { thick, beam: bar, out, below: under, pier, along, climb, ends, stones } = rules.gate;
  if (!gate && high - low > rules.fall.least) {
    fall(h, [ax, ay, bx, by, ux, uy, high, low]);
    return;
  }
  if (!gate) {
    beam(h, [ax, ay, low - 1.5], [bx, by, low - 1.5], 1.1, high - low + 1.62, ASHLAR, low);
    return;
  }
  const top = Math.max(above, below, high + 0.45),
    tip: [number, number] = [mx + ux * half * rules.gate.tip, my + uy * half * rules.gate.tip],
    foot = low - under - 0.6;
  for (const [x, y] of [
    [ax, ay],
    [bx, by],
  ]) {
    const nx = (x - mx) / half,
      ny = (y - my) / half,
      at = (d: number, o: number, z: number): Spot => [x + ux * d + nx * o, y + uy * d + ny * o, z];
    beam(
      h,
      at(-along[0], pier / 2 - 0.1, low - 1.8),
      at(along[1], pier / 2 - 0.1, low - 1.8),
      pier,
      top - 0.3 - low + 1.8,
      ASHLAR,
      low,
    );
    beam(
      h,
      at(-along[0] - 0.08, pier / 2 - 0.1, top - 0.3),
      at(along[1] + 0.08, pier / 2 - 0.1, top - 0.3),
      pier + 0.16,
      0.32,
      SLAB,
      low,
    );
    const rungs = Math.round((top - below) / 0.19);
    for (let k = 0; k < rungs; k += 1) {
      const d = -climb - ends + (climb * k) / rungs;
      beam(
        h,
        at(d, 2.35, below - 0.9),
        at(d + climb / rungs, 2.35, below - 0.9),
        1.7,
        0.9 + ((top - below) * (k + 1)) / rungs,
        SLAB,
        below - 9,
      );
    }
    if (rungs > 0)
      beam(
        h,
        at(-ends - 0.02, 2.35, below - 0.9),
        at(-LANDS, 2.35, below - 0.9),
        1.7,
        0.92 + top - below,
        SLAB,
        below - 9,
      );
    if (rungs > 0)
      for (const [back, on, tall] of stones)
        beam(
          h,
          at(-climb - ends - back, 0.62, below - 0.9),
          at(-climb - ends + on, 0.62, below - 0.9),
          1.56,
          0.9 + tall,
          SLAB,
          below - 9,
        );
    const ex = x - tip[0],
      ey = y - tip[1],
      l = Math.hypot(ex, ey),
      vx = ex / l,
      vy = ey / l;
    beam(h, [x, y, foot], [tip[0], tip[1], foot], thick, top - 0.35 - foot, OAK, low);
    for (const t of [0.04, 0.5, 0.97])
      for (const s of [-1, 1]) {
        const px = x - ex * t - vy * s * (thick / 2 + 0.05),
          py = y - ey * t + vx * s * (thick / 2 + 0.05);
        beam(
          h,
          [px - vx * 0.13, py - vy * 0.13, foot],
          [px + vx * 0.13, py + vy * 0.13, foot],
          0.1,
          top - 0.35 - foot,
          WHITE,
          low,
        );
      }
    beam(h, [tip[0], tip[1], top - 0.35], [x, y, top - 0.35], thick + 0.62, 0.1, WHITE, low);
    beam(
      h,
      [tip[0] + vx * 0.1, tip[1] + vy * 0.1, top + 0.42],
      [x + vx * out, y + vy * out, top + 0.42],
      bar,
      bar,
      WHITE,
      low,
    );
    beam(h, [x, y, top - 0.35], [x + vx * 0.3, y + vy * 0.3, top - 0.35], 0.3, 0.8, OAK, low);
    const [cx, cy] = at(...WINCH, 0);
    crab(h, cx, cy, top + 0.02, nx, ny);
  }
  footway(h, [ax, ay, bx, by, ux, uy, high, low, above, below, gate]);
};
