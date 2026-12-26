import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v], DARK: Tint = [0.02, 0.02, 0.025], LIT: Tint = [0.24, 0.4, 0.5], WATER: Tint = [0.018, 0.075, 0.085], RIPPLE: Tint = [0.05, 0.15, 0.16];
const about = (at: number, half: number): Point => [at - half, at + half];
/** What stands in an airport. */
export const AIRPORT: Record<string, (k: Tools) => void> = {
  /** A slim round post with four arms that carry a vault. `size`: its foot, the height of the ends of its two arms in front, how far they reach, the height where they begin, and that of the ends of the two behind. */
  mast: ({ kit, t, z }) => {
    const [foot, , high = 8, reach = 4, neck = high * 0.55, back = high] = t.size;
    kit.trim.turned(t.at, z, [[foot * 0.62, 0], [foot * 0.62, 0.12], [foot / 2, 0.16], [foot * 0.36, neck], [0.001, neck + 0.05]], GREY(1.05), 20);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.trim.beam([t.at[0], t.at[1], z + neck - 0.15], [t.at[0] + x * reach, t.at[1] + y * reach, z + (y < 0 ? high : back)], 0.15, GREY(1));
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
  /** A long low bowl of stone with still water in it. */
  basin: ({ put, half, t }) => {
    const a = t.deep / 2;
    for (const e of [-1, 1]) { put("stone", about(e * (a - 0.11), 0.11), [-half, half], [0, 0.46]); put("stone", [-a, a], about(e * (half - 0.11), 0.11), [0, 0.46], GREY(0.95)); }
    put("paint", [-a + 0.2, a - 0.2], [-half + 0.2, half - 0.2], [0.05, 0.36], WATER);
    for (let s = -half + 0.7, k = 0; s < half - 0.6; s += 0.83, k += 1) put("paint", about((k % 3 - 1) * a * 0.4, a * 0.2), about(s, 0.02), [0.36, 0.363], RIPPLE);
  },
  /** Four seats in a row on one beam, with arms between them. */
  tandem: ({ put, half }) => {
    put("metal", [-0.06, 0.06], [-half + 0.1, half - 0.1], [0.3, 0.36]);
    for (const e of [-1, 1]) { put("metal", [-0.04, 0.04], about(e * (half - 0.45), 0.03), [0, 0.3]); put("metal", [-0.26, 0.26], about(e * (half - 0.45), 0.03), [0, 0.04]); }
    for (let s = 0; s < 4; s += 1) { const mid = (s - 1.5) * 0.58; put("cloth", [-0.2, 0.27], about(mid, 0.25), [0.38, 0.45]); put("cloth", [-0.29, -0.21], about(mid, 0.25), [0.45, 0.88], GREY(0.92)); }
    for (let s = 0; s < 5; s += 1) { const mid = (s - 2) * 0.58; put("metal", [-0.24, 0.2], about(mid, 0.02), [0.62, 0.65], GREY(1.1)); put("metal", [-0.02, 0.02], about(mid, 0.015), [0.36, 0.62]); }
  },
};
