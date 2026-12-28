const NEAR = 0.15,
  OUT = 0.25,
  WELD = 100;
type Point = number[];
type Ring = { ring: Point[]; holes: Point[][] };
export interface Part extends Ring {
  roof: Point[][];
  box: number[];
  glass?: boolean;
  min?: number;
}
export interface Wall {
  a: Point;
  b: Point;
  down: number[];
  n: number[];
}
export interface Edge {
  a: Point;
  b: Point;
  n: number[];
  other: number[] | null;
}
const id = ([x, y, z = 0]: Point) => `${Math.round(x * WELD)} ${Math.round(y * WELD)} ${Math.round(z * WELD)}`;
export const inside = (ring: Point[], x: number, y: number) => {
  let odd = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[k],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};
export const covers = ({ ring, holes }: Ring, x: number, y: number) =>
  inside(ring, x, y) && !holes.some((h) => inside(h, x, y));
export const topAt = (roof: Point[][], x: number, y: number) => {
  let best = null;
  for (const [a, b, c] of roof) {
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(d) < 1e-6) continue;
    const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d,
      v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d,
      w = 1 - u - v;
    if (Math.min(u, v, w) < -0.02) continue;
    const z = u * a[2] + v * b[2] + w * c[2];
    if (best === null || z > best) best = z;
  }
  return best;
};
const turned = ([a, b, c]: Point[]): Point[] =>
  (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0 ? [a, c, b] : [a, b, c];
export const normal = ([a, b, c]: Point[]) => {
  const u = b.map((v, k) => v - a[k]),
    w = c.map((v, k) => v - a[k]),
    n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
    l = Math.hypot(...n) || 1;
  return n.map((v) => v / l);
};
export const edges = (roof: Point[][]) => {
  const seen = new Map<string, Edge>();
  for (const t of roof.map(turned))
    for (let k = 0; k < 3; k += 1) {
      const a = t[k],
        b = t[(k + 1) % 3],
        back = `${id(b)}|${id(a)}`,
        own = seen.get(back);
      if (own) own.other = normal(t);
      else seen.set(`${id(a)}|${id(b)}`, { a, b, n: normal(t), other: null });
    }
  const all = [...seen.values()];
  return {
    rim: all.filter((e) => !e.other),
    creases: all.filter((e) => {
      const other = e.other;
      return other !== null && e.n.reduce((s, v, k) => s + v * other[k], 0) < 0.995;
    }),
  };
};
const cuts = (a: Point, b: Point, points: Point[]) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l2 = dx * dx + dy * dy,
    long = Math.sqrt(l2),
    at = [0, 1];
  for (const [x, y] of points) {
    const t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2;
    if (t * long > NEAR && (1 - t) * long > NEAR && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / long < NEAR)
      at.push(t);
  }
  return at.sort((p, q) => p - q).filter((t, k, l) => !k || (t - l[k - 1]) * long > NEAR);
};
export const wallsOf = (parts: Part[], k: number, foot: number): Wall[] => {
  const me = parts[k],
    out: Wall[] = [],
    others = parts.filter(
      (p, n) =>
        n !== k &&
        p.box[0] < me.box[2] + 1 &&
        p.box[2] > me.box[0] - 1 &&
        p.box[1] < me.box[3] + 1 &&
        p.box[3] > me.box[1] - 1,
    ),
    points = [me, ...others].flatMap((p) => [p.ring, ...p.holes].flat());
  for (const { a, b } of edges(me.roof).rim) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 0.05) continue;
    const nx = (b[1] - a[1]) / long,
      ny = (a[0] - b[0]) / long,
      at = cuts(a, b, points),
      mix = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let q = 1; q < at.length; q += 1) {
      const p = mix(at[q - 1]),
        r = mix(at[q]),
        m = mix((at[q - 1] + at[q]) / 2),
        x = m[0] + nx * OUT,
        y = m[1] + ny * OUT;
      if (covers(me, x, y)) continue;
      let low: number[] = [me.min ?? foot, me.min ?? foot];
      const front = others
        .filter((o) => covers(o, x, y) && (!o.glass || me.glass))
        .sort((o, w) => (o.min ?? foot) - (w.min ?? foot));
      for (const o of front) {
        const tops = [p, r].map(
          (e) =>
            topAt(o.roof, e[0] * 0.98 + m[0] * 0.02 + nx * OUT, e[1] * 0.98 + m[1] * 0.02 + ny * OUT) ??
            topAt(o.roof, x, y) ??
            0,
        );
        if ((o.min ?? foot) <= Math.min(...low) + 0.3) low = low.map((v, e) => Math.max(v, tops[e]));
      }
      const top = [p[2], r[2]],
        down = low.map((v, e) => Math.min(v, top[e]));
      if (Math.max(top[0] - down[0], top[1] - down[1]) > 0.05) out.push({ a: p, b: r, down, n: [nx, ny] });
    }
  }
  return out;
};
