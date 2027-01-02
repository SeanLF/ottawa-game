import { json } from "../../../base/core/fetch.ts";
import { way } from "../../../base/core/public-paths.ts";
import { tune } from "../../street/furniture/traffic-light-phases.ts";
import { closes, type Piece } from "./road-closures.ts";
export interface Net {
  ways: number[][];
  trim: number[];
  lights: [x: number, y: number, r: number, axis: number][];
  stops?: [way: number, end: number, light: number, metres: number][];
  turns?: [way: number, end: number, lanes: number[]][];
  shut?: Piece[];
}
const kept = new Map<string, Promise<unknown>>();
const once = <T>(url: string): Promise<T> => {
  const had = kept.get(url) as Promise<T> | undefined;
  if (had !== undefined) return had;
  const made = json<T>(url);
  kept.set(url, made);
  made.catch(() => kept.delete(url));
  return made;
};
export const drives = () =>
  once<Net>(way("/drives")).then((net) => {
    tune(net.lights);
    closes(net.shut ?? []);
    return net;
  });
export const walks = () => once<number[][]>(way("/walks"));
export const beside = (at: number[], off: number) => {
  const out: number[] = [],
    n = at.length / 2;
  for (let k = 0; k < n; k += 1) {
    const a = Math.max(0, k - 1),
      b = Math.min(n - 1, k + 1),
      ux = at[k * 2] - at[a * 2],
      uy = at[k * 2 + 1] - at[a * 2 + 1],
      vx = at[b * 2] - at[k * 2],
      vy = at[b * 2 + 1] - at[k * 2 + 1],
      lu = Math.hypot(ux, uy) || 1,
      lv = Math.hypot(vx, vy) || 1;
    let nx = (k ? uy / lu : 0) + (k < n - 1 ? vy / lv : 0),
      ny = -(k ? ux / lu : 0) - (k < n - 1 ? vx / lv : 0);
    const l = Math.hypot(nx, ny) || 1,
      stretch = k && k < n - 1 ? Math.min(1.6, 2 / Math.max(l, 0.7)) / 1 : 1;
    nx /= l;
    ny /= l;
    out.push(at[k * 2] + nx * off * stretch, at[k * 2 + 1] + ny * off * stretch);
  }
  return out;
};
export const trimmed = (at: number[], from: number, to: number) => {
  let long = 0;
  for (let k = 2; k < at.length; k += 2) long += Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]);
  const a = Math.min(from, long * 0.42),
    b = long - Math.min(to, long * 0.42),
    out: number[] = [];
  let s = 0;
  for (let k = 2; k < at.length; k += 2) {
    const l = Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]) || 1e-6,
      p = (t: number) => out.push(at[k - 2] + (at[k] - at[k - 2]) * t, at[k - 1] + (at[k + 1] - at[k - 1]) * t);
    if (s + l > a && !out.length) p(Math.max(0, (a - s) / l));
    if (out.length) {
      if (s + l >= b) {
        p(Math.max(0, (b - s) / l));
        return out;
      }
      p(1);
    }
    s += l;
  }
  return out;
};
export const marked = (line: number[], spots: number[]): { cut: number[]; long: number } => {
  let long = 0;
  for (let k = 2; k < line.length; k += 2) long += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
  const at = spots
      .map((s) => (s < 0 ? long + s : s))
      .filter((s) => s > 0.01 && s < long - 0.01)
      .sort((a, b) => a - b),
    cut = line.slice(0, 2);
  let s = 0,
    next = 0;
  for (let k = 2; k < line.length; k += 2) {
    const l = Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]) || 1e-6;
    for (; next < at.length && at[next] < s + l; next += 1) {
      const t = (at[next] - s) / l;
      cut.push(line[k - 2] + (line[k] - line[k - 2]) * t, line[k - 1] + (line[k + 1] - line[k - 1]) * t);
    }
    cut.push(line[k], line[k + 1]);
    s += l;
  }
  return { cut, long };
};
export const longer = (line: number[], from: number, to: number): number[] => {
  const n = line.length,
    end = (x: number, y: number, bx: number, by: number, more: number) => {
      const l = Math.hypot(x - bx, y - by) || 1;
      return [x + ((x - bx) / l) * more, y + ((y - by) / l) * more];
    };
  return [
    ...end(line[0], line[1], line[2], line[3], from),
    ...line.slice(2, n - 2),
    ...end(line[n - 2], line[n - 1], line[n - 4], line[n - 3], to),
  ];
};
export interface Kerb {
  off: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
}
const indexed = (ways: number[][], cell: number) => {
  const grid = new Map<string, number[][]>();
  for (const [, , f, back, wide, , rank, , , ...at] of ways)
    if (rank >= 0)
      for (let k = 2; k < at.length; k += 2) {
        const one = [at[k - 2], at[k - 1], at[k], at[k + 1], ((f + back) * wide) / 2],
          low = [0, 1].map((q) => Math.floor((Math.min(one[q], one[q + 2]) - 12) / cell)),
          high = [0, 1].map((q) => Math.floor((Math.max(one[q], one[q + 2]) + 12) / cell));
        for (let i = low[0]; i <= high[0]; i += 1)
          for (let j = low[1]; j <= high[1]; j += 1) {
            const c = `${i},${j}`,
              had = grid.get(c);
            if (had) had.push(one);
            else grid.set(c, [one]);
          }
      }
  return (x: number, y: number): Kerb | null => {
    let least = Infinity,
      from: number[] | null = null;
    for (const one of grid.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`) ?? []) {
      const [ax, ay, bx, by, half] = one,
        ex = bx - ax,
        ey = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))),
        off = Math.hypot(ax + ex * t - x, ay + ey * t - y) - half;
      if (off < least) {
        least = off;
        from = one;
      }
    }
    if (!from) return null;
    const [ax, ay, bx, by] = from,
      ex = bx - ax,
      ey = by - ay,
      l = Math.hypot(ex, ey) || 1,
      t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (l * l))),
      ox = ax + ex * t - x,
      oy = ay + ey * t - y,
      far = Math.hypot(ox, oy) || 1;
    return { off: least, dx: ex / l, dy: ey / l, nx: ox / far, ny: oy / far };
  };
};
const lookups = new WeakMap<number[][], Map<number, ReturnType<typeof indexed>>>();
export const kerbs = (ways: number[][], cell = 32) => {
  const cells = lookups.get(ways) ?? new Map<number, ReturnType<typeof indexed>>(),
    made = cells.get(cell) ?? indexed(ways, cell);
  lookups.set(ways, cells.set(cell, made));
  return made;
};
export const roadway = (ways: number[][], cell = 32) => {
  const near = kerbs(ways, cell);
  return (x: number, y: number, room: number): boolean => (near(x, y)?.off ?? Infinity) < room;
};
export const along = (
  at: ArrayLike<number>,
  far: ArrayLike<number>,
  s: number,
): [x: number, y: number, dx: number, dy: number] => {
  let k = 1;
  while (k < far.length - 1 && far[k] < s) k += 1;
  const l = far[k] - far[k - 1] || 1,
    dx = (at[k * 2] - at[k * 2 - 2]) / l,
    dy = (at[k * 2 + 1] - at[k * 2 - 1]) / l,
    t = Math.max(0, Math.min(l, s - far[k - 1]));
  return [at[k * 2 - 2] + dx * t, at[k * 2 - 1] + dy * t, dx, dy];
};
