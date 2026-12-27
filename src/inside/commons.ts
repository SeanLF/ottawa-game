import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";
import { pointed } from "./gothic.ts";

const GREY = (v: number): Tint => [v, v, v],
  PAPER: Tint = [0.8, 0.79, 0.75],
  DARK: Tint = [0.022, 0.021, 0.022],
  GOLD: Tint = [0.62, 0.36, 0.05],
  LINEN: Tint = [0.47, 0.44, 0.39],
  PLATE: Tint = [0.16, 0.18, 0.2],
  TREAD: Tint = [0.13, 0.125, 0.12];
/** The rows of a gallery: how deep and how high each step is, how wide a seat, and where the rows are cut by a stair. */
const ROW = 0.92,
  STEP = 0.3,
  SEAT = 0.58,
  BLOCK = 11,
  GAP = 1.1;
/** The furniture of the House of Commons. */
export const COMMONS: Record<string, (k: Tools) => void> = {
  /** A desk for two members with its two chairs. */
  member: ({ put, half }) => {
    put("wood", [-0.05, 0.52], [-half, half], [0.71, 0.76], GREY(1.05));
    put("wood", [0.4, 0.56], [-half, half], [0.76, 0.88], GREY(0.9));
    put("wood", [0.45, 0.52], [-half + 0.02, half - 0.02], [0, 0.71]);
    for (const s of [-1, 1]) {
      put("wood", [-0.02, 0.5], [s * (half - 0.03) - 0.03, s * (half - 0.03) + 0.03], [0, 0.71], GREY(0.85));
      put("wood", [0.52, 0.54], [s * half * 0.5 - 0.34, s * half * 0.5 + 0.34], [0.12, 0.62], GREY(1.25));
      put("cloth", [0, 0.36], [s * half * 0.5 - 0.33, s * half * 0.5 + 0.33], [0.76, 0.766], GREY(0.62));
    }
    for (const s of [-1, 1]) {
      const m = s * 0.45;
      put("cloth", [-0.92, -0.42], [m - 0.25, m + 0.25], [0.38, 0.48]);
      put("cloth", [-1, -0.92], [m - 0.24, m + 0.24], [0.5, 1.02]);
      put("wood", [-0.74, -0.64], [m - 0.05, m + 0.05], [0, 0.38], GREY(0.7));
      for (const e of [-1, 1])
        put("wood", [-0.94, -0.52], [m + e * 0.28 - 0.025, m + e * 0.28 + 0.025], [0.6, 0.66], GREY(0.95));
    }
  },
  /** The chair of the Speaker on its steps, with his desk before it. */
  speaker: ({ kit, put, line, z }) => {
    put("carpet", [-1.6, 1.5], [-1.9, 1.9], [0, 0.18]);
    put("carpet", [-1.5, 1.2], [-1.55, 1.55], [0.18, 0.45]);
    const back = line(-0.86, 0.62),
      face = line(-0.68, 0.62);
    put("wood", [-0.94, -0.74], [-0.62, 0.62], [0.45, 2.7], GREY(0.72));
    kit.wood.face(
      back,
      z,
      [
        [0, 2.7],
        [1.24, 2.7],
        [0.62, 3.6],
      ],
      [],
      GREY(0.85),
    );
    kit.wood.face(
      face,
      z,
      [
        [0, 2.7],
        [1.24, 2.7],
        [0.62, 3.6],
      ],
      [],
      GREY(0.95),
    );
    for (const s of [-1, 1]) {
      put("wood", [-0.98, -0.66], [s * 0.66 - 0.07, s * 0.66 + 0.07], [0.45, 3.05], GREY(0.62));
      put("metal", [-0.88, -0.76], [s * 0.66 - 0.05, s * 0.66 + 0.05], [3.05, 3.25], GREY(1.2));
      put("wood", [-0.7, 0.02], [s * 0.42 - 0.05, s * 0.42 + 0.05], [0.45, 1.16], GREY(0.75));
    }
    kit.cloth.face(face, z, pointed(0.62, 0.42, 0.95, 1), [], GREY(1.1), 0.03);
    put("cloth", [-0.68, -0.02], [-0.37, 0.37], [0.84, 0.94], GREY(1.1));
    put("wood", [-0.66, -0.04], [-0.37, 0.37], [0.45, 0.84], GREY(0.6));
    put("wood", [0.62, 0.7], [-0.95, 0.95], [0.45, 1.16]);
    put("wood", [0.36, 0.78], [-1, 1], [1.16, 1.22], GREY(0.8));
    for (const s of [-1, 1]) {
      put("wood", [0.36, 0.7], [s * 0.93 - 0.03, s * 0.93 + 0.03], [0.45, 1.16], GREY(0.85));
      put("wood", [0.7, 0.725], [s * 0.47 - 0.4, s * 0.47 + 0.4], [0.55, 1.06], GREY(1.2));
    }
    put("paint", [0.42, 0.66], [-0.16, 0.16], [1.22, 1.235], PAPER);
  },
  /** The long table of the clerks, with the mace on it, plain and without arms. */
  clerks: ({ kit, put, chair, spot, z }) => {
    put("wood", [-2.8, 2.8], [-0.8, 0.8], [0.74, 0.83], GREY(1.15));
    put("wood", [-2.7, 2.7], [-0.7, 0.7], [0.6, 0.74], GREY(0.85));
    for (const a of [-2.1, 0, 2.1]) put("wood", [a - 0.22, a + 0.22], [-0.55, 0.55], [0, 0.6], GREY(0.78));
    chair(-3.2);
    for (const s of [-1, 1]) {
      put("paint", [-2.55, -2.25], [s * 0.4 - 0.11, s * 0.4 + 0.11], [0.83, 0.845], PAPER);
      put("wood", [-1.9, -1.6], [s * 0.45 - 0.15, s * 0.45 + 0.15], [0.83, 0.98], GREY(0.5));
    }
    for (const a of [1.15, 2.35]) put("cloth", [a - 0.06, a + 0.06], [-0.13, 0.13], [0.83, 0.92]);
    put("metal", [1, 2.35], [-0.03, 0.03], [0.92, 0.98], GREY(1.6));
    for (const [a, r] of [
      [1.1, 0.055],
      [1.7, 0.05],
      [2.3, 0.06],
    ])
      put("metal", [a - 0.04, a + 0.04], [-r, r], [0.95 - r, 0.95 + r], GREY(1.8));
    kit.metal.turned(
      spot(0, 2.45),
      z + 0.83,
      [
        [0.05, 0],
        [0.11, 0.06],
        [0.1, 0.14],
        [0.12, 0.2],
        [0.02, 0.27],
      ],
      GREY(1.8),
      12,
    );
  },
  /** Curtains in deep folds. */
  drape: ({ kit, half, t, spot, z }) => {
    const high = t.size[1] ?? 3.2,
      n = Math.round(t.wide / 0.11),
      row = (up: number): Spot[] =>
        Array.from({ length: n + 1 }, (_, k) => {
          const [x, y] = spot(-half + (t.wide * k) / n, 0.09 + 0.045 * Math.sin(k * 1.55) + 0.02 * Math.sin(k * 0.6));
          return [x, y, z + up];
        });
    kit.paint.sheet([row(0.03), row(high)], (_, k) => GOLD.map((v) => v * (0.72 + 0.4 * Math.sin(k * 1.55))) as Tint);
  },
  /** Thin rods of wood side by side, each as long as it likes at its upper end. */
  slats: ({ put, half, t }) => {
    const high = t.size[1] ?? 3.4,
      wild = t.size[2] ?? 0,
      n = Math.round(t.wide / 0.17);
    put("wood", [0, 0.03], [-half, half], [0, high], GREY(0.55));
    for (let k = 0; k < n; k += 1) {
      const s = -half + (t.wide * (k + 0.5)) / n,
        up = high + wild * Math.abs(Math.sin(k * 2.4)) * (1 - (Math.abs(s) / half) * 0.6);
      put("wood", [0.03, 0.09], [s - 0.028, s + 0.028], [0.1, up], GREY(k % 3 ? 1.15 : 0.95));
    }
  },
  /** A gallery with rows of seats that climb away from its front. */
  tribune: ({ kit, put, half, t, spot, z }) => {
    const up = t.size[1] ?? 4,
      rows = t.size[2] ?? 7,
      panes = Math.round(t.wide / 0.95),
      each = t.wide / panes;
    put("wood", [-0.1, 0.12], [-half, half], [up - 0.5, up + 0.04], GREY(1.05));
    put("metal", [-0.06, 0.06], [-half, half], [up + 0.92, up + 0.97], GREY(0.5));
    for (let k = 0; k < panes; k += 1) {
      const s = -half + each * (k + 0.5);
      put("paint", [0, 0.03], [s - each * 0.41, s + each * 0.41], [up + 0.1, up + 0.88], PLATE);
      put("paint", [-0.05, 0.05], [s + each / 2 - 0.03, s + each / 2 + 0.03], [up, up + 0.95], DARK);
    }
    for (let r = 0; r < rows; r += 1) {
      const front = -0.75 - r * ROW,
        floor = up + 0.05 + r * STEP;
      put(
        "paint",
        [r === rows - 1 ? front - ROW - 0.4 : front - ROW, front],
        [-half, half],
        [floor - STEP, floor],
        TREAD,
      );
      for (let s = -half + 0.5; s < half - 0.3; s += SEAT) {
        if ((s + half) % BLOCK < GAP) continue;
        const p = (left: number, ahead: number, h: number): Spot => {
            const [x, y] = spot(s + left, front - 0.55 + ahead);
            return [x, y, z + floor + h];
          },
          w = SEAT * 0.44,
          L: Point[] = [
            [0.42, 0.12],
            [0.42, 0.42],
            [0.06, 0.4],
            [-0.06, 0.88],
            [-0.13, 0.88],
            [-0.13, 0.12],
          ];
        kit.paint.sheet(
          L.map(([a, h]) => [p(-w, a, h), p(w, a, h)]),
          LINEN,
        );
      }
    }
  },
};
