import type { sheet } from "./mesh-sheet.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
type Look = string | number;
export interface GableSpec {
  at: Point;
  face: number;
  wide: number;
  from: number;
  eaves: number;
  rise: number;
  back?: number;
  shape?: string;
}
export interface Coat {
  plain: string;
  trim: number[];
  tone?: number[];
  roof: [Look, number[]];
}
export const gable = (
  s: Sheet,
  { at: [x, y], face, wide, from, eaves, rise, back = 4, shape = "point" }: GableSpec,
  { plain, trim, tone, roof }: Coat,
  detail: boolean,
) => {
  const t = (face * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t)],
    h = wide / 2,
    at = (u: number, d: number, z: number) => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    flat = (d: number, l: Point[]) => l.map(([u, z]) => at(u, d, z)),
    coat = (l: Point[]) => l.map(([u, z]) => [u + h, z - from, wide, 1e3]);
  const wall = (l: Point[], d: number, look: Look = plain, c: number[] | undefined = tone) =>
    s.put("solid", flat(d, l), [...n, 0], coat(l), look, c);
  if (shape === "round") {
    const r = h * 0.74,
      steps = detail ? 10 : 4,
      head = Array.from({ length: steps + 1 }, (_, k) => [
        Math.cos((k / steps) * Math.PI) * r,
        eaves + Math.sin((k / steps) * Math.PI) * rise,
      ]),
      body = [
        [-h, from],
        [h, from],
        [h, eaves],
        [-h, eaves],
      ],
      edge = [[h, from], [h, eaves], ...head, [-h, eaves], [-h, from]];
    for (const l of [body, head]) {
      wall(l, 0.35);
      s.put("solid", flat(-0.35, [...l].reverse()), [-n[0], -n[1], 0], coat([...l].reverse()), plain, tone);
    }
    if (detail)
      edge.slice(1).forEach((b, k) => {
        const a = edge[k],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l > 0.01)
          s.bar(
            at(a[0], 0, a[1]),
            at(b[0], 0, b[1]),
            0.95,
            "plaster",
            [-n[1] * ((b[1] - a[1]) / l), n[0] * ((b[1] - a[1]) / l), -(b[0] - a[0]) / l],
            0.3,
            trim,
          );
      });
    if (detail) {
      s.bar(at(-h, 0.4, eaves - 0.1), at(h, 0.4, eaves - 0.1), 0.2, "plaster", [0, 0, 1], 0.35, trim);
      const w = Math.min(1.1, h * 0.3);
      wall(
        [
          [-w, eaves - 2.6],
          [w, eaves - 2.6],
          [w, eaves - 0.9],
          [-w, eaves - 0.9],
        ],
        0.42,
        "pane",
        trim,
      );
    }
    return;
  }
  const peak = eaves + rise,
    out = 0.45,
    lean = Math.hypot(rise, h);
  wall(
    [
      [-h, from],
      [h, from],
      [h, eaves],
      [-h, eaves],
    ],
    0.06,
  );
  wall(
    [
      [-h, eaves],
      [h, eaves],
      [0, peak],
    ],
    0.06,
  );
  for (const e of [-1, 1]) {
    const foot = eaves - 0.3 * (rise / h),
      p = [
        at(e * (h + 0.3), out, foot),
        at(e * (h + 0.3), -0.1, foot),
        at(0, -back, peak + 0.06),
        at(0, out, peak + 0.06),
      ],
      c = [
        [0, 0, 9, -9],
        [0.5, 0, 9, -9],
        [back, lean, 9, -9],
        [0, lean, 9, -9],
      ];
    s.put(
      "solid",
      e < 0 ? [...p].reverse() : p,
      [(-n[1] * e * rise) / lean, (n[0] * e * rise) / lean, h / lean],
      e < 0 ? [...c].reverse() : c,
      ...roof,
    );
    if (detail)
      s.bar(at(e * (h + 0.3), out, foot - 0.12), at(0, out, peak - 0.1), 0.12, "plaster", [...n, 0], 0.42, trim);
  }
  if (!detail) return;
  s.bar(at(0, out, peak - 0.9), at(0, out, peak + 1.1), 0.14, "plaster", [...n, 0], 0.14, trim);
  const w = Math.min(0.75, h * 0.24),
    low = eaves + rise * 0.06,
    high = Math.min(low + 1.7, eaves + rise * 0.6);
  if (high - low > 0.7)
    wall(
      [
        [-w, low],
        [w, low],
        [w, high],
        [-w, high],
      ],
      0.13,
      "pane",
      trim,
    );
};
export const ends = ({ ring, eaves, peak }: { ring: Point[]; eaves: number; peak: number }) => {
  const count = ring.length,
    at = (k: number) => ring[(k + count) % count],
    turn = (k: number) => {
      const [a, b, c] = [at(k - 1), at(k), at(k + 1)];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    },
    area = ring.reduce((sum, a, k) => {
      const b = at(k + 1);
      return sum + a[0] * b[1] - b[0] * a[1];
    }, 0),
    way = Math.sign(area);
  return ring
    .flatMap((a, k) => {
      const b = at(k + 1),
        wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (wide < 4.2 || wide > 12 || turn(k) * way <= 0.5 || turn(k + 1) * way <= 0.5) return [];
      const rise = Math.min(wide * 0.52, 4.4, (peak - eaves) * 0.85),
        w = Math.min(wide, rise / 0.5);
      return [
        {
          at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          face: (Math.atan2((a[0] - b[0]) * way, (b[1] - a[1]) * way) * 180) / Math.PI,
          wide: Math.min(w, 7),
          from: eaves - 0.6,
          eaves,
          rise: Math.min(rise, Math.min(w, 7) * 0.62),
          back: rise * 1.3 + 0.5,
        },
      ];
    })
    .slice(0, 5);
};
