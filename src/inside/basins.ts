import type { Tools } from "./made.ts";
import type { Tint } from "./shell.ts";

const OAK: Tint = [0.5, 0.33, 0.19],
  WOOD: Tint = [0.33, 0.2, 0.11],
  CHINA: Tint = [0.86, 0.85, 0.82],
  STONE: Tint = [0.62, 0.58, 0.52],
  BRASS: Tint = [0.62, 0.42, 0.16],
  DARK: Tint = [0.05, 0.048, 0.045],
  FREE: Tint = [0.2, 0.42, 0.2],
  PAPER: Tint = [0.9, 0.89, 0.86],
  LEAF: Tint = [0.16, 0.3, 0.1];
const FOOT = 0.18,
  TOP = 2.03;

/** A toilet against the wall behind it, with its paper on the left. */
const bowl = ({ box, round }: Tools): void => {
  box([0, 0.14], [-0.2, 0.2], [0.36, 0.8], CHINA);
  box([0.14, 0.3], [-0.12, 0.12], [0, 0.36], CHINA);
  round(
    0.42,
    0,
    0,
    [
      [0.12, 0],
      [0.13, 0.14],
      [0.2, 0.36],
      [0.22, 0.4],
      [0.001, 0.4],
    ],
    CHINA,
    18,
  );
  box([0.14, 0.42], [-0.19, 0.19], [0.4, 0.43], PAPER);
  round(
    0.42,
    0,
    0.4,
    [
      [0.2, 0],
      [0.2, 0.03],
      [0.001, 0.035],
    ],
    PAPER,
    18,
  );
  box([0.02, 0.05], [-0.03, 0.03], [0.8, 0.83], BRASS);
};
const bar = ({ box }: Tools, ahead: [number, number], left: number, up: number): void => {
  box(ahead, [left - 0.016, left + 0.016], [up - 0.016, up + 0.016], BRASS);
};
/** A front of a stall between two places along the wall: boards with a gap under them. */
const boards = ({ box }: Tools, from: number, to: number, tint: Tint): void => {
  box([1.47, 1.5], [from, to], [FOOT, TOP], tint);
  for (let q = from + 0.12; q < to - 0.05; q += 0.12)
    box([1.5, 1.504], [q - 0.004, q + 0.004], [FOOT + 0.02, TOP - 0.02], WOOD);
};
const side = ({ box }: Tools, left: number): void => {
  box([0, 1.5], [left - 0.015, left + 0.015], [FOOT, TOP], OAK);
  box([1.4, 1.5], [left - 0.03, left + 0.03], [0, TOP + 0.03], WOOD);
};
/** A stall for a wheelchair, with its door open against the wall on one side. */
const wide =
  (e: 1 | -1) =>
  (t: Tools): void => {
    const { box } = t,
      half = 0.875,
      wall = e * half,
      between = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    side(t, -wall);
    boards(t, ...between(half - 0.12, half), OAK);
    boards(t, ...between(-half, half - 1.32), OAK);
    box([1.47, 1.5], between(-half, half), [TOP, TOP + 0.24], WOOD);
    box([0.32, 1.46], between(half - 0.1, half - 0.07), [FOOT, TOP], OAK);
    box([0.4, 0.5], between(half - 0.13, half - 0.1), [1, 1.04], BRASS);
    bar(t, [0.3, 1.1], -wall + e * 0.06, 0.82);
    box([0.05, 0.08], between(-half + 0.1, -half + 0.85), [0.9, 0.93], BRASS);
  };
