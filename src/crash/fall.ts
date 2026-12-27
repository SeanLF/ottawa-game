import type { Does } from "./rule.ts";

/** How something lies `t` seconds after the blow: `lean` in radians away from the blow, `slid` in metres that way, `turned` round itself. */
export interface Lying {
  lean: number;
  slid: number;
  turned: number;
}
const FLAT: Record<Does, number> = { bends: 1.18, falls: 1.53, breaks: 1.5 },
  SLIDES: Record<Does, number> = { bends: 0, falls: 0.16, breaks: 0.34 },
  FAR = 7,
  SLOW = 1.05,
  QUICK = 0.32,
  HOPS = 0.1,
  SPREAD = 0.7,
  SPINS = 1.6;
const lasts = (speed: number): number => Math.max(QUICK, SLOW - speed * 0.036);
/** The whole of it, with its bounce, is over after this many seconds. */
export const rests = (speed: number): number => lasts(speed) * 2.4;
/** `part` counts the pieces of what breaks: each goes its own way a little. */
export const lying = (does: Does, speed: number, t: number, part = 0): Lying => {
  const whole = lasts(speed),
    over = Math.max(0, t - whole),
    on = Math.min(1, t / whole),
    own = does === "breaks" ? ((part * 0.6180339887 + 0.31) % 1) * 2 - 1 : 0,
    end = rests(speed),
    glide = 1 - (1 - Math.min(1, t / end)) ** 2;
  const bounce =
    over > 0
      ? Math.abs(Math.sin((over / (end - whole)) * Math.PI * 2)) * HOPS * Math.max(0, 1 - over / (end - whole))
      : 0;
  return {
    lean: FLAT[does] * (on * on - bounce),
    slid: Math.min(FAR, speed * SLIDES[does]) * glide * (1 + own * 0.45),
    turned: own * (SPREAD + SPINS * Math.min(1, speed / 20)) * glide,
  };
};
type Sixteen = Float32Array;
/** The matrix of a part (columns, y up) after its thing leaned over its foot, away from the blow, and slid. `dx`, `dy`: the way of the blow on the map. */
export const placed = (
  was: ArrayLike<number>,
  foot: readonly [x: number, y: number, z: number],
  dx: number,
  dy: number,
  { lean, slid, turned }: Lying,
  drop: number,
  out: Sixteen = new Float32Array(16),
): Sixteen => {
  const c = Math.cos(lean),
    s = Math.sin(lean),
    ct = Math.cos(turned),
    st = Math.sin(turned),
    px = dx,
    pz = -dy;
  for (let k = 0; k < 4; k += 1) {
    const w = k === 3 ? 1 : 0,
      x0 = was[k * 4] - foot[0] * w,
      y0 = was[k * 4 + 1] - foot[2] * w,
      z0 = was[k * 4 + 2] + foot[1] * w,
      x1 = x0 * ct + z0 * st,
      z1 = -x0 * st + z0 * ct,
      along = x1 * px + z1 * pz,
      moved = along * c + y0 * s - along;
    out[k * 4] = x1 + px * moved + (foot[0] + dx * slid) * w;
    out[k * 4 + 1] = y0 * c - along * s + (foot[2] + drop) * w;
    out[k * 4 + 2] = z1 + pz * moved - (foot[1] + dy * slid) * w;
    out[k * 4 + 3] = was[k * 4 + 3];
  }
  return out;
};
