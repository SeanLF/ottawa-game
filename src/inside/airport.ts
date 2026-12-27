import type { Kit } from "./fittings.ts";
import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  DARK: Tint = [0.02, 0.02, 0.025],
  LIT: Tint = [0.24, 0.4, 0.5],
  TRAY: Tint = [0.2, 0.22, 0.24],
  WATER: Tint = [0.018, 0.075, 0.085],
  RIPPLE: Tint = [0.05, 0.15, 0.16],
  GO: Tint = [0.12, 0.6, 0.25];
const about = (at: number, half: number): Point => [at - half, at + half];
/** A ring round a long shape with two round ends, `r` from its middle line. */
const oval = (t: Tools, z: number, straight: number, r: number): Spot[] =>
  Array.from({ length: 28 }, (_, k): Spot => {
    const e = k < 14 ? 1 : -1,
      a = -Math.PI / 2 + (Math.PI * (k % 14)) / 13 + (e < 0 ? Math.PI : 0),
      [x, y] = t.spot(e * straight + r * Math.cos(a), -r * Math.sin(a));
    return [x, y, z];
  });
const ring = (kit: Kit[keyof Kit], t: Tools, straight: number, from: Point, to: Point, tint: Tint): void => {
  kit.sheet([oval(t, t.z + from[1], straight, from[0]), oval(t, t.z + to[1], straight, to[0])], tint, undefined, true);
};
/** What stands in an airport. */
export const AIRPORT: Record<string, (k: Tools) => void> = {
  /** A slim round post with four arms that carry a vault. `size`: its foot, the height of the ends of its two arms in front, how far they reach, the height where they begin, and that of the ends of the two behind. */
  mast: ({ kit, t, z }) => {
    const [foot, , high = 8, reach = 4, neck = high * 0.55, back = high] = t.size;
    kit.trim.turned(
      t.at,
      z,
      [
        [foot * 0.62, 0],
        [foot * 0.62, 0.12],
        [foot / 2, 0.16],
        [foot * 0.36, neck],
        [0.001, neck + 0.05],
      ],
      GREY(1.05),
      20,
    );
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      kit.trim.beam(
        [t.at[0], t.at[1], z + neck - 0.15],
        [t.at[0] + x * reach, t.at[1] + y * reach, z + (y < 0 ? high : back)],
        0.15,
        GREY(1),
      );
  },
  /** One place to check in: a desk with a screen, and beside it the belt on which the luggage is weighed. */
  checkin: ({ put, half }) => {
    const mid = half - 0.72;
    put("wood", [-0.28, 0.3], [-half + 0.02, mid], [0, 1.04]);
    put("stone", [-0.34, 0.4], [-half, mid + 0.03], [1.04, 1.1], GREY(1.1));
    put("paint", [-0.16, -0.12], [-half + 0.3, -half + 0.78], [1.18, 1.5], DARK);
    put("glow", [-0.166, -0.16], [-half + 0.32, -half + 0.76], [1.2, 1.48], LIT);
    put("metal", [-1.1, 0.36], [mid + 0.07, half - 0.03], [0, 0.3], GREY(1.1));
    put("paint", [-1.08, 0.3], [mid + 0.12, half - 0.08], [0.3, 0.315], DARK);
  },
  /** A frame that one walks through, with a green light. */
  arch: ({ put, half }) => {
    for (const e of [-1, 1]) {
      put("trim", [-0.26, 0.26], about(e * (half - 0.05), 0.05), [0, 2.2]);
      put("glow", [0.26, 0.265], about(e * (half - 0.05), 0.02), [0.9, 1.9], GO);
    }
    put("trim", [-0.26, 0.26], [-half, half], [2.2, 2.42]);
  },
  /** A belt with trays that runs through a box with a camera, and the screen of whoever looks into the bags. */
  scanner: ({ put, half }) => {
    put("metal", [-0.4, 0.4], [-half, half], [0.52, 0.7], GREY(1.1));
    put("paint", [-0.32, 0.32], [-half + 0.02, half - 0.02], [0.7, 0.712], DARK);
    for (const q of [-0.92, -0.45, 0.45, 0.92])
      put("metal", [-0.34, 0.34], about(half * q, 0.04), [0, 0.52], GREY(0.9));
    put("trim", [-0.45, 0.45], [-0.85, 0.85], [0.3, 1.5], GREY(0.95));
    for (const e of [-1, 1]) put("paint", [-0.3, 0.3], about(e * 0.853, 0.004), [0.72, 1.16], DARK);
    for (const s of [-0.86, -0.62, 0.5, 0.78]) {
      put("paint", about(0, 0.24), about(half * s, 0.3), [0.712, 0.735], TRAY);
      for (const e of [-1, 1]) {
        put("paint", about(e * 0.23, 0.012), about(half * s, 0.3), [0.735, 0.82], TRAY);
        put("paint", about(0, 0.24), about(half * s + e * 0.29, 0.012), [0.735, 0.82], TRAY);
      }
    }
    put("paint", [-0.62, -0.58], [-0.3, 0.3], [1.16, 1.52], DARK);
    put("glow", [-0.626, -0.62], [-0.28, 0.28], [1.18, 1.5], LIT);
    put("metal", [-0.61, -0.59], [-0.02, 0.02], [0, 1.16]);
  },
  /** A screen of wood on two feet that shows where the way goes. */
  partition: ({ put, half }) => {
    put("wood", [-0.03, 0.03], [-half, half], [0.12, 1.3]);
    put("metal", [-0.045, 0.045], [-half, half], [1.3, 1.34], GREY(1.1));
    for (const e of [-1, 1]) put("metal", [-0.2, 0.2], about(e * Math.max(0, half - 0.25), 0.03), [0, 0.12]);
  },
  /** A round belt for the luggage of those who land, with an island in its middle. */
  carousel: (k) => {
    const { kit, half, t } = k,
      r = t.deep / 2,
      straight = half - r;
    ring(kit.metal, k, straight, [r - 0.06, 0], [r - 0.06, 0.34], GREY(1));
    ring(kit.metal, k, straight, [r - 0.06, 0.34], [r - 0.14, 0.44], GREY(1.2));
    ring(kit.paint, k, straight, [r - 0.14, 0.42], [r - 1, 0.52], DARK);
    ring(kit.trim, k, straight, [r - 1, 0.5], [r - 1.02, 0.95], GREY(0.9));
    ring(kit.trim, k, straight, [r - 1.02, 0.95], [0.02, 0.96], GREY(1));
  },
  /** A long low bowl of stone with still water in it. */
  basin: ({ put, half, t }) => {
    const a = t.deep / 2;
    for (const e of [-1, 1]) {
      put("stone", about(e * (a - 0.11), 0.11), [-half, half], [0, 0.46]);
      put("stone", [-a, a], about(e * (half - 0.11), 0.11), [0, 0.46], GREY(0.95));
    }
    put("paint", [-a + 0.2, a - 0.2], [-half + 0.2, half - 0.2], [0.05, 0.36], WATER);
    for (let s = -half + 0.7, k = 0; s < half - 0.6; s += 0.83, k += 1)
      put("paint", about(((k % 3) - 1) * a * 0.4, a * 0.2), about(s, 0.02), [0.36, 0.363], RIPPLE);
  },
  /** Four seats in a row on one beam, with arms between them. */
  tandem: ({ put, half }) => {
    put("metal", [-0.06, 0.06], [-half + 0.1, half - 0.1], [0.3, 0.36]);
    for (const e of [-1, 1]) {
      put("metal", [-0.04, 0.04], about(e * (half - 0.45), 0.03), [0, 0.3]);
      put("metal", [-0.26, 0.26], about(e * (half - 0.45), 0.03), [0, 0.04]);
    }
    for (let s = 0; s < 4; s += 1) {
      const mid = (s - 1.5) * 0.58;
      put("cloth", [-0.2, 0.27], about(mid, 0.25), [0.38, 0.45]);
      put("cloth", [-0.29, -0.21], about(mid, 0.25), [0.45, 0.88], GREY(0.92));
    }
    for (let s = 0; s < 5; s += 1) {
      const mid = (s - 2) * 0.58;
      put("metal", [-0.24, 0.2], about(mid, 0.02), [0.62, 0.65], GREY(1.1));
      put("metal", [-0.02, 0.02], about(mid, 0.015), [0.36, 0.62]);
    }
  },
};
