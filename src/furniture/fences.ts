import { ALWAYS, PANEL, type Part } from "./parts.ts";

export type Line = [shape: number, tall: number, seed: number, ...cm: number[]];
export interface Fences {
  names: string[];
  rows: Record<string, Line[]>;
}
type Point = [x: number, y: number];
const CELL = 128,
  GATE = 1.2,
  LOTS = 9973,
  REACH = 190,
  NEAR = 26,
  GRID = 8,
  THIN = 0.12,
  TODAY = 1;
export const run = (line: Line, i: number, j: number): Point[] => {
  const out: Point[] = [];
  for (let k = 3, x = i * CELL * 100, y = j * CELL * 100; k + 1 < line.length; k += 2) {
    x += line[k];
    y += line[k + 1];
    out.push([x / 100, y / 100]);
  }
  return out;
};
/** The parts of a fence that stay where `gone` holds for some others. A piece goes when both its ends and its middle do. */
export const without = (line: Line, i: number, j: number, gone: (x: number, y: number) => boolean): Line[] => {
  const [shape, tall, seed] = line,
    at: Point[] = [],
    out: Line[] = [],
    x0 = i * CELL * 100,
    y0 = j * CELL * 100;
  for (let k = 3, x = x0, y = y0; k + 1 < line.length; k += 2) {
    x += line[k];
    y += line[k + 1];
    at.push([x, y]);
  }
  let now: Point[] = [];
  const end = (): void => {
    if (now.length > 1)
      out.push([
        shape,
        tall,
        seed,
        ...now.flatMap(([x, y], k) => (k ? [x - now[k - 1][0], y - now[k - 1][1]] : [x - x0, y - y0])),
      ]);
    now = [];
  };
  for (let k = 1; k < at.length; k += 1) {
    const [a, b] = [at[k - 1], at[k]];
    if ([0.1, 0.5, 0.9].every((t) => gone((a[0] + (b[0] - a[0]) * t) / 100, (a[1] + (b[1] - a[1]) * t) / 100))) {
      end();
      continue;
    }
    if (!now.length) now.push(a);
    now.push(b);
  }
  end();
  return out;
};
const within = (v: number, c: number): number => Math.min(Math.max(v, c * CELL), (c + 1) * CELL - 0.01);
export const panels = (line: Line, i: number, j: number, names: readonly string[]): Part[] => {
  const [which, tall, seed] = line,
    at = run(line, i, j),
    wear = 0.12 + 0.5 * (seed / LOTS),
    shade = 0.86 + 0.2 * ((seed * 0.618) % 1);
  const looks = {
    shape: names[which],
    up: 0,
    tall: tall / 100,
    size: 1,
    tone: [shade, shade, shade, wear] satisfies Part["tone"],
    reach: REACH,
    near: NEAR,
    city: TODAY,
    months: ALWAYS,
  } as const;
  if (names[which].startsWith("gate")) {
    const [[ax, ay], [bx, by]] = at;
    return [
      {
        ...looks,
        x: (ax + bx) / 2,
        y: (ay + by) / 2,
        turn: Math.atan2(by - ay, bx - ax),
        long: Math.hypot(bx - ax, by - ay) / GATE,
        foot: [ax, ay],
      },
    ];
  }
  return at.slice(1).flatMap(([bx, by], k) => {
    const [ax, ay] = at[k],
      far = Math.hypot(bx - ax, by - ay),
      n = Math.max(1, Math.round(far / PANEL)),
      sx = (bx - ax) / n,
      sy = (by - ay) / n;
    return Array.from({ length: n }, (_, q): Part => {
      const x = ax + sx * (q + 0.5),
        y = ay + sy * (q + 0.5);
      return {
        ...looks,
        x,
        y,
        turn: Math.atan2(by - ay, bx - ax),
        long: far / n / PANEL,
        ends: [within(x - sx / 2, i), within(y - sy / 2, j), within(x + sx / 2, i), within(y + sy / 2, j)],
      };
    });
  });
};
export const barrier = () => {
  const cells = new Map<number, number[][]>(),
    key = (x: number, y: number) => (Math.floor(x / GRID) + 32768) * 65536 + Math.floor(y / GRID) + 32768;
  return {
    add: (at: readonly Point[]): void => {
      for (let k = 1; k < at.length; k += 1) {
        const [ax, ay] = at[k - 1],
          [bx, by] = at[k],
          far = Math.hypot(bx - ax, by - ay),
          n = Math.max(1, Math.ceil(far / GRID)),
          seen = new Set<number>();
        for (let q = 0; q <= n * 2; q += 1)
          seen.add(key(ax + ((bx - ax) * q) / (n * 2), ay + ((by - ay) * q) / (n * 2)));
        for (const c of seen) {
          const had = cells.get(c);
          if (had) had.push([ax, ay, bx, by]);
          else cells.set(c, [[ax, ay, bx, by]]);
        }
      }
    },
    posts: (x: number, y: number, room: number): { x: number; y: number; r: number; fence: true }[] => {
      const seen = new Set<number[]>(),
        out: { x: number; y: number; r: number; fence: true }[] = [];
      for (const dx of [-room, room])
        for (const dy of [-room, room]) for (const s of cells.get(key(x + dx, y + dy)) ?? []) seen.add(s);
      for (const [ax, ay, bx, by] of seen) {
        const ux = bx - ax,
          uy = by - ay,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))),
          px = ax + ux * t,
          py = ay + uy * t;
        if (Math.hypot(px - x, py - y) < room) out.push({ x: px, y: py, r: THIN, fence: true });
      }
      return out;
    },
  };
};
