import type { Tools } from "./made.ts";
import type { Tint } from "./shell.ts";

/** The colours of an eating hall: its tables, their legs, the cloth of its benches, and what stands on them. */
interface Wear {
  top: Tint;
  leg: Tint;
  cloth: Tint;
  soil: Tint;
  tray: Tint;
  flaps: readonly [Tint, Tint, Tint];
}
const TODAY: Wear = {
  top: [0.5, 0.33, 0.19],
  leg: [0.33, 0.2, 0.11],
  cloth: [0.1, 0.27, 0.27],
  soil: [0.05, 0.032, 0.02],
  tray: [0.09, 0.28, 0.26],
  flaps: [
    [0.12, 0.3, 0.5],
    [0.2, 0.42, 0.2],
    [0.07, 0.068, 0.065],
  ],
};
const GARDEN: Wear = {
  top: [0.62, 0.44, 0.26],
  leg: [0.45, 0.28, 0.15],
  cloth: [0.3, 0.37, 0.16],
  soil: [0.06, 0.04, 0.02],
  tray: [0.62, 0.36, 0.1],
  flaps: [
    [0.62, 0.36, 0.08],
    [0.2, 0.36, 0.14],
    [0.36, 0.2, 0.12],
  ],
};
const SEAT = 0.45,
  HIGH = 0.75,
  EARTH: Tint = [0.62, 0.55, 0.46],
  dim = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
/** A wooden chair at a table: `ahead` is the middle of its seat, its back is on the far side. */
const chair = ({ box }: Tools, ahead: number, left: number, w: Wear): void => {
  const e = Math.sign(ahead);
  box([ahead - 0.2, ahead + 0.2], [left - 0.2, left + 0.2], [SEAT - 0.035, SEAT], w.top);
  for (const p of [-0.17, 0.17]) {
    box(
      [ahead - e * 0.17 - 0.016, ahead - e * 0.17 + 0.016],
      [left + p - 0.016, left + p + 0.016],
      [0, SEAT - 0.03],
      w.leg,
    );
    box([ahead + e * 0.19 - 0.016, ahead + e * 0.19 + 0.016], [left + p - 0.016, left + p + 0.016], [0, 0.82], w.leg);
  }
  box([ahead + e * 0.19 - 0.014, ahead + e * 0.19 + 0.014], [left - 0.2, left + 0.2], [0.62, 0.83], w.top);
};
const lunch = ({ box, round }: Tools, ahead: number, left: number, w: Wear): void => {
  box([ahead - 0.13, ahead + 0.13], [left - 0.18, left + 0.18], [HIGH, HIGH + 0.018], w.tray);
  round(
    ahead,
    left - 0.04,
    HIGH + 0.018,
    [
      [0.05, 0],
      [0.09, 0.035],
      [0.001, 0.03],
    ],
    EARTH,
    12,
  );
  round(
    ahead + 0.04,
    left + 0.12,
    HIGH + 0.018,
    [
      [0.028, 0],
      [0.034, 0.1],
      [0.001, 0.095],
    ],
    w.flaps[0],
    8,
  );
};
const duo =
  (w: Wear) =>
  (t: Tools): void => {
    t.round(
      0,
      0,
      0,
      [
        [0.24, 0],
        [0.24, 0.025],
        [0.035, 0.05],
        [0.035, HIGH - 0.04],
        [0.001, HIGH - 0.04],
      ],
      w.leg,
      14,
    );
    t.round(
      0,
      0,
      HIGH - 0.04,
      [
        [0.36, 0],
        [0.375, 0.015],
        [0.375, 0.04],
        [0.001, 0.04],
      ],
      w.top,
      24,
    );
    chair(t, 0.62, 0, w);
    chair(t, -0.62, 0, w);
    lunch(t, 0.17, 0, w);
  };
const quad =
  (w: Wear) =>
  (t: Tools): void => {
    t.box([-0.4, 0.4], [-0.58, 0.58], [HIGH - 0.045, HIGH], w.top);
    for (const e of [-1, 1])
      for (const f of [-1, 1]) {
        t.box([e * 0.34 - 0.028, e * 0.34 + 0.028], [f * 0.52 - 0.028, f * 0.52 + 0.028], [0, HIGH - 0.04], w.leg);
        chair(t, e * 0.66, f * 0.3, w);
      }
    t.round(
      0,
      0,
      HIGH,
      [
        [0.045, 0],
        [0.06, 0.07],
        [0.052, 0.07],
        [0.001, 0.06],
      ],
      w.flaps[0],
      12,
    );
    for (let k = 0; k < 6; k += 1)
      t.round(
        Math.sin(k * 1.05) * 0.035,
        Math.cos(k * 1.05) * 0.035,
        HIGH + 0.06,
        [
          [0.008, 0],
          [0.026, 0.05],
          [0.001, 0.1 + (k % 3) * 0.02],
        ],
        [0.12, 0.27, 0.08],
        5,
      );
  };
/** Two benches with high backs that look at each other over a table. */
const booth =
  (w: Wear) =>
  (t: Tools): void => {
    const { box } = t;
    for (const e of [-1, 1]) {
      const between = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
      box(between(0.46, 0.95), [-0.66, 0.66], [0, 0.36], w.leg);
      box(between(0.44, 0.92), [-0.65, 0.65], [0.36, SEAT + 0.01], w.cloth);
      box(between(0.95, 1.03), [-0.7, 0.7], [0, 1.24], w.leg);
      for (let k = 0; k < 4; k += 1)
        box(
          between(0.87, 0.96),
          [-0.64 + k * 0.322, -0.64 + k * 0.322 + 0.312],
          [SEAT + 0.03, 1.16],
          dim(w.cloth, k % 2 ? 1.12 : 1),
        );
      box(between(0.92, 1.03), [-0.7, 0.7], [1.22, 1.27], w.top);
    }
    box([-0.36, 0.36], [-0.64, 0.64], [HIGH - 0.045, HIGH], w.top);
    box([-0.05, 0.05], [-0.3, 0.3], [0.04, HIGH - 0.04], w.leg);
    box([-0.26, 0.26], [-0.34, 0.34], [0, 0.04], w.leg);
    lunch(t, 0.19, -0.3, w);
    lunch(t, -0.19, 0.28, w);
  };
