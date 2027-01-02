import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { type SolidSegment, segmentPost, segmentSolid } from "../../../base/core/solid-volume.ts";
import { ALWAYS, foundation, PANEL, type Part } from "./part-layout.ts";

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
type Rail = { solid: SolidSegment; grade?: number; live?: () => boolean };
export const barrier = () => {
  const cells = new Map<number, Rail[]>(),
    slot = (v: number) => Math.floor(v / GRID),
    key = (i: number, j: number) => (i + 32768) * 65536 + j + 32768;
  const over = (x0: number, y0: number, x1: number, y1: number): number[] => {
    const out: number[] = [];
    for (let i = slot(x0); i <= slot(x1); i += 1) for (let j = slot(y0); j <= slot(y1); j += 1) out.push(key(i, j));
    return out;
  };
  const keep = (rail: Rail): void => {
    const {
      from: [ax, ay],
      to: [bx, by],
    } = rail.solid.footprint;
    for (const c of over(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by))) {
      const had = cells.get(c);
      if (had) had.push(rail);
      else cells.set(c, [rail]);
    }
  };
  return {
    add: (at: readonly Point[], tall: number): void => {
      for (let k = 1; k < at.length; k += 1)
        keep({ solid: segmentSolid(at[k - 1], at[k], THIN, { bottom: -Infinity, top: tall }) });
    },
    addPanel: (
      part: Part,
      ground: (x: number, y: number) => number,
      bounds: { lowest: number; highest: number },
      live: () => boolean,
    ): void => {
      const { base, rise } = foundation(part, ground),
        long = part.long * part.size * (part.ends ? PANEL : GATE),
        dx = (Math.cos(part.turn) * long) / 2,
        dy = (Math.sin(part.turn) * long) / 2,
        size = (part.tall ?? 1) * part.size,
        foot = base + part.up - rise / 2;
      keep({
        solid: segmentSolid([part.x - dx, part.y - dy], [part.x + dx, part.y + dy], THIN, {
          bottom: foot + bounds.lowest * size,
          top: foot + bounds.highest * size,
        }),
        grade: rise / (long || 1),
        live,
      });
    },
    posts: (x: number, y: number, room: number): Topped<Post>[] => {
      const out: Topped<Post>[] = [];
      for (const { solid, grade, live } of new Set(
        over(x - room, y - room, x + room, y + room).flatMap((c) => cells.get(c) ?? []),
      )) {
        if (live && !live()) continue;
        const p = segmentPost(solid, x, y, room);
        if (!p) continue;
        const { x: px, y: py, r, line } = p;
        if (grade === undefined) out.push({ x: px, y: py, r, line, fence: true, tall: solid.top });
        else {
          const [ax, ay] = solid.footprint.from,
            rise = Math.hypot(px - ax, py - ay) * grade;
          out.push({
            x: px,
            y: py,
            r,
            line,
            fence: true,
            span: { bottom: solid.bottom + rise, top: solid.top + rise },
          });
        }
      }
      return out;
    },
  };
};

type Barrier = ReturnType<typeof barrier>;
export const panelBarrier = (
  parts: readonly Part[],
  ground: (x: number, y: number) => number,
  bounds: (shape: string) => { min: { y: number }; max: { y: number } } | null,
  visible: (p: Part) => boolean,
): Barrier => {
  const wall = barrier();
  for (const p of parts) {
    if (!p.ends && !p.shape.startsWith("gate")) continue;
    const box = bounds(p.shape);
    if (box) wall.addPanel(p, ground, { lowest: box.min.y, highest: box.max.y }, () => visible(p));
  }
  return wall;
};

export const fencePosts = (
  near: (key: string) => readonly (Barrier | undefined)[],
  x: number,
  y: number,
  room: number,
): Topped<Post>[] => {
  const out: Topped<Post>[] = [];
  for (let i = Math.floor((x - room) / CELL); i <= Math.floor((x + room) / CELL); i += 1)
    for (let j = Math.floor((y - room) / CELL); j <= Math.floor((y + room) / CELL); j += 1)
      for (const wall of near(`${i},${j}`)) if (wall) out.push(...wall.posts(x, y, room));
  return out;
};
