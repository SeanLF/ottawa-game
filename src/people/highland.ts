import { Vector3 } from "three";
import type { Spot } from "./tailor.ts";

/** What a piper wears below the tunic, and on the head. Metres of the resting body; an angle of 0 looks ahead, rings run upwards as in the tailor's sheets. */
interface Hat {
  crown: Vector3;
  wide: number;
  high: number;
  deep: number;
}
type Radius = (y: number, a: number) => number;
const TURN = Math.PI * 2,
  AROUND = 40,
  PLEATS = 20,
  FLARE = 0.05,
  DEEPER = 0.035,
  FOLD = 0.006,
  TUCKED = 0.014,
  FLAT = 1.1,
  way = (a: number): Vector3 => new Vector3(Math.sin(a), 0, Math.cos(a)),
  soft = (t: number): number => {
    const s = Math.min(1, Math.max(0, t));
    return s * s * (3 - 2 * s);
  };
const around = <T>(n: number, at: (a: number, k: number) => T): T[] =>
    Array.from({ length: n + 1 }, (_, k) => at((k / n) * TURN - Math.PI, k)),
  steps = (n: number): number[] => Array.from({ length: n + 1 }, (_, k) => k / n);
/** From under the tunic to the knee: flat in front, in pleats round the sides and the back. */
export const kiltRadius =
  (radius: Radius, { edge, hem }: { edge: number; hem: number }): Radius =>
  (y, a) => {
    if (y >= edge) return radius(y, a) - TUCKED;
    const t = (edge - y) / (edge - hem),
      turned = Math.atan2(Math.sin(a), Math.cos(a)),
      back = soft((Math.abs(turned) - FLAT) / 0.3);
    return (
      radius(edge, a) -
      TUCKED +
      t ** 0.8 * (FLARE + DEEPER * Math.cos(turned) ** 2) +
      back * FOLD * Math.min(1, t * 3) * Math.cos(turned * PLEATS)
    );
  };
export const kilt = (
  of: Radius,
  { edge, hem, middle }: { edge: number; hem: number; middle: (y: number) => number },
): Spot[][] => {
  const N = AROUND * 2,
    ring = (y: number, more: number): Spot[] =>
      around(N, (a, k) => ({
        p: way(a)
          .multiplyScalar(of(y, a) + more)
          .add(new Vector3(0, y, middle(Math.max(y, edge)))),
        u: k / N,
        v: y / 2,
      }));
  return [
    ring(hem + 0.05, -0.012),
    ring(hem + 0.002, -0.007),
    ring(hem, 0),
    ...steps(9)
      .slice(1)
      .map((t) => ring(hem + (edge + 0.05 - hem) * t, 0)),
  ];
};
/** A leg in a long stocking by its height, both as parts of the body's: thin at the ankle, round at the calf. Above the knee, under the kilt, it keeps its own shape. */
const HOSE = [
  [0.04, 0.04],
  [0.1, 0.037],
  [0.17, 0.042],
  [0.24, 0.053],
  [0.3, 0.058],
  [0.36, 0.056],
  [0.43, 0.053],
  [0.49, 0.058],
  [0.55, 0.068],
] as const;
export const hose = (h: number): number | null => {
  if (h > HOSE[HOSE.length - 1][0]) return null;
  const k = Math.max(
      1,
      HOSE.findIndex(([y]) => y >= h),
    ),
    [a, b] = [HOSE[k - 1], HOSE[k]];
  return a[1] + (b[1] - a[1]) * Math.max(0, (h - a[0]) / (b[0] - a[0]));
};
/** The purse of long hair before it: `v` runs from 0.5 at the ends of the hair to 1 at its upper edge. */
export const sporran = (
  of: Radius,
  { edge, hem, middle, tall }: { edge: number; hem: number; middle: (y: number) => number; tall: number },
): Spot[][] => {
  const top = edge + 0.012,
    low = hem - 0.012;
  return steps(9).map((t) => {
    const y = low + (top - low) * t,
      wide = (0.098 - 0.026 * t) * tall,
      thick = 0.034 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.6;
    return steps(8).map((u) => {
      const s = u * 2 - 1,
        r = of(Math.max(y, hem), 0),
        a = Math.asin(Math.max(-1, Math.min(1, (s * wide) / r))),
        frayed = t === 0 ? 0.012 * Math.sin(u * 40) : 0;
      return {
        p: way(a)
          .multiplyScalar(of(Math.max(y, hem), a) + 0.02 + thick * Math.sqrt(Math.max(0, 1 - s * s)))
          .add(new Vector3(0, y + frayed, middle(Math.max(y, edge)))),
        u,
        v: 0.5 + t / 2,
      };
    });
  });
};
/** A broad band from the left shoulder to the right hip, before and behind. */
export const sash = (
  radius: Radius,
  { waist, shoulder, tall, middle }: { waist: number; shoulder: number; tall: number; middle: (y: number) => number },
): Spot[][][] =>
  [false, true].map((back) => {
    const row = (off: number, out: number, u: number): Spot[] =>
        steps(22).map((t) => {
          const high = shoulder + 0.07 - (shoulder + 0.07 - waist) * t,
            x = (0.1 - 0.225 * t + off) * tall;
          let y = high;
          while (y > waist && radius(y, (Math.sign(x) * Math.PI) / 2) < Math.abs(x) + 0.002) y -= 0.004;
          let a = 0;
          for (let k = 0; k < 8; k += 1)
            a = Math.asin(Math.max(-1, Math.min(1, x / radius(y, back ? Math.PI - a : a))));
          const to = back ? Math.PI - a : a;
          return {
            p: way(to)
              .multiplyScalar(radius(y, to) + out)
              .add(new Vector3(0, y, middle(y))),
            u,
            v: t,
          };
        }),
      rows = [
        row(-0.052, 0.002, 0),
        row(-0.05, 0.009, 0.02),
        row(-0.025, 0.011, 0.25),
        row(0, 0.012, 0.5),
        row(0.025, 0.011, 0.75),
        row(0.05, 0.009, 0.98),
        row(0.052, 0.002, 1),
      ];
    return back ? rows : rows.reverse();
  });