const basin = ({ box, round }: Tools): void => {
  box([0, 0.5], [-0.4, 0.4], [0.82, 0.87], STONE);
  box([0.44, 0.48], [-0.4, 0.4], [0.62, 0.82], OAK);
  box([0, 0.03], [-0.4, 0.4], [0.87, 1.02], STONE);
  round(
    0.27,
    0,
    0.87,
    [
      [0.13, 0],
      [0.19, 0.11],
      [0.175, 0.11],
      [0.1, 0.02],
      [0.001, 0.015],
    ],
    CHINA,
    20,
  );
  round(
    0.07,
    0,
    0.87,
    [
      [0.018, 0],
      [0.018, 0.22],
      [0.001, 0.22],
    ],
    BRASS,
    8,
  );
  box([0.06, 0.2], [-0.014, 0.014], [1.06, 1.085], BRASS);
  round(
    0.12,
    0.29,
    0.87,
    [
      [0.032, 0],
      [0.032, 0.12],
      [0.01, 0.14],
      [0.01, 0.17],
      [0.001, 0.17],
    ],
    OAK,
    8,
  );
  box([0.02, 0.07], [-0.4, 0.4], [2.03, 2.07], [1, 0.86, 0.62]);
};
/** The furniture of a washroom. Everything stands with its back to a wall. */
export const BASINS: Record<string, (t: Tools) => void> = {
  wash_bowl: bowl,
  wash_basin: basin,
  wash_wide_a: wide(-1),
  wash_wide_b: wide(1),
  wash_stall: (t) => {
    const { box } = t;
    for (const e of [-1, 1]) side(t, e * 0.475);
    boards(t, -0.445, 0.445, OAK);
    for (const e of [-1, 1]) box([1.5, 1.506], [e * 0.34 - 0.006, e * 0.34 + 0.006], [FOOT, TOP], DARK);
    box([1.5, 1.52], [0.22, 0.3], [1, 1.06], BRASS);
    box([1.52, 1.524], [0.235, 0.285], [1.015, 1.045], FREE);
    bowl(t);
  },
  wash_urinal: ({ box, round }) => {
    for (const e of [-1, 1]) box([0, 0.42], [e * 0.475 - 0.012, e * 0.475 + 0.012], [0.45, 1.45], OAK);
    round(
      0.17,
      0,
      0.52,
      [
        [0.05, 0],
        [0.13, 0.05],
        [0.17, 0.2],
        [0.17, 0.24],
        [0.12, 0.22],
        [0.001, 0.08],
      ],
      CHINA,
      16,
    );
    box([0, 0.09], [-0.17, 0.17], [0.6, 1.16], CHINA);
    box([0, 0.03], [-0.04, 0.04], [1.24, 1.3], BRASS);
  },
  wash_dry: ({ box }) => {
    box([0, 0.13], [-0.16, 0.16], [1.12, 1.5], OAK);
    box([0.13, 0.134], [-0.11, 0.11], [1.13, 1.16], DARK);
    box([0.1, 0.12], [-0.09, 0.09], [1.05, 1.13], PAPER);
    box([0.02, 0.3], [-0.17, 0.17], [0, 0.72], WOOD);
    box([0.06, 0.26], [-0.12, 0.12], [0.72, 0.722], DARK);
  },
  wash_bars: (t) => {
    t.box([0.04, 0.07], [-0.42, 0.42], [0.82, 0.85], BRASS);
    for (const e of [-0.4, 0.4]) t.box([0, 0.06], [e - 0.014, e + 0.014], [0.82, 0.85], BRASS);
  },
  wash_change: ({ box }) => {
    box([0, 0.06], [-0.45, 0.45], [0.86, 1.44], OAK);
    box([0.06, 0.55], [-0.45, 0.45], [0.84, 0.88], PAPER);
    for (const e of [-1, 1]) box([0.06, 0.55], [e * 0.44 - 0.02, e * 0.44 + 0.02], [0.88, 0.95], PAPER);
    box([0.12, 0.5], [-0.38, 0.38], [0.88, 0.9], LEAF);
  },
  /** The desk of a guard: a high front, papers, a lamp and a screen that looks at whoever sits behind it. */
  reception: ({ box, round }) => {
    box([0.02, 0.4], [-1.2, 1.2], [0, 1.06], OAK);
    for (let q = -1.1; q < 1.15; q += 0.2) box([0.4, 0.404], [q - 0.005, q + 0.005], [0.06, 1.04], WOOD);
    box([-0.04, 0.44], [-1.24, 1.24], [1.06, 1.1], STONE);
    box([-0.4, 0.02], [-1.2, 1.2], [0.72, 0.76], OAK);
    for (const e of [-1, 1]) box([-0.4, 0.02], [e * 1.17 - 0.03, e * 1.17 + 0.03], [0, 0.72], WOOD);
    box([-0.24, -0.21], [-0.75, -0.25], [0.88, 1.2], DARK);
    box([-0.25, -0.2], [-0.53, -0.47], [0.76, 0.9], DARK);
    box([0.08, 0.3], [0.3, 0.62], [1.1, 1.108], PAPER);
    round(
      0.2,
      0.95,
      1.1,
      [
        [0.09, 0],
        [0.09, 0.02],
        [0.014, 0.03],
        [0.014, 0.26],
      ],
      BRASS,
      12,
    );
    round(
      0.2,
      0.95,
      1.34,
      [
        [0.13, 0],
        [0.08, 0.14],
        [0.001, 0.14],
      ],
      [1, 0.86, 0.62],
      14,
    );
  },
  wash_leaf: ({ box }) => {
    box([0.02, 0.065], [-0.6, 0.6], [0.02, 2.2], OAK);
    box([0.065, 0.1], [-0.54, -0.5], [0.95, 1.1], BRASS);
  },
};
