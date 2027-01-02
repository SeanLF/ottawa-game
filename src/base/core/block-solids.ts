import type { Edges } from "./body-collision.ts";
import { GAP, HEAD, type SolidSource, WAIST } from "./solid-registry.ts";
import { type SolidVolume, solidAt } from "./solid-volume.ts";
import { cellOf } from "./spatial-hash-cells.ts";

export interface Block {
  x: number;
  y: number;
  z: number;
  turn: number;
  w: number;
  d: number;
  h: number;
  cut: number;
}

const CELL = 16,
  AREA = 128,
  REACH = 40,
  DEEP = 1,
  RING = [
    [1, -1, 0, 1],
    [1, 1, 0, -1],
    [1, 1, -1, 0],
    [-1, 1, 1, 0],
    [-1, 1, 0, -1],
    [-1, -1, 0, 1],
    [-1, -1, 1, 0],
    [1, -1, -1, 0],
  ];
interface Shape<P extends Block = Block> {
  p: P;
  c: number;
  s: number;
  volume: SolidVolume;
  r: number;
}
const covers = ({ p, c, s }: Pick<Shape, "p" | "c" | "s">, x: number, y: number, deep: number): boolean => {
  const dx = x - p.x,
    dy = y - p.y,
    u = Math.abs(dx * c + dy * s),
    v = Math.abs(dy * c - dx * s);
  return u < p.w / 2 - deep && v < p.d / 2 - deep && u + v < (p.w + p.d) / 2 - p.cut - deep * Math.SQRT2;
};
const sidesOf = ({ p, c, s, volume }: Shape): number[] => {
  const at = RING.map(([a, b, i, j]) => {
    const u = (a * p.w) / 2 + i * p.cut,
      v = (b * p.d) / 2 + j * p.cut;
    return [p.x + u * c - v * s, p.y + u * s + v * c];
  });
  return at.flatMap((a, k) => {
    const b = at[(k + 1) % at.length];
    return Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1 ? [] : [a[0], a[1], b[0], b[1], volume.bottom, volume.top, 0, 0];
  });
};
export const solidOf = <P extends Block>(
  pieces: readonly P[],
  stands: (piece: P) => boolean = () => true,
  holds: (piece: P) => boolean = () => true,
): SolidSource & { refresh: (moving: boolean) => void } => {
  const all = pieces.map((p): Shape<P> => {
      const pose = { p, c: Math.cos(p.turn), s: Math.sin(p.turn) };
      return {
        ...pose,
        r: Math.hypot(p.w, p.d) / 2,
        volume: {
          footprint: { kind: "shape", contains: (x, y) => covers(pose, x, y, 0) },
          bottom: p.z,
          top: p.z + p.h,
          blocks: true,
          stand: true,
        },
      };
    }),
    cells = new Map<number, Shape<P>[]>(),
    areas = new Map<number, Edges>(),
    none: Shape<P>[] = [],
    cell = (v: number) => Math.floor(v / CELL);
  for (const one of all) {
    const { p, c, s } = one,
      a = (Math.abs(c) * p.w + Math.abs(s) * p.d) / 2,
      b = (Math.abs(s) * p.w + Math.abs(c) * p.d) / 2;
    for (let i = cell(p.x - a); i <= cell(p.x + a); i += 1)
      for (let j = cell(p.y - b); j <= cell(p.y + b); j += 1) {
        const key = cellOf(i, j),
          had = cells.get(key);
        if (had) had.push(one);
        else cells.set(key, [one]);
      }
  }
  let changes = false;
  const here = (x: number, y: number): readonly Shape<P>[] => cells.get(cellOf(cell(x), cell(y))) ?? none;
  const area = (i: number, j: number): Edges => {
    const x = (i + 0.5) * AREA,
      y = (j + 0.5) * AREA;
    return {
      edges: Float32Array.from(
        all
          .filter(
            ({ p, r }) =>
              stands(p) && holds(p) && Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < AREA / 2 + REACH + r,
          )
          .flatMap(sidesOf),
      ),
    };
  };
  return {
    refresh: (moving) => {
      if (changes || moving) areas.clear();
      changes = moving;
    },
    top: (x, y, z) => {
      let best = -Infinity;
      for (const { p, volume } of here(x, y))
        if (stands(p) && volume.bottom < z + HEAD && volume.top > best)
          best = solidAt(volume, { x, y })?.standing ?? best;
      return best;
    },
    under: (x, y, z) => {
      let least = Infinity;
      for (const { p, volume } of here(x, y))
        if (stands(p) && volume.bottom > z + WAIST && volume.bottom < least)
          least = solidAt(volume, { x, y })?.bottom ?? least;
      return least - HEAD - GAP;
    },
    near: (x, y) => {
      const i = Math.floor(x / AREA),
        j = Math.floor(y / AREA),
        key = cellOf(i, j);
      let had = areas.get(key);
      if (!had) {
        had = area(i, j);
        areas.set(key, had);
      }
      return had;
    },
    holds: (x, y, z) => {
      for (const one of here(x, y))
        if (stands(one.p) && one.volume.bottom < z + WAIST && one.volume.top > z + WAIST && covers(one, x, y, DEEP))
          return true;
      return false;
    },
  };
};
