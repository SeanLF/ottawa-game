import type { Part, Stand } from "./parts.ts";
import { PANEL } from "./parts.ts";
import type { Group } from "./stage.ts";

type Point = readonly [x: number, y: number];
/** Something in the streets that can be knocked over: where it touches the ground, and a fence its two ends. */
export interface Thing { name: string; x: number; y: number; cell: string; spots: readonly { x: number; y: number; r: number }[]; span?: readonly [Point, Point]; of: Pick<Group, "city" | "months" | "old"> }
/** One drawn part of it, taken out of its group. */
export interface Taken { shape: string; place: Float32Array; tone: Float32Array; back: () => void }
const SAME = 0.004, AWAY = 1e7;
/** The two ends of a piece of fence on the map. */
export const spanOf = ({ x, y, turn, long }: Pick<Part, "x" | "y" | "turn" | "long">): readonly [Point, Point] => { const dx = Math.cos(turn) * long * PANEL / 2, dy = Math.sin(turn) * long * PANEL / 2; return [[x - dx, y - dy], [x + dx, y + dy]]; };
/** The spot of it that is nearest to a place, and how thick it is there. */
export const nearestOf = ({ spots, span }: Pick<Thing, "spots" | "span">, x: number, y: number): { x: number; y: number; r: number } => {
  if (span) { const [[ax, ay], [bx, by]] = span, ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); return { x: ax + ux * t, y: ay + uy * t, r: 0.06 }; }
  return spots.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) - b.r < Math.hypot(a.x - x, a.y - y) - a.r ? b : a));
};
/** Takes the parts out of the groups that draw them: they are moved so far off that nothing shows them or sits on them, and `back` puts each where it was. */
export const takenOut = (parts: readonly Part[], groups: readonly Group[]): Taken[] => {
  const out: Taken[] = [];
  for (const p of parts) for (const g of groups) {
    if (g.shape !== p.shape || g.city !== p.city) continue;
    for (let k = 0; k < g.count; k += 1) {
      const at = k * 16;
      if (Math.abs(g.places[at + 12] - p.x) > SAME || Math.abs(g.places[at + 14] + p.y) > SAME) continue;
      const place = g.places.slice(at, at + 16);
      if (out.some((o) => o.shape === p.shape && o.place.every((v, n) => v === place[n]))) continue;
      g.places[at + 12] = AWAY;
      out.push({ shape: p.shape, place, tone: g.tones.slice(k * 4, k * 4 + 4), back: () => { g.places.set(place, at); } });
    }
  }
  return out;
};
/** What no longer stands: posts by their place, fences by the part that is gone. */
/** How far the way to a door goes, and half its width; how far only a terrace makes room. */
export const WAY = 3.4, BESIDE = 0.45, STEP = 1;
/** Whether it stands in the way to a door, `out` being the way out of it: a terrace table anywhere on it, a bench or a lamp only right before the door. A fence stays. */
export const inTheWay = ({ name, spots, span }: Pick<Thing, "name" | "spots" | "span">, [x, y]: Point, [ox, oy]: Point): boolean => !span && spots.some((s) => { const dx = s.x - x, dy = s.y - y, out = dx * ox + dy * oy; return out > 0 && out < (name.startsWith("patio") ? WAY : STEP) && Math.abs(dx * oy - dy * ox) < BESIDE + s.r; });
export const absent = () => {
  const posts = new Set<number>(), gaps = new Set<readonly [Point, Point]>(), key = (x: number, y: number): number => Math.round(x * 50) * 1e7 + Math.round(y * 50);
  const spots = ({ spots, span }: Thing): void => { if (span) gaps.add(span); else for (const s of spots) posts.add(key(s.x, s.y)); };
  return {
    add: spots,
    drop: ({ spots, span }: Thing): void => { if (span) gaps.delete(span); else for (const s of spots) posts.delete(key(s.x, s.y)); },
    post: ({ x, y }: Pick<Stand, "x" | "y">): boolean => posts.size > 0 && posts.has(key(x, y)),
    /** Whether this spot of a fence lies in a part that is down. */
    fence: (x: number, y: number): boolean => { for (const [[ax, ay], [bx, by]] of gaps) { const ux = bx - ax, uy = by - ay, long = Math.hypot(ux, uy) || 1, along = ((x - ax) * ux + (y - ay) * uy) / long; if (along > -0.05 && along < long + 0.05 && Math.abs((x - ax) * uy - (y - ay) * ux) / long < 0.15) return true; } return false; },
  };
};
