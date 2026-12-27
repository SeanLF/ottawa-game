import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector2, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";

export const PIECE = {
  skin: 0,
  coat: 1,
  sleeve: 2,
  hood: 3,
  fur: 4,
  scarf: 5,
  hat: 6,
  pom: 7,
  glove: 8,
  boot: 9,
  leg: 10,
  phone: 11,
  screen: 12,
  shoe: 13,
  under: 14,
} as const;
export type Shares = [bone: number, share: number][];
export interface Spot {
  p: Vector3;
  u: number;
  v: number;
}
const TURN = Math.PI * 2;
export const caster = (at: Float32Array, index: number[]) => {
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3)).setIndex(index),
    tree = index.length ? new MeshBVH(g) : null,
    ray = new Ray();
  return (from: Vector3, way: Vector3, most: number, near = false): number | null => {
    if (!tree) return null;
    ray.origin.copy(from);
    ray.direction.copy(way);
    const far = tree
      .raycast(ray, DoubleSide)
      .map((h) => h.distance)
      .filter((d) => d < most);
    return far.length ? (near ? Math.min(...far) : Math.max(...far)) : null;
  };
};
export const hull = (points: Vector2[]): Vector2[] => {
  const line = [...points].sort((a, b) => a.x - b.x || a.y - b.y),
    half = (list: Vector2[]) => {
      const out: Vector2[] = [];
      for (const p of list) {
        while (
          out.length > 1 &&
          out[out.length - 1]
            .clone()
            .sub(out[out.length - 2])
            .cross(p.clone().sub(out[out.length - 1])) <= 0
        )
          out.pop();
        out.push(p);
      }
      return out.slice(0, -1);
    };
  return [...half(line), ...half(line.reverse())];
};
/** How far a tight band round these points is from the middle, in `n` directions. */
export const band = (dots: Vector2[], n: number): number[] | null => {
  if (dots.length < 3) return null;
  const ring = hull(dots);
  return Array.from({ length: n }, (_, k) => {
    const way = new Vector2(Math.cos((k / n) * TURN), Math.sin((k / n) * TURN));
    let best = 0;
    ring.forEach((a, q) => {
      const side = ring[(q + 1) % ring.length].clone().sub(a),
        d = way.cross(side);
      if (Math.abs(d) < 1e-9) return;
      const t = a.cross(side) / d,
        s = a.cross(way) / d;
      if (t > best && s >= -1e-6 && s <= 1 + 1e-6) best = t;
    });
    return best;
  });
};
export const outline = (reach: (number | null)[]): number[] | null => {
  const n = reach.length;
  return band(
    reach.flatMap((r, k) =>
      r === null ? [] : [new Vector2(Math.cos((k / n) * TURN) * r, Math.sin((k / n) * TURN) * r)],
    ),
    n,
  );
};
export const evened = (rows: number[][], times = 2): number[][] => {
  let now = rows;
  for (let k = 0; k < times; k += 1)
    now = now.map((row, y) =>
      row.map((r, x) => {
        const up = now[Math.min(now.length - 1, y + 1)][x],
          down = now[Math.max(0, y - 1)][x],
          n = row.length;
        return Math.max(
          rows[y][x] - 0.004,
          0.4 * r + 0.18 * (up + down) + 0.12 * (row[(x + 1) % n] + row[(x + n - 1) % n]),
        );
      }),
    );
  return now;
};
export const cloth = () => {
  const at: number[] = [],
    uv: number[] = [],
    piece: number[] = [],
    index: number[] = [],
    shares: Shares[] = [];
  const sheet = (rings: Spot[][], code: number, weigh: (p: Vector3) => Shares, solid = false): void => {
    const base = at.length / 3,
      wide = rings[0].length;
    for (const ring of rings)
      for (const s of ring) {
        at.push(...s.p.toArray());
        uv.push(Math.min(1, Math.max(0, s.u)), Math.min(1, Math.max(0, s.v)));
        piece.push(code);
        shares.push(weigh(s.p));
      }
    for (let r = 0; r + 1 < rings.length; r += 1)
      for (let k = 0; k + 1 < wide; k += 1) {
        const a = base + r * wide + k,
          b = a + 1,
          c = a + wide,
          d = c + 1;
        index.push(a, b, d, a, d, c);
      }
    if (solid)
      for (const r of [0, rings.length - 1]) {
        const mid = at.length / 3,
          own = rings[r],
          p = own
            .slice(1)
            .reduce((s, q) => s.add(q.p), new Vector3())
            .divideScalar(wide - 1);
        at.push(...p.toArray());
        uv.push(0.5, own[0].v);
        piece.push(code);
        shares.push(weigh(p));
        for (let k = 0; k + 1 < wide; k += 1) {
          const a = base + r * wide + k;
          index.push(...(r ? [a, a + 1, mid] : [a + 1, a, mid]));
        }
      }
  };
  return { at, uv, piece, index, shares, sheet };
};
export const skirt = (
  p: Vector3,
  hip: number,
  hem: number,
  own: Shares,
  [pelvis, left, right]: [number, number, number],
): Shares => {
  const low = Math.min(1, Math.max(0, (hip - p.y) / Math.max(0.05, (hip - hem) * 0.55)));
  if (low <= 0) return own;
  const s = low * low * (3 - 2 * low) * 0.78,
    side = 1 / (1 + Math.exp(-p.x / 0.04));
  return [
    [pelvis, 1 - s],
    [left, s * side],
    [right, s * (1 - side)],
  ];
};
/** Part of one and part of the other, no more than three bones. */
export const mixed = (a: Shares, b: Shares, t: number): Shares => {
  if (t <= 0 || t >= 1) return t <= 0 ? a : b;
  const sum = new Map<number, number>();
  for (const [list, part] of [
    [a, 1 - t],
    [b, t],
  ] as const)
    for (const [bone, s] of list) sum.set(bone, (sum.get(bone) ?? 0) + s * part);
  const top = [...sum].sort((p, q) => q[1] - p[1]).slice(0, 3),
    all = top.reduce((n, [, s]) => n + s, 0);
  return top.map(([bone, s]) => [bone, s / all]);
};
/** Inside a long coat the legs are thin just above its hem, so that no knee comes through it, and full again where they meet, at `fork`. */
export const slimmed = (p: Vector3, hem: number, [top, end]: [Vector3, Vector3], fork = hem): Vector3 => {
  const t = Math.min(1, Math.max(0, (p.y - hem + 0.015) / 0.08)),
    up = fork - hem > 0.1 ? Math.min(1, Math.max(0, (p.y - hem - 0.065) / (fork - hem - 0.065))) : 0,
    share = 0.8 * t * t * (3 - 2 * t) * (1 - 0.8 * up),
    bone = top
      .clone()
      .lerp(end, Math.min(1, Math.max(0, (top.y - p.y) / (top.y - end.y))))
      .setY(p.y);
  return p.clone().lerp(bone, share);
};
export const closest =
  (at: Float32Array, among: number[], sharesOf: (k: number) => Shares) =>
  (p: Vector3, count = 6): Shares => {
    const best: [number, number][] = [];
    for (const k of among) {
      const d = (at[k * 3] - p.x) ** 2 + (at[k * 3 + 1] - p.y) ** 2 + (at[k * 3 + 2] - p.z) ** 2;
      if (best.length < count || d < best[best.length - 1][0]) {
        best.push([d, k]);
        best.sort((a, b) => a[0] - b[0]);
        if (best.length > count) best.pop();
      }
    }
    const sum = new Map<number, number>();
    for (const [d, k] of best)
      for (const [bone, share] of sharesOf(k)) sum.set(bone, (sum.get(bone) ?? 0) + share / (Math.sqrt(d) + 0.004));
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 3),
      all = top.reduce((a, [, s]) => a + s, 0);
    return top.map(([bone, s]) => [bone, s / all]);
  };
export const patches = (index: ArrayLike<number>, n: number): number[][] => {
  const up = Array.from({ length: n }, (_, k) => k),
    root = (k: number): number => {
      let q = k;
      while (up[q] !== q) q = up[q] = up[up[q]];
      return q;
    },
    out = new Map<number, number[]>();
  for (let k = 0; k < index.length; k += 3) for (const q of [1, 2]) up[root(index[k])] = root(index[k + q]);
  for (let k = 0; k < n; k += 1) out.set(root(k), [...(out.get(root(k)) ?? []), k]);
  return [...out.values()];
};