/** The cap like a boat: high in front, lower behind, a crease along the top, two ribbons down the neck and a bobble. */
export const glengarry = ({ crown, wide, high, deep }: Hat): { rings: Spot[][]; trim?: true }[] => {
  const N = 36,
    X = wide * 1.1,
    Z = deep * 1.1,
    low = 0.12 * high,
    line = (z: number): number =>
      0.088 + 0.03 * Math.max(0, z) ** 1.5 + 0.012 * Math.max(0, -z) ** 1.5 - 0.012 * (1 - z * z);
  const ring = (t: number, slim: number, drop = 0): Spot[] =>
    around(N, (a, k) => {
      const s = Math.sin(a),
        z = Math.cos(a);
      return {
        p: new Vector3(s * X * slim, low + 0.01 * z + t * line(z) - drop, z * Z * (1 + 0.05 * t)).add(crown),
        u: k / N,
        v: 0.1 + 0.8 * t,
      };
    });
  const ribbon = (side: number): Spot[][] =>
    steps(6).map((t) =>
      [-1, 0, 1].map(
        (s): Spot => ({
          p: new Vector3(
            side * (0.014 + 0.012 * t) + s * 0.012,
            low - 0.01 - 0.135 * t,
            -Z - 0.007 - 0.018 * Math.sin(t * 2.2) - 0.002 * (1 - s * s),
          ).add(crown),
          u: (s + 1) / 2,
          v: 0.02,
        }),
      ),
    );
  const bobble = [-1.5, -0.75, 0, 0.75, 1.5].map((l) =>
    around(
      8,
      (b, k): Spot => ({
        p: way(b)
          .multiplyScalar(0.019 * Math.cos(l))
          .add(new Vector3(0, low + line(0.1) + 0.012 + 0.017 * Math.sin(l), 0.02))
          .add(crown),
        u: k / 8,
        v: 0.5,
      }),
    ),
  );
  return [
    {
      rings: [
        ring(0, 0.97),
        ring(0, 1),
        ring(0.12, 1.01),
        ring(0.3, 1),
        ring(0.55, 0.93),
        ring(0.78, 0.76),
        ring(0.92, 0.5),
        ring(1, 0.24),
        ring(0.98, 0.12, 0.004),
        ring(0.9, 0.02, 0.016),
      ],
    },
    { rings: ribbon(1) },
    { rings: ribbon(-1) },
    { rings: bobble, trim: true },
  ];
};
