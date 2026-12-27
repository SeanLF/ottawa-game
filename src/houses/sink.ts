import looks from "../parts/looks.json" with { type: "json" };
import type { Board, Tint } from "../buildings/signboard.ts";
import type { Hole } from "./opening.ts";
import type { Face } from "./shape.ts";

type Spot = readonly [u: number, v: number, d: number];
export type Tone = readonly [r: number, g: number, b: number, look: number];
/** Where a front stands: u runs along the wall, v up from the base, d out of the wall. */
export interface Frame {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  base: number;
  long: number;
  top: number;
}
export interface Heap {
  at: number[];
  up: number[];
  tone: number[];
  wall: number[];
  index: number[];
}
/** `room` is what the glass shader wants: metres along, height over the floor, room code, seed. A code below 0 is a window upstairs, then height is its share from 0 to 1. */
export interface Glass {
  at: number[];
  up: number[];
  room: number[];
  index: number[];
}
export interface Sink {
  solid: Heap;
  glass: Glass /** What the side just drawn has cut out of the dark wall behind it: doors that stand back. */;
  cuts: Hole[] /** Where names can stand. */;
  boards: Board[];
}

const steps = (looks as { steps?: number }).steps ?? 20,
  NAMES: Record<Face["wall"]["made"], string[]> = {
    brick: ["brick"],
    stone: ["ashlar", "granite"],
    block: ["concrete"],
    boards: ["boards", "concrete"],
    plaster: ["plaster", "concrete"],
    metal: ["metal"],
    concrete: ["concrete"],
  };
const look = (names: string[]) => {
  const k = names.map((n) => looks.looks.indexOf(n)).find((n) => n >= 0);
  if (k === undefined) throw new Error(`no such wall: ${names}`);
  return k / steps;
};
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Colour of a wall or a piece of trim, and what it is made of, as the wall shader reads it. */
export const dyed = (hex: string, made: Face["wall"]["made"] | "cloth"): Tone => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [
    linear((n >> 16) / 255),
    linear(((n >> 8) & 255) / 255),
    linear((n & 255) / 255),
    look(made === "cloth" ? ["cloth"] : NAMES[made]),
  ];
};
export const dim = ([r, g, b, l]: Tone, by: number): Tone => [r * by, g * by, b * by, l];
/** Says that the windows upstairs belong to offices: their room code goes from -1 to -2. */
export const worked = (s: Sink): Sink => {
  const { room } = s.glass;
  for (let k = 2; k < room.length; k += 4) if (room[k] < 0) room[k] = -2;
  return s;
};
export const sink = (): Sink => ({
  solid: { at: [], up: [], tone: [], wall: [], index: [] },
  glass: { at: [], up: [], room: [], index: [] },
  cuts: [],
  boards: [],
});

const place = (f: Frame, [u, v, d]: Spot) =>
  [f.ax + f.dx * u + f.dy * d, f.base + v, -(f.ay + f.dy * u - f.dx * d)] as const;
const aim = (f: Frame, [u, v, d]: Spot) => [f.dx * u + f.dy * d, v, -(f.dy * u - f.dx * d)] as const;
/** Keeps the wall between u0 and u1, v0 and v1 for a name. */
export const named = (
  s: Sink,
  f: Frame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  out: number,
  tone: Tone | null,
) => {
  s.boards.push({
    ax: f.ax + f.dx * u0,
    ay: f.ay + f.dy * u0,
    bx: f.ax + f.dx * u1,
    by: f.ay + f.dy * u1,
    low: f.base + v0,
    high: f.base + v1,
    out,
    tint: tone && ([tone[0], tone[1], tone[2]] as Tint),
  });
};
const facing = (p: readonly Spot[]): Spot => {
  const [a, b, c] = p,
    x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
    l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
/** A flat piece with its corners counter-clockwise as seen from outside. */
export const flat = ({ solid: s }: Sink, f: Frame, p: readonly Spot[], tone: Tone, slope = false) => {
  const o = s.at.length / 3,
    n = aim(f, facing(p));
  for (const q of p) {
    s.at.push(...place(f, q));
    s.up.push(...n);
    s.tone.push(...tone);
    s.wall.push(q[0] + (Math.abs(n[1]) > 0.7 || slope ? 0 : q[2]), q[1], f.long, f.top);
  }
  for (let k = 2; k < p.length; k += 1) s.index.push(o, o + k - 1, o + k);
};
export const rect = (s: Sink, f: Frame, u0: number, u1: number, v0: number, v1: number, d: number, tone: Tone) => {
  if (u1 - u0 > 1e-3 && v1 - v0 > 1e-3)
    flat(
      s,
      f,
      [
        [u0, v0, d],
        [u1, v0, d],
        [u1, v1, d],
        [u0, v1, d],
      ],
      tone,
    );
};
/** A block that stands on the wall. The side towards the wall is left out. */
export const box = (
  s: Sink,
  f: Frame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  d0: number,
  d1: number,
  tone: Tone,
) => {
  rect(s, f, u0, u1, v0, v1, d1, tone);
  flat(
    s,
    f,
    [
      [u0, v1, d1],
      [u1, v1, d1],
      [u1, v1, d0],
      [u0, v1, d0],
    ],
    tone,
  );
  flat(
    s,
    f,
    [
      [u0, v0, d0],
      [u1, v0, d0],
      [u1, v0, d1],
      [u0, v0, d1],
    ],
    dim(tone, 0.6),
  );
  flat(
    s,
    f,
    [
      [u0, v0, d0],
      [u0, v0, d1],
      [u0, v1, d1],
      [u0, v1, d0],
    ],
    tone,
  );
  flat(
    s,
    f,
    [
      [u1, v0, d1],
      [u1, v0, d0],
      [u1, v1, d0],
      [u1, v1, d1],
    ],
    tone,
  );
};
/** Glass over the outline of an opening. */
export const pane = (
  { glass: g }: Sink,
  f: Frame,
  outline: readonly (readonly [number, number])[],
  d: number,
  code: number,
  seed: number,
  floor: number,
  along = 0,
) => {
  const o = g.at.length / 3,
    n = aim(f, [0, 0, 1]),
    low = Math.min(...outline.map((p) => p[1])),
    tall = Math.max(...outline.map((p) => p[1])) - low || 1;
  for (const [u, v] of outline) {
    g.at.push(...place(f, [u, v, d]));
    g.up.push(...n);
    g.room.push(u + along, code < 0 ? (v - low) / tall : v - floor, code, seed);
  }
  for (let k = 2; k < outline.length; k += 1) g.index.push(o, o + k - 1, o + k);
};