/** A high counter on both sides of a trough of plants, four stools along each. */
const perch =
  (w: Wear) =>
  (t: Tools): void => {
    const { box, round } = t;
    box([-0.17, 0.17], [-1.25, 1.25], [0, 1.02], w.leg);
    for (const e of [-1, 1]) {
      for (let k = 0; k < 5; k += 1)
        box(
          [e * 0.18 - 0.012, e * 0.18 + 0.012],
          [-1.24 + k * 0.497, -1.24 + k * 0.497 + 0.485],
          [0.06, 0.98],
          dim(w.top, k % 2 ? 0.86 : 0.96),
        );
      box([e * 0.33 - 0.19, e * 0.33 + 0.19], [-1.25, 1.25], [1.02, 1.07], w.top);
      for (const f of [-1.1, 0, 1.1])
        box([e * 0.3 - 0.13, e * 0.3 + 0.13], [f - 0.025, f + 0.025], [0.82, 1.02], w.leg);
      for (const f of [-0.93, -0.31, 0.31, 0.93]) {
        round(
          e * 0.78,
          f,
          HIGH - 0.06,
          [
            [0.15, 0],
            [0.18, 0.03],
            [0.165, 0.065],
            [0.001, 0.07],
          ],
          w.cloth,
          12,
        );
        for (let k = 0; k < 4; k += 1) {
          const a = Math.PI / 4 + (k * Math.PI) / 2,
            [p, q] = [Math.sin(a), Math.cos(a)];
          box(
            [e * 0.78 + p * 0.15 - 0.015, e * 0.78 + p * 0.15 + 0.015],
            [f + q * 0.15 - 0.015, f + q * 0.15 + 0.015],
            [0, HIGH - 0.05],
            w.leg,
          );
        }
        round(
          e * 0.78,
          f,
          0.3,
          [
            [0.2, 0],
            [0.2, 0.025],
            [0.16, 0.025],
          ],
          w.top,
          10,
        );
      }
    }
    box([-0.13, 0.13], [-1.2, 1.2], [1.02, 1.045], w.soil);
  };
/** Where he brings his tray back: three flaps for what is left, and the trays on top. */
const returns =
  (w: Wear) =>
  (t: Tools): void => {
    const { box } = t;
    box([-0.27, 0.27], [-0.82, 0.82], [0, 0.07], dim(w.leg, 0.5));
    box([-0.3, 0.3], [-0.85, 0.85], [0.07, 1.12], w.top);
    box([-0.31, 0.31], [-0.86, 0.86], [1.12, 1.16], w.leg);
    w.flaps.forEach((tint, k) => {
      const f = -0.55 + k * 0.55;
      box([0.3, 0.312], [f - 0.25, f + 0.25], [0.1, 1.08], dim(w.top, 0.88));
      box([0.312, 0.322], [f - 0.18, f + 0.18], [0.7, 0.98], tint);
      box([0.322, 0.33], [f - 0.14, f + 0.14], [0.76, 0.92], [0.015, 0.014, 0.013]);
    });
    for (const [f, n] of [
      [-0.52, 7],
      [0.04, 4],
    ] as const)
      for (let k = 0; k < n; k += 1)
        box(
          [-0.17 + (k % 2) * 0.008, 0.17 + (k % 2) * 0.008],
          [f - 0.23, f + 0.23],
          [1.16 + k * 0.026, 1.18 + k * 0.026],
          dim(w.tray, k % 2 ? 1 : 1.2),
        );
  };
const highchair =
  (w: Wear) =>
  (t: Tools): void => {
    const { box } = t;
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        box([e * 0.22 - 0.018, e * 0.22 + 0.018], [f * 0.2 - 0.018, f * 0.2 + 0.018], [0, e < 0 ? 0.95 : 0.72], w.leg);
    box([-0.22, 0.2], [-0.2, 0.2], [0.5, 0.53], w.top);
    for (const up of [0.68, 0.9]) box([-0.236, -0.21], [-0.2, 0.2], [up, up + 0.06], w.top);
    for (const f of [-1, 1]) {
      box([-0.22, 0.22], [f * 0.2 - 0.015, f * 0.2 + 0.015], [0.7, 0.73], w.top);
      box([-0.22, 0.22], [f * 0.2 - 0.012, f * 0.2 + 0.012], [0.2, 0.225], w.leg);
    }
    box([0.06, 0.28], [-0.22, 0.22], [0.73, 0.75], w.top);
  };
/** What fills an eating hall besides the tables that come from a file, in the wood of Today and of the winter garden. */
export const CANTEEN: Record<string, (t: Tools) => void> = {
  duo: duo(TODAY),
  booth: booth(TODAY),
  perch: perch(TODAY),
  returns: returns(TODAY),
  highchair: highchair(TODAY),
  duo_garden: duo(GARDEN),
  quad_garden: quad(GARDEN),
  booth_garden: booth(GARDEN),
  perch_garden: perch(GARDEN),
  returns_garden: returns(GARDEN),
  highchair_garden: highchair(GARDEN),
};
