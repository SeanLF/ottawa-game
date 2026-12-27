import { Vector3 } from "three";
import { glengarry } from "./highland.ts";
import { outline, type Shares, type Spot } from "./tailor.ts";

/** Shapes for the clothes of the 1890s. Metres of the resting body; an angle of 0 looks ahead, and rings run from the lowest to the highest, as in the tailor's sheets. */
interface Build {
  hip: number;
  waist: number;
  neck: number;
  shoulder: number;
}
interface Hat {
  crown: Vector3;
  wide: number;
  high: number;
  deep: number;
}
const TURN = Math.PI * 2,
  AROUND = 40,
  way = (a: number): Vector3 => new Vector3(Math.sin(a), 0, Math.cos(a)),
  mix = (a: number, b: number, t: number): number => a + (b - a) * t,
  soft = (t: number): number => {
    const s = Math.min(1, Math.max(0, t));
    return s * s * (3 - 2 * s);
  };
const round = <T>(n: number, at: (a: number, k: number) => T): T[] =>
  Array.from({ length: n + 1 }, (_, k) => at((k / n) * TURN - Math.PI, k));
const read = (rows: readonly (readonly number[])[], q: number, of: number): number => {
  const k = Math.max(
      1,
      rows.findIndex((r) => r[0] >= q),
    ),
    last = rows.length - 1,
    [a, b] = q >= rows[last][0] ? [rows[last], rows[last]] : [rows[k - 1], rows[k]];
  return mix(a[of], b[of], b[0] > a[0] ? Math.min(1, Math.max(0, (q - a[0]) / (b[0] - a[0]))) : 0);
};
/** Half the width, the front and the back of a tailored body: at the hips 0, at the waist 1, at the neck 2. */
const HERS = [
    [0, 0.172, 0.112, 0.15],
    [0.5, 0.15, 0.108, 0.13],
    [1, 0.122, 0.096, 0.1],
    [1.3, 0.13, 0.106, 0.108],
    [1.6, 0.148, 0.122, 0.112],
    [1.85, 0.4, 0.082, 0.094],
  ],
  HIS = [
    [0, 0.176, 0.14, 0.12],
    [1, 0.166, 0.14, 0.116],
    [1.6, 0.182, 0.144, 0.122],
    [1.85, 0.4, 0.108, 0.106],
  ];
