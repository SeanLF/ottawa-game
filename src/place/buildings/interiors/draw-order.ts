import { z } from "zod";
import numbers from "./draw-order.json" with { type: "json" };

const far = z.number().positive(),
  row = z.object({ sight: far, close: far, half: far, story: far, climb: far }).parse(numbers);
interface Spot {
  x: number;
  y: number;
  z: number;
}
export interface Eye extends Spot {
  look: number;
}
type Turn = "seen" | "round" | "behind";
const TURNS: readonly Turn[] = ["seen", "round", "behind"],
  QUARTER = Math.PI / 2;
const placeOf = (eye: Eye, at: Spot): { turn: Turn; far: number } => {
  const dx = at.x - eye.x,
    dy = at.y - eye.y,
    flat = Math.hypot(dx, dy),
    level = Math.abs(at.z - eye.z) < row.story,
    off = Math.acos(Math.max(-1, Math.min(1, (dx * Math.cos(eye.look) + dy * Math.sin(eye.look)) / (flat || 1)))),
    far = flat + (level ? 0 : row.climb);
  if (level && (flat < row.close || (flat < row.sight && off < row.half))) return { turn: "seen", far };
  return { turn: off > QUARTER && flat >= row.close ? "behind" : "round", far };
};
const soonest = (eye: Eye, spots: readonly Spot[]): number =>
  spots.reduce((least, at) => {
    const { turn, far } = placeOf(eye, at);
    return Math.min(least, TURNS.indexOf(turn) * 1e6 + far);
  }, Infinity);
export const inOrder = <T>(
  all: readonly T[],
  spotsOf: (one: T) => readonly Spot[],
  eye: Eye,
): { seen: T[]; rest: T[] } => {
  const ranked = all.map((one) => ({ one, rank: soonest(eye, spotsOf(one)) })).sort((a, b) => a.rank - b.rank),
    from = ranked.findIndex(({ rank }) => rank >= 1e6),
    cut = from < 0 ? ranked.length : from;
  return { seen: ranked.slice(0, cut).map(({ one }) => one), rest: ranked.slice(cut).map(({ one }) => one) };
};
