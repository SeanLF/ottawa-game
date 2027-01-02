import { wrap } from "../../base/core/angle-wrap.ts";
import type { Spot } from "./foot-pursuit.ts";

export interface Middle extends Spot {
  way: number;
  lies: boolean;
  side: 1 | -1;
}
export interface Place extends Spot {
  face: number;
  holds: boolean;
}
const APART = 1.2,
  CIRCLES = [2.2, 3.4],
  ARM = 0.85,
  HOLDERS = 2,
  HIPS = 0.7,
  KNEELS = 0.55,
  SHOULDERS = 1.5,
  BESIDE = 0.6,
  OUT = 3,
  STRAIGHT = 0.9,
  INNER = 1.6,
  OUTER = 3.1;
export const centre = ({ x, y, way, lies }: Middle): Spot =>
  lies ? { x: x + Math.cos(way) * HIPS, y: y + Math.sin(way) * HIPS } : { x, y };
export const places = (him: Middle): Place[] => {
  const { x, y, way, lies, side } = him,
    c = Math.cos(way),
    s = Math.sin(way),
    mid = centre(him),
    beside = (along: number, left: number): Place => ({
      x: x + c * along - s * left,
      y: y + s * along + c * left,
      face: Math.atan2(-c * left, s * left),
      holds: true,
    });
  const hold = lies
    ? [beside(HIPS, KNEELS * side), beside(SHOULDERS, -BESIDE * side)]
    : [1, -1].map(
        (k): Place => ({ x: x + c * ARM * k, y: y + s * ARM * k, face: Math.atan2(-s * k, -c * k), holds: true }),
      );
  return [
    ...hold,
    ...CIRCLES.flatMap((far) => {
      const n = Math.floor((2 * Math.PI * far) / APART);
      return Array.from({ length: n }, (_, k): Place => {
        const a = (2 * Math.PI * k) / n;
        return {
          x: mid.x + Math.cos(a) * far,
          y: mid.y + Math.sin(a) * far,
          face: a + (k % OUT === 1 ? 0 : Math.PI),
          holds: false,
        };
      });
    }),
  ];
};
export const settled = <T extends Spot>(
  who: readonly T[],
  all: readonly Place[],
  had: ReadonlyMap<T, number>,
  him: Spot,
  open: (x: number, y: number) => boolean,
): Map<T, number> => {
  const now = new Map<T, number>(),
    used = new Set<number>(),
    off = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y),
    free = (k: number): boolean => !used.has(k) && (k === 0 || open(all[k].x, all[k].y)),
    take = (p: T, k: number): void => {
      now.set(p, k);
      used.add(k);
    };
  const near = [...who].sort((a, b) => off(a, him) - off(b, him)),
    inner = HOLDERS + Math.floor((2 * Math.PI * CIRCLES[0]) / APART);
  for (const p of near) {
    const k = had.get(p);
    if (k !== undefined && k < HOLDERS && free(k)) take(p, k);
  }
  for (let k = 0; k < HOLDERS; k += 1)
    if (free(k)) {
      const p = near.find((one) => !now.has(one));
      if (p) take(p, k);
    }
  for (const p of near) {
    const k = had.get(p);
    if (!now.has(p) && k !== undefined && k >= HOLDERS && free(k)) take(p, k);
  }
  for (const p of near) {
    if (now.has(p)) continue;
    for (const [from, to] of [
      [HOLDERS, inner],
      [inner, all.length],
    ]) {
      let best = -1;
      for (let k = from; k < to; k += 1) if (free(k) && (best < 0 || off(all[k], p) < off(all[best], p))) best = k;
      if (best >= 0) {
        take(p, best);
        break;
      }
    }
  }
  return now;
};
export const roundTo = (p: Spot, mid: Spot, at: Place): Spot => {
  const from = Math.atan2(p.y - mid.y, p.x - mid.x),
    to = Math.atan2(at.y - mid.y, at.x - mid.x),
    left = wrap(to - from);
  if (Math.abs(left) < STRAIGHT) return at;
  const a = from + Math.sign(left) * STRAIGHT,
    far = at.holds ? INNER : OUTER;
  return { x: mid.x + Math.cos(a) * far, y: mid.y + Math.sin(a) * far };
};
