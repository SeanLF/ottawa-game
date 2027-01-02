import { ShapeUtils } from "three/src/extras/ShapeUtils.js";
import { Vector2 } from "three/src/math/Vector2.js";
import { buildFromPolygon } from "../../../base/design/outline-offset.ts";
import { type Point, snapped } from "../../../base/design/polygon-math.ts";
import { inset, type Side } from "./footprint-sides.ts";
import { dim, type Frame, flat, rect, type Sink, type Tone } from "./mesh-builder.ts";
import { window } from "./wall-openings.ts";

export interface Bones {
  faces: number[][];
  at: [x: number, y: number, far: number][];
  most: number;
}
export const bonesOf = (sides: readonly Side[]): Bones | null => {
  let made: ReturnType<typeof buildFromPolygon> = null;
  try {
    made = buildFromPolygon(snapped([sides.map((s) => [s.a[0], s.a[1]] as Point)]));
  } catch {
    return null;
  }
  if (!made) return null;
  const { vertices: v, faces } = made,
    at = Array.from({ length: v.length / 3 }, (_, k): [number, number, number] => [
      v[k * 3],
      v[k * 3 + 1],
      v[k * 3 + 2],
    ]);
  return { faces: faces.map((f) => [...f]), at, most: Math.max(...at.map((p) => p[2])) };
};
export const gabled = (
  { faces, at, most }: Bones,
  wants: (ax: number, ay: number, bx: number, by: number) => boolean,
): Bones => {
  const moved = new Map<number, [number, number, number]>();
  for (const f of faces) {
    const tip = f.find((i) => at[i][2] > 1e-3),
      [a, b] = f.filter((i) => at[i][2] <= 1e-3).map((i) => at[i]);
    if (
      f.length !== 3 ||
      tip === undefined ||
      !a ||
      !b ||
      moved.has(tip) ||
      faces.filter((g) => g.includes(tip)).length > 3 ||
      !wants(a[0], a[1], b[0], b[1])
    )
      continue;
    const [x, y, far] = at[tip],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
    moved.set(tip, [a[0] + dx * t, a[1] + dy * t, far]);
  }
  return { faces, most, at: at.map((p, k) => moved.get(k) ?? p) };
};
const OVER = 0.32,
  BOARD = 0.17;
export const ridged = (
  s: Sink,
  f: Frame,
  sides: readonly Side[],
  shut: readonly boolean[],
  bones: Bones,
  low: number,
  steep: number,
  { tone, wall, trim }: { tone: Tone; wall: Tone; trim: Tone },
  seed: number,
  bare = false,
  raised: (
    f: Frame,
    side: number,
    slope: { from: number; to: number; low: number; pitch: number; far: number },
  ) => void = () => undefined,
) => {
  const rim = inset(
      sides,
      sides.map((_, k) => (shut[k] ? 0 : -OVER)),
    ),
    local = (x: number, y: number) =>
      [(x - f.ax) * f.dx + (y - f.ay) * f.dy, (x - f.ax) * f.dy - (y - f.ay) * f.dx] as const,
    drop = OVER * steep;
  const corner = (x: number, y: number) =>
      sides.reduce(
        (best, q, n) =>
          Math.hypot(q.a[0] - x, q.a[1] - y) < Math.hypot(sides[best].a[0] - x, sides[best].a[1] - y) ? n : best,
        0,
      ),
    on = (ax: number, ay: number, bx: number, by: number): Frame => {
      const long = Math.hypot(bx - ax, by - ay);
      return { ...f, ax, ay, dx: (bx - ax) / long, dy: (by - ay) / long, long };
    };
  const spots = bones.at.map(([x, y, far]) => {
      const [px, py] = far > 1e-3 ? [x, y] : rim[corner(x, y)],
        [u, d] = local(px, py);
      return { u, d, v: far > 1e-3 ? low + far * steep : low - drop };
    }),
    open = new Set(sides.keys());
  for (const face of bones.faces) {
    const feet = face.filter((i) => bones.at[i][2] <= 1e-3),
      tip = face.find((i) => bones.at[i][2] > 1e-3),
      [p, q] = feet.map((i) => corner(bones.at[i][0], bones.at[i][1])),
      k = (p + 1) % sides.length === q ? p : q;
    if (
      face.length === 3 &&
      tip !== undefined &&
      feet.length === 2 &&
      Math.abs(ShapeUtils.area(face.map((i) => new Vector2(bones.at[i][0], bones.at[i][1])))) < 0.02
    ) {
      const { a, b } = sides[k],
        g = on(a[0], a[1], b[0], b[1]),
        [x, y, far] = bones.at[tip],
        t = (x - a[0]) * g.dx + (y - a[1]) * g.dy,
        high = low + far * steep;
      open.delete(k);
      flat(
        s,
        g,
        [
          [0, low, 0],
          [g.long, low, 0],
          [t, high, 0],
        ],
        wall,
      );
      if (shut[k] || bare) continue;
      flat(
        s,
        g,
        [
          [0, low - BOARD, 0.05],
          [t, high - BOARD, 0.05],
          [t, high + 0.03, 0.05],
          [0, low + 0.03, 0.05],
        ],
        trim,
        true,
      );
      flat(
        s,
        g,
        [
          [t, high - BOARD, 0.05],
          [g.long, low - BOARD, 0.05],
          [g.long, low + 0.03, 0.05],
          [t, high + 0.03, 0.05],
        ],
        trim,
        true,
      );
      if (high - low > 1.7 && g.long > 4)
        window(
          s,
          g,
          {
            u0: t - 0.38,
            u1: t + 0.38,
            v0: low + (high - low) * 0.2,
            v1: low + (high - low) * 0.2 + 0.95,
            shape: "low",
          },
          -0.03,
          [1, 2],
          trim,
          seed,
        );
      continue;
    }
    if (feet.length === 2) {
      const { a, b } = sides[k],
        g = on(a[0], a[1], b[0], b[1]),
        tips = face.filter((i) => bones.at[i][2] > 1e-3).map((i) => bones.at[i]),
        far = Math.max(...tips.map((t) => t[2])),
        us = tips.filter((t) => t[2] > far * 0.8).map(([x, y]) => (x - a[0]) * g.dx + (y - a[1]) * g.dy);
      if (us.length) raised(g, k, { from: Math.min(...us), to: Math.max(...us), low, pitch: steep, far });
    }
    const plan = (list: readonly number[]) => list.map((i) => new Vector2(spots[i].u, spots[i].d)),
      round = ShapeUtils.area(plan(face)) < 0 ? [...face].reverse() : face;
    for (const t of ShapeUtils.triangulateShape(plan(round), [])) {
      const [a, b, c] = t.map((n) => spots[round[n]]),
        up = (b.d - a.d) * (c.u - a.u) - (b.u - a.u) * (c.d - a.d) > 0;
      flat(
        s,
        f,
        (up ? [a, b, c] : [a, c, b]).map((r) => [r.u, r.v, r.d] as const),
        tone,
        true,
      );
    }
  }
  if (!bare)
    for (const k of open) {
      const [a, b] = [rim[k], rim[(k + 1) % rim.length]],
        v = low - drop;
      if (shut[k] || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
      const g = on(a[0], a[1], b[0], b[1]);
      rect(s, g, 0, g.long, v - BOARD, v + 0.02, 0, trim);
      flat(
        s,
        g,
        [
          [0, v - BOARD, -OVER],
          [g.long, v - BOARD, -OVER],
          [g.long, v - BOARD, 0],
          [0, v - BOARD, 0],
        ],
        dim(trim, 0.6),
      );
    }
};
