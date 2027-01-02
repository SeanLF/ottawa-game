import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  type Intersection,
  Ray,
  type Side,
  Triangle,
  Vector3,
} from "three";
import { MeshBVH } from "three-mesh-bvh";

export interface Shell {
  at: ArrayLike<number>;
  index: ArrayLike<number>;
}
export interface Inked extends Shell {
  tone: ArrayLike<number>;
}
export interface Sides {
  front: boolean;
  back: boolean;
}
type View = "left" | "right" | "nose" | "tail" | "top";
export type Holes = Record<View, number>;
const VIEWS: Record<View, [axis: 0 | 1 | 2, sign: 1 | -1]> = {
  left: [0, 1],
  right: [0, -1],
  nose: [2, 1],
  tail: [2, -1],
  top: [1, 1],
};
const LOWEST = -0.12,
  LOOKS = 90;

const tree = ({ at, index }: Shell): MeshBVH => {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(at), 3));
  g.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
  return new MeshBVH(g, { indirect: true });
};
const looks = Array.from({ length: LOOKS }, (_, k) => {
  const y = LOWEST + ((1 - LOWEST) * (k + 0.5)) / LOOKS,
    r = Math.sqrt(1 - y * y),
    a = k * 2.399963;
  return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
});
const WITHIN = [
  [1 / 3, 1 / 3, 1 / 3],
  [0.8, 0.1, 0.1],
  [0.1, 0.8, 0.1],
  [0.1, 0.1, 0.8],
];

const boxOf = (at: ArrayLike<number>) => {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < at.length; k += 1) {
    low[k % 3] = Math.min(low[k % 3], at[k]);
    high[k % 3] = Math.max(high[k % 3], at[k]);
  }
  return { low, high };
};
const sweep = (
  at: ArrayLike<number>,
  view: View,
  step: number,
  each: (ray: Ray) => boolean | null,
): (boolean | null)[][] => {
  const { low, high } = boxOf(at),
    [axis, sign] = VIEWS[view],
    [u, v] = [0, 1, 2].filter((q) => q !== axis),
    ray = new Ray(),
    rows: (boolean | null)[][] = [];
  ray.direction.set(0, 0, 0).setComponent(axis, -sign);
  for (let a = low[u] + step / 2; a < high[u]; a += step) {
    const row: (boolean | null)[] = [];
    for (let b = low[v] + step / 2; b < high[v]; b += step) {
      ray.origin
        .setComponent(axis, sign > 0 ? high[axis] + 1 : low[axis] - 1)
        .setComponent(u, a)
        .setComponent(v, b);
      row.push(each(ray));
    }
    rows.push(row);
  }
  return rows;
};
const views = Object.keys(VIEWS) as View[];

export const seen = (shell: Shell): Sides[] => {
  const bvh = tree(shell),
    ray = new Ray(),
    t = new Triangle(),
    up = new Vector3(),
    spot = new Vector3(),
    out: Sides[] = [];
  const corner = (v: Vector3, k: number) => v.set(shell.at[k * 3], shell.at[k * 3 + 1], shell.at[k * 3 + 2]);
  for (let k = 0; k < shell.index.length; k += 3) {
    corner(t.a, shell.index[k]);
    corner(t.b, shell.index[k + 1]);
    corner(t.c, shell.index[k + 2]);
    t.getNormal(up);
    const own: Sides = { front: false, back: false };
    for (const [a, b, c] of WITHIN) {
      spot.set(0, 0, 0).addScaledVector(t.a, a).addScaledVector(t.b, b).addScaledVector(t.c, c);
      for (const way of looks) {
        const facing = way.dot(up),
          side = facing > 0 ? "front" : "back";
        if (own[side] || Math.abs(facing) < 0.06) continue;
        ray.direction.copy(way);
        ray.origin.copy(spot).addScaledVector(up, facing > 0 ? 4e-4 : -4e-4);
        if (!bvh.raycastFirst(ray, DoubleSide)) own[side] = true;
      }
      if (own.front && own.back) break;
    }
    out.push(own);
  }
  for (const view of views)
    sweep(shell.at, view, 0.012, (ray) => {
      const hit = bvh.raycastFirst(ray, DoubleSide);
      if (hit && hit.faceIndex != null && hit.face)
        out[hit.faceIndex][hit.face.normal.dot(ray.direction) < 0 ? "front" : "back"] = true;
      return null;
    });
  return out;
};

type Verdict = (truth: Intersection, ray: Ray, skin: MeshBVH) => boolean;
const patches = (truth: Shell, made: Shell, step: number, side: Side, wrong: Verdict): Holes => {
  const whole = tree(truth),
    skin = truth === made ? whole : tree(made),
    out = {} as Holes;
  for (const view of views) {
    const rows = sweep(truth.at, view, step, (ray) => {
      const first = whole.raycastFirst(ray, side);
      return first && wrong(first, ray, skin);
    });
    let all = 0,
      bad = 0;
    rows.forEach((row, a) => {
      row.forEach((gone, b) => {
        if (gone === null) return;
        all += 1;
        if (gone && [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => rows[a + i]?.[b + j]))) bad += 1;
      });
    });
    out[view] = all ? bad / all : 1;
  }
  return out;
};
export const holes = (truth: Shell, made: Shell, slack: number, step = 0.04): Holes =>
  patches(truth, made, step, DoubleSide, (first, ray, skin) => {
    const shown = skin.raycastFirst(ray, FrontSide);
    return !shown || shown.distance > first.distance + slack;
  });
const inkAt = ({ at, tone }: Inked, { face, point }: Intersection): number[] => {
  if (!face) return [0, 0, 0, 0];
  const corners = [face.a, face.b, face.c],
    [a, b, c] = corners.map((k) => new Vector3(at[k * 3], at[k * 3 + 1], at[k * 3 + 2])),
    part = Triangle.getBarycoord(point, a, b, c, new Vector3()) ?? new Vector3(1, 0, 0);
  return [0, 1, 2, 3].map((q) => corners.reduce((sum, k, n) => sum + tone[k * 4 + q] * part.getComponent(n), 0));
};
export const smears = (truth: Inked, made: Inked, slack: number, step = 0.04): Holes =>
  patches(truth, made, step, FrontSide, (first, ray, skin) => {
    const shown = skin.raycastFirst(ray, FrontSide);
    if (!shown) return false;
    const mine = inkAt(made, shown);
    return Math.hypot(...inkAt(truth, first).map((v, q) => v - mine[q])) > slack;
  });
export const worst = (h: Holes): number => Math.max(...Object.values(h));
