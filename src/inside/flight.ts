import { type Field, field } from "../games/zombies/field.ts";
import type { Point, Segment } from "./plan.ts";

/** Half a metre: a doorway is two to four squares wide. */
export const CELL = 0.5;
const SAMPLE = 2,
  REACH = 40,
  LATTICE = 2,
  LEAST = 0.3,
  SLICE = 60,
  THICK = 0.12;
/** One floor of a house, as somebody who runs knows it. */
export interface Floor {
  ground: (x: number, y: number) => boolean;
  walls: readonly Segment[];
  posts: (x: number, y: number) => Iterable<{ x: number; y: number; r: number }>;
}
/** A way out: the last place in the room, where nobody sees him any more, and how much higher that is. */
export interface Exit {
  at: Point;
  out: Point;
  rise: number;
}
export interface Way extends Exit {
  field: Field;
  open: (x: number, y: number) => boolean;
}
export interface Map {
  x: number;
  y: number;
  ways: readonly Way[];
  open: (x: number, y: number) => boolean;
}

/** Finds out what is open round a place, a little at a time, and then the ways to every exit. */
export function* mapped(
  x: number,
  y: number,
  { ground, walls, posts }: Floor,
  exits: readonly Exit[],
  reach = REACH,
): Generator<"more", Map> {
  const wide = Math.ceil((reach * 2) / CELL / SAMPLE) * SAMPLE,
    x0 = Math.floor(x) - (wide * CELL) / 2,
    y0 = Math.floor(y) - (wide * CELL) / 2,
    free = new Uint8Array(wide * wide);
  const cell = (px: number, py: number): number => {
    const i = Math.floor((px - x0) / CELL),
      j = Math.floor((py - y0) / CELL);
    return i >= 0 && j >= 0 && i < wide && j < wide ? j * wide + i : -1;
  };
  const shuts = (px: number, py: number): void => {
    const k = cell(px, py);
    if (k >= 0) free[k] = 0;
  };
  for (let j = 0, n = 0; j < wide; j += SAMPLE)
    for (let i = 0; i < wide; i += SAMPLE) {
      if (ground(x0 + (i + SAMPLE / 2) * CELL, y0 + (j + SAMPLE / 2) * CELL))
        for (let b = 0; b < SAMPLE; b += 1) for (let a = 0; a < SAMPLE; a += 1) free[(j + b) * wide + i + a] = 1;
      n += 1;
      if (n % SLICE === 0) yield "more";
    }
  for (const [ax, ay, bx, by] of walls) {
    if (
      Math.max(ax, bx) < x0 ||
      Math.max(ay, by) < y0 ||
      Math.min(ax, bx) > x0 + wide * CELL ||
      Math.min(ay, by) > y0 + wide * CELL
    )
      continue;
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (CELL / 2)) || 1;
    for (let k = 0; k <= steps; k += 1) shuts(ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps);
  }
  yield "more";
  for (let py = y0; py < y0 + wide * CELL; py += LATTICE) {
    for (let px = x0; px < x0 + wide * CELL; px += LATTICE)
      for (const p of posts(px + LATTICE / 2, py + LATTICE / 2)) {
        if (p.r < LEAST) continue;
        const r = p.r - THICK;
        for (let b = -r; b <= r; b += CELL)
          for (let a = -r; a <= r; a += CELL) if (Math.hypot(a, b) <= r) shuts(p.x + a, p.y + b);
      }
    yield "more";
  }
  const open = (px: number, py: number): boolean => {
      const k = cell(px, py);
      return k >= 0 && free[k] === 1;
    },
    ways: Way[] = [];
  for (const e of exits) {
    if (Math.hypot(e.at[0] - x, e.at[1] - y) > reach) continue;
    ways.push({ ...e, open, field: field(open, e.at[0], e.at[1], reach * 1.5, CELL, reach * 3) });
    yield "more";
  }
  return { x, y, ways, open };
}
const PAST = 14,
  FARTHEST = 70,
  LOWS = 0.3,
  BESIDE = 1.5;
/** The nearest way out for somebody; one that leads past the one with the weapon counts as farther. Null when none leads out from there. */
export const nearest = (
  ways: readonly Way[],
  who: { x: number; y: number },
  him: { x: number; y: number },
): { way: Way; far: number } | null => {
  let best: { way: Way; far: number } | null = null,
    least = FARTHEST;
  for (const way of ways) {
    const far = way.field.far(who.x, who.y),
      costs = far + (way.field.far(him.x, him.y) < far ? PAST : 0);
    if (costs < least) {
      least = costs;
      best = { way, far };
    }
  }
  return best;
};
/** Whoever works there goes down behind his counter, children run, and of the others some duck. Without a way out everybody ducks. */
export const reacts = ({
  staff,
  child,
  leaves,
  own,
}: {
  staff: boolean;
  child: boolean;
  leaves: boolean;
  own: number;
}): "runs" | "ducks" => (staff || !leaves || (!child && (own * 0.618) % 1 < LOWS) ? "ducks" : "runs");
/** The open place nearest to somebody who sits at a table or stands among the shelves. */
export const steps = (open: Map["open"], { x, y }: { x: number; y: number }): Point | null => {
  if (open(x, y)) return [x, y];
  for (let r = CELL; r <= BESIDE; r += CELL)
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r;
      if (open(px, py)) return [px, py];
    }
  return null;
};
/** Where to go next on a way out, as a direction. Whoever stands on a closed square, at a table or against a corner, gets off it first. */
export const heads = ({ field, open }: Pick<Way, "field" | "open">, x: number, y: number): number | null => {
  const spot = open(x, y) ? null : steps(open, { x, y });
  return spot ? Math.atan2(spot[1] - y, spot[0] - x) : field.way(x, y);
};
/** Behind the nearest piece of furniture, seen from the one with the weapon. */
export const cover = (
  posts: Iterable<{ x: number; y: number; r: number }>,
  open: Map["open"],
  who: { x: number; y: number },
  him: { x: number; y: number },
  most = 3,
): Point | null => {
  let best: Point | null = null,
    least = most;
  for (const p of posts) {
    const far = Math.hypot(p.x - him.x, p.y - him.y),
      off = p.r + CELL * 0.8;
    if (p.r < LEAST || far < 1) continue;
    const spot: Point = [p.x + ((p.x - him.x) / far) * off, p.y + ((p.y - him.y) / far) * off],
      away = Math.hypot(spot[0] - who.x, spot[1] - who.y);
    if (away < least && open(...spot)) {
      least = away;
      best = spot;
    }
  }
  return best;
};
