import type { Strip } from "./net.ts";

/** What the ground of a block knows of its roads, as its two pictures hold it: metres into the road, and metres into a walk beside one. */
export interface Bed {
  /** Metres into a road, below 0 beside it. */ lane: Float32Array /** Metres into a walk. */;
  side: Float32Array;
}
const CELL = 128;
export const FAR = -9;
const WALK = { from: 0.2, to: 2.9 };
/** Metres into the nearest of some strips, for each point of a picture of `n` by `n` over a block. Further than nine metres off nobody asks. */
export const inked = (strips: readonly Strip[], x0: number, y0: number, n: number): Float32Array => {
  const out = new Float32Array(n * n).fill(FAR),
    step = CELL / n;
  for (const [ax, ay, bx, by, half] of strips) {
    const reach = half - FAR,
      ex = bx - ax,
      ey = by - ay,
      ll = ex * ex + ey * ey || 1,
      from = (low: number, zero: number): number => Math.max(0, Math.floor((low - reach - zero) / step)),
      to = (high: number, zero: number): number => Math.min(n - 1, Math.ceil((high + reach - zero) / step));
    for (let v = from(Math.min(ay, by), y0); v <= to(Math.max(ay, by), y0); v += 1)
      for (let u = from(Math.min(ax, bx), x0); u <= to(Math.max(ax, bx), x0); u += 1) {
        const x = x0 + (u + 0.5) * step,
          y = y0 + (v + 0.5) * step,
          t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / ll)),
          dx = ax + ex * t - x,
          dy = ay + ey * t - y,
          lane = half - Math.sqrt(dx * dx + dy * dy),
          k = v * n + u;
        if (lane > out[k]) out[k] = lane;
      }
  }
  return out;
};
const band = (lane: number): number => Math.min(-lane - WALK.from, lane + WALK.to);
/** The roads of a block as they were: today's where they stood already, grass where a road came later, and the streets that are gone. `today` is what its pictures say now. */
export const relaid = (today: Bed, kept: Float32Array, gone: Float32Array, lost: Float32Array): Bed => {
  const lane = Float32Array.from(today.lane),
    side = Float32Array.from(today.side);
  for (let k = 0; k < lane.length; k += 1) {
    if (gone[k] > FAR && gone[k] > kept[k] - 0.5) {
      lane[k] = Math.min(lane[k], kept[k]);
      side[k] = band(kept[k]);
    }
    if (lost[k] > lane[k]) lane[k] = lost[k];
    if (lost[k] > FAR) side[k] = lane[k] > 0 ? -lane[k] : Math.max(side[k], band(lost[k]));
  }
  return { lane, side };
};
