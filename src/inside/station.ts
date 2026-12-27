import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  SCREEN: Tint = [0.02, 0.02, 0.025],
  LIT: Tint = [0.24, 0.4, 0.5],
  RAW: Tint = [0.42, 0.4, 0.355];
/** What stands in a hall where one waits for a train or a plane. */
export const STATION: Record<string, (k: Tools) => void> = {
  /** A round booth for tickets: a counter all round, a core in its middle, and a broad ring over both. */
  kiosk: ({ kit, t, z, half: r }) => {
    const spot = (a: number, far: number): Point => [t.at[0] + far * Math.cos(a), t.at[1] + far * Math.sin(a)];
    kit.wood.turned(
      t.at,
      z,
      [
        [r - 0.1, 0.12],
        [r - 0.1, 1.02],
      ],
      GREY(0.95),
      40,
    );
    kit.wood.turned(
      t.at,
      z,
      [
        [r - 0.55, 1.02],
        [r - 0.55, 0.12],
      ],
      GREY(0.6),
      40,
    );
    kit.metal.turned(
      t.at,
      z,
      [
        [r - 0.16, 0],
        [r - 0.16, 0.12],
      ],
      GREY(0.8),
      40,
    );
    kit.stone.turned(
      t.at,
      z,
      [
        [r - 0.6, 1.02],
        [r + 0.02, 1.02],
        [r + 0.02, 1.08],
        [r - 0.6, 1.08],
        [r - 0.6, 1.02],
      ],
      GREY(1.2),
      40,
    );
    kit.trim.turned(
      t.at,
      z,
      [
        [r * 0.34, 0],
        [r * 0.34, 3],
      ],
      GREY(0.92),
      28,
    );
    kit.metal.turned(
      t.at,
      z,
      [
        [r + 0.55, 2.84],
        [r + 0.62, 2.86],
        [r + 0.62, 3.7],
        [r + 0.5, 3.74],
        [0.001, 3.74],
      ],
      GREY(1),
      48,
    );
    kit.trim.turned(
      t.at,
      z,
      [
        [0.001, 2.84],
        [r + 0.55, 2.84],
      ].reverse() as [number, number][],
      GREY(0.85),
      48,
    );
    kit.glow.turned(
      t.at,
      z,
      [
        [r - 0.35, 2.825],
        [r - 0.75, 2.825],
      ],
      GREY(1),
      48,
    );
    for (let k = 0; k < 40; k += 1) {
      const a = (2 * Math.PI * k) / 40;
      kit.metal.block(spot(a, r - 0.5), a, [-0.12, 0.12], [-0.03, 0.03], [z + 3.74, z + 4.3], GREY(1.1));
    }
    for (let k = 0; k < 6; k += 1) {
      const a = (2 * Math.PI * (k + 0.5)) / 6,
        at = spot(a, r - 0.62),
        on = (stuff: "paint" | "glow", ahead: Point, left: Point, up: Point, tint: Tint): void => {
          kit[stuff].block(at, a, ahead, left, [z + up[0], z + up[1]], tint);
        };
      on("paint", [-0.02, 0.02], [-0.28, 0.28], [1.16, 1.5], SCREEN);
      on("glow", [-0.026, -0.02], [-0.26, 0.26], [1.18, 1.48], LIT);
      on("paint", [-0.05, 0.05], [-0.05, 0.05], [1.08, 1.17], SCREEN);
    }
  },
  /** A pillar of raw concrete that gets slimmer, with four arms of steel which carry the roof. `size`: its foot, the height of the arms' ends, and how far they reach. */
  pylon: ({ kit, t, z }) => {
    const [foot, , high = 7.1, reach = 7] = t.size,
      neck = high * 0.57,
      ring = (w: number, up: number): [number, number, number][] =>
        [
          [-w, -w],
          [w, -w],
          [w, w],
          [-w, w],
        ].map(([x, y]) => [t.at[0] + x, t.at[1] + y, z + up]),
      low = ring(foot / 2, 0),
      over = ring(foot * 0.32, neck);
    for (let k = 0; k < 4; k += 1) {
      const j = (k + 1) % 4;
      kit.paint.quad(
        [low[k], low[j], over[j], over[k]],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [RAW[0] * (1 - k * 0.05), RAW[1] * (1 - k * 0.05), RAW[2] * (1 - k * 0.05)],
      );
    }
    kit.paint.quad(
      [over[0], over[1], over[2], over[3]],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      RAW,
    );
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      kit.metal.beam(
        [t.at[0], t.at[1], z + neck - 0.1],
        [t.at[0] + x * reach, t.at[1] + y * reach, z + high + 0.2],
        0.36,
        GREY(1),
      );
  },
};