const oval = (a: number, w: number, front: number, back: number): number => {
  const s = Math.sin(a) / w,
    c = Math.cos(a) / (Math.cos(a) > 0 ? front : back);
  return 1 / Math.sqrt(s * s + c * c);
};
const skirted = (y: number, a: number, { hip, waist, shoulder }: Build, hem: number): number => {
  const size = shoulder / 0.17;
  if (y > hip) {
    const u = soft((y - hip) / (waist - hip));
    return oval(a, mix(0.2, 0.132, u) * size, mix(0.15, 0.106, u) * size, mix(0.185, 0.112, u) * size);
  }
  const t = Math.min(1, (hip - y) / (hip - hem));
  return (
    oval(a, mix(0.2, 0.335, t) * size, mix(0.15, 0.325, t) * size, mix(0.185, 0.41, t ** 0.85) * size) *
    (1 + 0.03 * t * Math.cos(a * 10))
  );
};
/** Cloth of today hangs wide; this keeps a body within a tailored shape, and a coat outside the skirt beneath it. */
export const figured = (row: { gown?: number }, build: Build) => {
  const table = row.gown ? HERS : HIS,
    size = build.shoulder / (row.gown ? 0.17 : 0.21);
  return (y: number, a: number, r: number): number => {
    const q =
      y < build.waist
        ? (y - build.hip) / (build.waist - build.hip)
        : 1 + (y - build.waist) / (build.neck - build.waist);
    if (q > 1.9) return r;
    const kept = Math.min(r, oval(a, read(table, q, 1) * size, read(table, q, 2) * size, read(table, q, 3) * size));
    return row.gown && y < build.waist ? Math.max(kept, skirted(y, a, build, row.gown) + 0.004) : kept;
  };
};
/** How much a sleeve stands out, from the shoulder 0 to the wrist 1. */
export const puffs = (t: number): number => Math.exp(-(((t - 0.17) / 0.13) ** 2));
/** A long skirt. It follows both thighs together, so that a step shows in it; `lap` says how much of it lies over the knees of somebody who sits: below a half it goes with the thigh, above with the shin. */
export const gown = {
  rings: ({ hem, tall, middle, ...build }: Build & { hem: number; tall: number; middle: number }): Spot[][] => {
    const levels = Array.from({ length: 16 }, (_, k) => mix(hem, build.waist, (k / 15) ** 0.92)),
      ring = (y: number, more: number): Spot[] =>
        round(AROUND, (a, k) => ({
          p: way(a)
            .multiplyScalar(skirted(Math.min(y, build.waist), a, build, hem) + more)
            .add(new Vector3(0, y, middle)),
          u: k / AROUND,
          v: y / tall / 2,
        }));
    return [
      ring(hem + 0.04, -0.016),
      ring(hem, -0.005),
      ...levels.map((y) => ring(y, 0)),
      ring(build.waist + 0.02, -0.02),
    ];
  },
  shares: ({ x, y }: Vector3, { hip }: Build, own: Shares, [pelvis, left, right]: [number, number, number]): Shares => {
    if (y >= hip) return own;
    const s = 0.72 * soft((hip - y) / (hip * 0.42)),
      side = 1 / (1 + Math.exp(-x / 0.07));
    return [
      [pelvis, 1 - s],
      [left, s * side],
      [right, s * (1 - side)],
    ];
  },
  lap: (y: number, knee: number, hip = knee * 1.85): number =>
    y > knee ? 0.45 * soft((hip - y) / 0.16) : 0.55 + 0.45 * soft((knee - y) / 0.1),
};
/** A shawl over the shoulders and the upper arms, long at the back. */
export const cloak = ({
  y: neck,
  tall,
  reach,
  middle,
}: {
  y: number;
  tall: number;
  reach: (from: Vector3, way: Vector3, most: number) => number | null;
  middle: (y: number) => number;
}): Spot[][] => {
  const top = neck + 0.03 * tall,
    low = 0.94 * tall,
    levels = Array.from({ length: 24 }, (_, k) => mix(top, low, k / 23));
  let last = Array<number>(AROUND).fill(0.07);
  const girths = levels.map((y) => {
    const got = outline(
      Array.from({ length: AROUND }, (_, k) =>
        reach(new Vector3(0, y, middle(y)), way((k / AROUND) * TURN - Math.PI), 0.46),
      ),
    );
    last = (got ?? last).map((r, k) => Math.max(r, last[k] - 0.004));
    return last;
  });
  const edge = (a: number): number => {
    const c = Math.cos(a);
    return tall * (c > 0 ? mix(1.17, 1.12, c * c) : mix(1.17, 0.97, c * c));
  };
  const ring = (t: number, more: number): Spot[] =>
    round(AROUND, (a, k) => {
      const y = mix(edge(a), top, t),
        s = ((top - y) / (top - low)) * 23,
        i = Math.min(22, Math.floor(s)),
        r = mix(girths[i][k % AROUND], girths[i + 1][k % AROUND], s - i);
      return {
        p: way(a)
          .multiplyScalar(r + more)
          .add(new Vector3(0, y, middle(y))),
        u: k / AROUND,
        v: t / 2,
      };
    });
  return [
    ring(0.03, 0.006),
    ring(0, 0.018),
    ...[0.08, 0.2, 0.32, 0.44, 0.56, 0.67, 0.77, 0.86, 0.93].map((t) => ring(t, 0.026)),
    ring(1, 0.02),
    ring(0.97, 0.004),
  ];
};
/** The edge of a bonnet around the face: high over the brow, down before the ears, low in the neck. */
export const bonnetRim = (z: number): number => (z > 0 ? -0.6 + 1.3 * z ** 1.4 : -0.6 + 0.3 * z);
/** Hats as rings, and what is sewn on them. Their marks tell the painter which hat it is: straw below 0.46, bowler to 0.7, bonnet to 0.9, cap above. */
/** How low a hockey helmet comes: over the brow in front, over the ears and down the neck behind. */
export const helmetRim = (z: number): number => 0.2 - 0.62 * (0.5 - z / 2);
export const headwear = (
  kind: unknown,
  { crown, wide, high, deep }: Hat,
): { rings: Spot[][]; trim?: true }[] | null => {
  const N = 36,
    ring = (y: (a: number) => number, x: number, z: number, v: number): Spot[] =>
      round(N, (a, k) => ({ p: new Vector3(Math.sin(a) * x, y(a), Math.cos(a) * z).add(crown), u: k / N, v }));
  const blob = (a: number, y: number, out: number, r: number): Spot[][] => {
    const o = new Vector3(Math.sin(a) * (wide * 1.08 + out), y, Math.cos(a) * (deep * 1.08 + out)).add(crown);
    return [-1.5, -0.7, 0, 0.7, 1.5].map((l) =>
      round(8, (b, k) => ({
        p: way(b)
          .multiplyScalar(r * Math.cos(l))
          .add(new Vector3(0, r * 0.8 * Math.sin(l), 0))
          .add(o),
        u: k / 8,
        v: 0.5,
      })),
    );
  };
  if (kind === "helmet") {
    /** The shell of a skater: ridges along the top, a step round it, and a cup over each ear. */
    const cap = (l: number, grow: number, v: number): Spot[] =>
      round(N, (a, k) => {
        const x = Math.sin(a),
          z = Math.cos(a),
          ear = Math.exp(-(((Math.abs(a) - 1.62) / 0.34) ** 2)),
          edge = helmetRim(z) - 0.34 * ear,
          y = edge + (1 - edge) * Math.sin(l),
          side = y < 0 ? 1 : Math.sqrt(Math.max(0, 1 - y * y)),
          ridge = l > 0.5 ? 0.02 * Math.cos(a * 6) * Math.cos(l) : 0;
        return {
          p: new Vector3(x * side * wide * 1.19 * grow, y * high * (1.27 + ridge), z * side * deep * 1.17 * grow).add(
            crown,
          ),
          u: k / N,
          v,
        };
      });
    return [
      {
        rings: [
          cap(0.02, 0.9, 0.02),
          cap(0, 1.0, 0.04),
          cap(0.05, 1.045, 0.08),
          cap(0.2, 1.045, 0.2),
          cap(0.27, 1.005, 0.26),
          ...[0.42, 0.58, 0.74, 0.9, 1.06, 1.22, 1.38, 1.53].map((l) => cap(l, 1, 0.2 + 0.5 * l)),
        ],
      },
    ];
  }
  if (kind === "fire") {
    /** A ribbed dome over a brim that is short in front and long behind, and a plain shield on the front. */
    const low = 0.1 * high,
      X = wide * 1.17,
      Z = deep * 1.15,
      top = high * 1.36,
      brim = (out: number, drop: number, v: number): Spot[] =>
        round(N, (a, k) => {
          const back = Math.max(0, -Math.cos(a)) ** 1.6,
            far = out * (0.75 + 1.7 * back);
          return {
            p: new Vector3(Math.sin(a) * (X + far * 0.8), low - drop * (0.4 + 1.6 * back), Math.cos(a) * (Z + far)).add(
              crown,
            ),
            u: k / N,
            v,
          };
        });
    const dome = (t: number): Spot[] =>
      round(N, (a, k) => {
        const r = Math.sqrt(Math.max(0.0004, 1 - t * t)),
          rib = 1 + 0.035 * Math.max(0, Math.cos(a * 4)) ** 8;
        return {
          p: new Vector3(
            Math.sin(a) * X * r * rib,
            low + (top - low) * t * (r > 0.1 ? rib : 1),
            Math.cos(a) * Z * r * rib,
          ).add(crown),
          u: k / N,
          v: 0.3 + 0.7 * t,
        };
      });
    const shield = (more: number): Spot[][] =>
      [0, 0.35, 0.7, 1].map((t) =>
        [-1, -0.5, 0, 0.5, 1].map(
          (s, k): Spot => ({
            p: new Vector3(
              s * 0.027 * (1 - 0.3 * t),
              low + 0.006 + 0.056 * t,
              Z + 0.008 + more - 0.012 * t * t - 0.006 * s * s,
            ).add(crown),
            u: k / 4,
            v: t,
          }),
        ),
      );
    return [
      {
        rings: [
          brim(-0.02, 0, 0.02),
          brim(0.03, 0.012, 0.1),
          brim(0.034, 0.012, 0.12),
          brim(0.03, 0.008, 0.14),
          ...[0, 0.12, 0.26, 0.42, 0.58, 0.72, 0.84, 0.93, 0.98, 1].map(dome),
        ],
      },
      { rings: shield(0.003), trim: true },
      { rings: shield(0).map((r) => r.reverse()), trim: true },
    ];
  }
  if (kind === "glengarry") return glengarry({ crown, wide, high, deep });
  if (kind === "bowler") {
    const low = 0.1 * high,
      tip = Math.max(high * 1.24, low + 0.12),
      curl = (y: number, much: number) => (a: number) => y + much * Math.sin(a) ** 2 - much * 0.35 * Math.cos(a) ** 2,
      X = wide * 1.11,
      Z = deep * 1.11;
    return [
      {
        rings: [
          ring(curl(low - 0.004, 0), wide * 1.04, deep * 1.04, 0.51),
          ring(curl(low - 0.004, 0.01), X + 0.03, Z + 0.036, 0.52),
          ring(curl(low + 0.002, 0.02), X + 0.042, Z + 0.048, 0.53),
          ring(curl(low + 0.004, 0.012), X + 0.03, Z + 0.036, 0.54),
          ring(() => low + 0.003, X, Z, 0.555),
          ...[0.08, 0.22, 0.36, 0.52, 0.66, 0.78, 0.88, 0.95, 0.99].map((t) => {
            const s = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.36) / 0.64) ** 2.2));
            return ring(() => low + (tip - low) * t, X * s, Z * s, 0.56 + 0.13 * t);
          }),
        ],
      },
    ];
  }
  if (kind === "cloth") {
    const low = 0.04 * high,
      lean = (y: number, tip: number) => (a: number) => y - tip * Math.cos(a),
      rows = [
        [0, 1.02, 0],
        [0, 1.09, 0],
        [0.016, 1.11, 0],
        [0.03, 1.24, 0.004],
        [0.044, 1.29, 0.01],
        [0.058, 1.24, 0.014],
        [0.07, 1.05, 0.013],
        [0.078, 0.72, 0.008],
        [0.082, 0.36, 0.004],
        [0.083, 0.02, 0],
      ] as const,
      up = Math.max(1, (high * 1.12 - low) / 0.083);
    const peak = (more: number) =>
      [0, 0.022, 0.046].map((out, q) =>
        Array.from({ length: 15 }, (_, k): Spot => {
          const a = (k / 14 - 0.5) * 2.1,
            push = out * Math.cos(a * 0.72) ** 0.8;
          return {
            p: new Vector3(
              Math.sin(a) * (wide * 1.09 + push * 0.2),
              low + 0.006 + more - [0, 0.006, 0.018][q] * Math.cos(a * 0.7),
              Math.cos(a) * deep * 1.09 + push,
            ).add(crown),
            u: k / 14,
            v: 0.97,
          };
        }),
      );
    return [
      {
        rings: rows.map(([y, out, tip]) =>
          ring(lean(low + y * up, tip), wide * out, deep * out * (out > 1.2 ? 1.02 : 1), 0.93),
        ),
      },
      { rings: peak(0) },
      { rings: peak(0.004).map((r) => r.reverse()) },
    ];
  }
  if (kind === "straw") {
    const low = 0.24 * high,
      X = wide * 1.09,
      Z = deep * 1.07,
      top = Math.max(low + 0.068, high * 1.16),
      at = (y: number) => () => y;
    return [
      {
        rings: [
          ring(at(low - 0.003), wide * 1.0, deep * 1.0, 0.02),
          ring(at(low - 0.003), X + 0.058, Z + 0.058, 0.18),
          ring(at(low + 0.003), X + 0.06, Z + 0.06, 0.2),
          ring(at(low + 0.004), X, Z, 0.27),
          ring(at(low + 0.03), X * 0.99, Z * 0.99, 0.4),
          ring(at(top - 0.004), X * 0.97, Z * 0.97, 0.42),
          ring(at(top), X * 0.93, Z * 0.93, 0.43),
          ring(at(top + 0.002), X * 0.4, Z * 0.4, 0.445),
          ring(at(top + 0.002), 0.002, 0.002, 0.45),
        ],
      },
      ...[
        [1.1, 0.034, 0.012, 0.022],
        [1.38, 0.026, 0.014, 0.019],
        [0.84, 0.024, 0.014, 0.018],
      ].map(([a, y, out, r]) => ({ rings: blob(a, low + y, out, r), trim: true as const })),
    ];
  }
  if (kind === "bonnet") {
    const cap = (l: number, grow: number, v: number): Spot[] =>
      round(N, (a, k) => {
        const x = Math.sin(a),
          z = Math.cos(a),
          edge = bonnetRim(z),
          y = edge + (1 - edge) * Math.sin(l),
          side = y < 0 ? 1 - 0.12 * y * y : Math.sqrt(Math.max(0, 1 - y * y));
        return {
          p: new Vector3(
            x * side * wide * 1.12 * grow,
            y * high * 1.22,
            z * side * deep * (z < 0 ? 1.2 : 1.09) * grow,
          ).add(crown),
          u: k / N,
          v,
        };
      });
    const tie = [-0.009, 0.009].map((off) =>
      Array.from({ length: 13 }, (_, k): Spot => {
        const s = k / 6 - 1,
          a = Math.abs(s);
        return {
          p: new Vector3(
            s * wide * 1.05 * (0.6 + 0.4 * a),
            -0.6 * high - (0.155 - 0.6 * high) * (1 - a ** 2.6),
            0.012 + off + 0.03 * (1 - a * a),
          ).add(crown),
          u: k / 12,
          v: 0.5,
        };
      }),
    );
    return [
      {
        rings: [
          cap(0.03, 0.97, 0.705),
          cap(0, 1.13, 0.71),
          cap(0.06, 1.12, 0.74),
          cap(0.12, 1.03, 0.75),
          ...[0.26, 0.44, 0.62, 0.8, 0.98, 1.16, 1.34, 1.52].map((l) => cap(l, 1, 0.75 + 0.09 * l)),
        ],
      },
      { rings: tie, trim: true },
      { rings: blob(1.75, -0.35 * high, 0.006, 0.02), trim: true },
    ];
  }
  return null;
};
