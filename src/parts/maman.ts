type Point = readonly number[];
const add = (a: Point, b: Point, k = 1) => a.map((v, q) => v + b[q] * k),
  cross = (a: Point, b: Point) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (v: Point) => {
    const l = Math.hypot(...v) || 1;
    return v.map((q) => q / l);
  };
export const curve = (p: readonly Point[], n: number): number[][] => {
  const at = (k: number) => p[Math.min(p.length - 1, Math.max(0, k))],
    out: number[][] = [];
  for (let k = 0; k < p.length - 1; k += 1)
    for (let q = 0; q < n; q += 1) {
      const t = q / n,
        [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      out.push(
        b.map(
          (v, i) =>
            0.5 *
            (2 * v +
              (c[i] - a[i]) * t +
              (2 * a[i] - 5 * v + 4 * c[i] - d[i]) * t * t +
              (3 * v - a[i] - 3 * c[i] + d[i]) * t * t * t),
        ),
      );
    }
  const last = p.at(-1);
  if (!last) throw new Error("no point");
  return [...out, [...last]];
};
export const tube = (path: readonly Point[], sides: number) => {
  const at: number[][] = [],
    up: number[][] = [],
    index: number[] = [];
  path.forEach((p, k) => {
    const way = unit(add(path[Math.min(path.length - 1, k + 1)].slice(0, 3), path[Math.max(0, k - 1)], -1)),
      side = unit(cross(way, Math.abs(way[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1])),
      over = cross(side, way),
      lean = (path[Math.min(path.length - 1, k + 1)][3] - path[Math.max(0, k - 1)][3]) * -0.6;
    for (let q = 0; q < sides; q += 1) {
      const t = (q / sides) * Math.PI * 2,
        n = side.map((v, i) => v * Math.cos(t) + over[i] * Math.sin(t));
      at.push(add(p.slice(0, 3), n, p[3]));
      up.push(unit(add(n, way, lean / Math.max(0.05, p[3]))));
    }
  });
  for (let k = 0; k < path.length - 1; k += 1)
    for (let q = 0; q < sides; q += 1) {
      const a = k * sides + q,
        b = k * sides + ((q + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  return { at, up, index };
};
export const maman = (fine: boolean) => {
  const steps = fine ? 5 : 2,
    round = fine ? 7 : 4,
    out: { at: number[][]; up: number[][]; index: number[]; look: string }[] = [],
    legs = [18, 52, 118, 158, 202, 238, 312, 346];
  legs.forEach((d, k) => {
    const t = (d / 180) * Math.PI,
      far = k % 3 === 1 ? 4.7 : 4.35,
      knee = 8.55 + (0.72 * ((k * 5) % 8)) / 7,
      go = (r: number, z: number, w: number, turn = 0) => [
        Math.cos(t + turn) * r * 1.08,
        Math.sin(t + turn) * r * 0.96,
        z,
        w,
      ];
    const p = curve(
      [
        go(0.35, 6.25, 0.2),
        go(1.0, 7.3, 0.17),
        go(1.9, knee - 0.25, 0.19),
        go(2.45, knee, 0.22),
        go(2.9, knee - 0.9, 0.15, 0.03),
        go(3.35, 5.6, 0.12, 0.05),
        go(3.62, 4.4, 0.17, 0.05),
        go(3.85, 3.2, 0.1, 0.04),
        go(4.1, 1.7, 0.085, 0.02),
        go(far, 0.35, 0.05),
        go(far + 0.03, -0.15, 0.022),
      ],
      steps,
    ).map((v, q) => [v[0], v[1], v[2], v[3] * (fine ? 1 + 0.16 * Math.sin(q * 2.4 + k) : 1)]);
    out.push({ ...tube(p, round), look: "bronze" });
  });
  const ribs = (from: Point, to: Point, wide: number, n: number): number[][] =>
    Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      return [
        ...from.map((v, q) => v + (to[q] - v) * t),
        Math.max(0.03, wide * Math.sin(Math.PI * (0.06 + 0.9 * t)) ** 0.7 * (fine ? 1 + 0.06 * (k % 2) : 1)),
      ];
    });
  out.push({ ...tube(ribs([-0.75, 0, 6.35], [0.95, 0, 6.15], 0.62, fine ? 16 : 5), fine ? 12 : 6), look: "bronze" });
  out.push({ ...tube(ribs([0.55, 0, 6.3], [2.55, 0, 7.05], 0.8, fine ? 20 : 5), fine ? 12 : 6), look: "bronze" });
  out.push({ ...tube(ribs([-0.1, 0, 5.95], [-0.1, 0, 4.15], 0.62, fine ? 8 : 4), fine ? 10 : 6), look: "eggs" });
  if (fine)
    for (let k = 0; k < 10; k += 1) {
      const t = (k / 10) * Math.PI * 2,
        s = [0.1, 0.45, 0.8, 1].map((v) => {
          const r = 0.69 * Math.sin(Math.PI * (0.06 + 0.9 * v)) ** 0.7;
          return [-0.1 + Math.cos(t + v) * r, Math.sin(t + v) * r, 5.95 - 1.8 * v, 0.035];
        });
      out.push({ ...tube(curve(s, 3), 3), look: "bronze" });
    }
  return out;
};
