import { z } from "zod";
import raw from "./gamepad-keyboard-layout.json" with { type: "json" };

const half = z.array(z.tuple([z.string().min(1), z.number().positive()])).min(1);
const rows = z.array(z.strictObject({ left: half, right: half, from: z.number().min(0) })).parse(raw);
export type Side = "left" | "right";
export interface Key {
  name: string;
  x: number;
  wide: number;
}
export interface Spot {
  row: number;
  at: number;
}
export type Way = readonly [x: -1 | 0 | 1, y: -1 | 0 | 1];

const lay = (keys: z.infer<typeof half>, from: number) =>
  keys.map(([name, wide], n): Key => ({ name, wide, x: from + keys.slice(0, n).reduce((sum, k) => sum + k[1], 0) }));
const end = (keys: Key[]) => {
  const k = keys[keys.length - 1];
  return k.x + k.wide;
};
export const board = rows.map((r) => {
  const left = lay(r.left, r.from);
  return { left, right: lay(r.right, end(left)) };
});
export const wide = Math.max(...board.map((r) => end(r.right)));
export const keyAt = (side: Side, { row, at }: Spot) => board[row][side][at];
export const spotOf = (side: Side, name: string): Spot => {
  const row = board.findIndex((r) => r[side].some((k) => k.name === name));
  if (row < 0) throw new Error(`no key ${name} on the ${side}`);
  return { row, at: board[row][side].findIndex((k) => k.name === name) };
};

export const step = (side: Side, from: Spot, [x, y]: Way): Spot => {
  const row = from.row - y,
    turn = y !== 0 && row >= 0 && row < board.length;
  const { x: left, wide: w } = keyAt(side, from),
    centre = left + w / 2;
  const off = (k: Key) => Math.max(k.x - centre, centre - k.x - k.wide, 0);
  const keys = board[turn ? row : from.row][side],
    near = Math.min(...keys.map(off));
  const at = !turn
    ? from.at
    : y < 0
      ? keys.findLastIndex((k) => off(k) === near)
      : keys.findIndex((k) => off(k) === near);
  return { row: turn ? row : from.row, at: Math.max(0, Math.min(keys.length - 1, at + x)) };
};

const ENGAGE = 0.6,
  RELEASE = 0.4,
  WAIT = 0.4,
  AGAIN = 0.1,
  DIAGONAL = 0.5,
  TO_DIAGONAL = 0.75,
  TO_STRAIGHT = 0.25;
export interface Push {
  ready: boolean;
  way: Way | null;
  next: number;
}
export const rest: Push = { ready: false, way: null, next: 0 };
const sign = (v: number) => Math.sign(v) as -1 | 0 | 1;
const aim = (x: number, y: number, diagonal: boolean): Way =>
  diagonal ? [sign(x), sign(y)] : Math.abs(y) >= Math.abs(x) ? [0, sign(y)] : [sign(x), 0];
export const push = (was: Push, [x, y]: readonly [number, number], dt: number): [Push, Way | null] => {
  const far = Math.hypot(x, y),
    [low, high] = [Math.abs(x), Math.abs(y)].sort((a, b) => a - b),
    slant = high ? low / high : 0;
  if (!was.ready && far >= RELEASE) return [was, null];
  const start = (way: Way): [Push, Way] => [{ ready: true, way, next: WAIT }, way];
  if (was.way) {
    const [u, v] = was.way,
      leans = u !== 0 && v !== 0;
    if ((x * u + y * v) / Math.hypot(u, v) >= RELEASE) {
      if (leans ? slant < TO_STRAIGHT : slant >= TO_DIAGONAL) return start(aim(x, y, !leans));
      const next = was.next - dt;
      return next > 1e-9 ? [{ ...was, next }, null] : [{ ...was, next: Math.max(next + AGAIN, 0) }, was.way];
    }
  }
  return far >= ENGAGE ? start(aim(x, y, slant >= DIAGONAL)) : [{ ...rest, ready: true }, null];
};
