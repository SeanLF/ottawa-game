import { Vector3 } from "three";
import { type cloth, PIECE, type Shares } from "./tailor.ts";

const UP = new Vector3(0, 1, 0),
  TURN = Math.PI * 2,
  PROUD = 0.015,
  COLUMNS = 16,
  AROUND = 14;
const line = (n: number) => Array.from({ length: n + 1 }, (_, k) => k / n);
interface Gear {
  c: ReturnType<typeof cloth>;
  face: (y: number, a: number, more?: number) => Vector3;
  radius: (y: number, a: number) => number;
  waist: number;
  shoulder: Vector3;
  tall: number;
  weigh: (p: Vector3) => Shares;
  rich: boolean;
}
export const gearOf = ({ c, face, radius, waist, shoulder, tall, weigh, rich }: Gear) => {
  const low = waist + 0.058 * tall,
    arm = shoulder.y - 0.13 * tall,
    narrow = shoulder.y - 0.045 * tall,
    top = shoulder.y + 0.022 * tall,
    half = shoulder.x * 0.67;
  const aimed = (y: number, x: number) => {
    let a = 0,
      b = Math.PI / 2;
    if (radius(y, b) < x) return b;
    for (let k = 0; k < 18; k += 1) {
      const m = (a + b) / 2;
      if (radius(y, m) * Math.sin(m) < x) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  for (const back of [false, true]) {
    const levels = line(15).map((t) => low + (top - low) * t),
      rows = [[low, 0.001], ...levels.map((y) => [y, PROUD]), [top, 0.001]],
      scoop = back ? 0.018 : 0.05;
    c.sheet(
      rows.map(([level, more]) => {
        const t = Math.max(0, (level - arm) / (top - arm)),
          s = Math.min(1, Math.max(0, (level - arm) / (narrow - arm))),
          wide =
            Math.PI / 2 +
            (Math.min(Math.PI / 2, aimed(Math.min(level, narrow), half)) - Math.PI / 2) * s * s * (3 - 2 * s);
        const spots = [-1, ...line(COLUMNS).map((q) => q * 2 - 1), 1].map((f, k, all) => {
          const y = level - scoop * t ** 3 * (1 - f * f),
            edge = k === 0 || k === all.length - 1;
          return { p: face(y, (back ? Math.PI : 0) + f * wide, edge ? 0.001 : more), y };
        });
        const middle = (spots.length - 1) / 2,
          far = spots.map(() => 0);
        for (let k = middle + 1; k < spots.length; k += 1)
          far[k] = far[k - 1] + Math.hypot(spots[k].p.x - spots[k - 1].p.x, spots[k].p.z - spots[k - 1].p.z);
        for (let k = middle - 1; k >= 0; k -= 1)
          far[k] = far[k + 1] - Math.hypot(spots[k].p.x - spots[k + 1].p.x, spots[k].p.z - spots[k + 1].p.z);
        return spots.map(({ p, y }, k) => ({ p, u: 0.5 + far[k] / 1.05, v: (back ? 0 : 0.5) + Math.max(0, y - low) }));
      }),
      PIECE.fur,
      weigh,
    );
  }
  const crest = (a: number, x: number) => {
    let y = shoulder.y + 0.1 * tall;
    while (y > narrow && radius(y, a) * Math.sin(a) < x) y -= 0.002;
    return y;
  };
  for (const side of [1, -1]) {
    const across = [0.39, 0.39, 0.48, 0.57, 0.66, 0.66].map((s, k, all) => [
      s * shoulder.x,
      k === 0 || k === all.length - 1 ? 0.001 : PROUD + 0.002,
    ]);
    c.sheet(
      line(AROUND).map((t) => {
        const a = 0.62 + (Math.PI - 1.24) * t,
          row = across.map(([x, more]) => ({ p: face(crest(a, x), side * a, more), u: 0.98, v: 0.96 }));
        return side > 0 ? row : row.reverse();
      }),
      PIECE.fur,
      weigh,
    );
  }
  const box = (a: number, y: number, wide: number, high: number, deep: number, from: number, hold?: Vector3) => {
    const n = new Vector3(Math.sin(a), 0, Math.cos(a)),
      r = new Vector3(Math.cos(a), 0, -Math.sin(a)),
      o = face(y, a, from),
      own = weigh(hold ?? o),
      soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.35;
    c.sheet(
      [
        [0, 1],
        [0.82, 1],
        [1, 0.86],
        [1, 0],
      ].map(([d, s]) =>
        line(12).map((q) => ({
          p: o
            .clone()
            .addScaledVector(n, d * deep)
            .addScaledVector(r, ((soft(Math.cos(q * TURN)) * wide) / 2) * s)
            .addScaledVector(UP, ((soft(Math.sin(q * TURN)) * high) / 2) * s),
          u: 0.98,
          v: 0.9,
        })),
      ),
      PIECE.hood,
      () => own,
    );
  };
  const side = Math.PI / 2,
    belt = (a: number) => face(waist, a, 0.01);
  for (const a of rich ? [0.62, 0.98, side + 0.15, 2.5, -2.5, -0.7] : [0.8, side + 0.1, 2.5, -0.75])
    box(a, waist - 0.006, 0.052, 0.078, 0.028, 0.008, belt(a));
  box(0.5, top - 0.085, 0.036, 0.06, 0.022, PROUD);
  if (rich) for (const a of [0.32, 0.66]) box(a, low + 0.075, 0.05, 0.1, 0.022, PROUD);
};
