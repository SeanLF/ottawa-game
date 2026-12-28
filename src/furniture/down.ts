import { nearestPoint } from "../core/solid.ts";
import type { Kind } from "../design/item-kind.ts";
import type { Part, Stand } from "./parts.ts";
import { PANEL, POOL } from "./parts.ts";
import { standing } from "./pieces.ts";
import type { Group } from "./stage.ts";
import type { Row } from "./stock.ts";

type Point = readonly [x: number, y: number];
export interface Thing {
  name: string;
  x: number;
  y: number;
  cell: string;
  spots: readonly { x: number; y: number; r: number }[];
  span?: readonly [Point, Point];
  of: Pick<Group, "city" | "months" | "old">;
}
export interface Taken {
  shape: string;
  place: Float32Array;
  tone: Float32Array;
  back: () => void;
}
const BARE = -1;
const SAME = 0.004,
  AWAY = 1e7;
export const spanOf = ({ x, y, turn, long }: Pick<Part, "x" | "y" | "turn" | "long">): readonly [Point, Point] => {
  const dx = (Math.cos(turn) * long * PANEL) / 2,
    dy = (Math.sin(turn) * long * PANEL) / 2;
  return [
    [x - dx, y - dy],
    [x + dx, y + dy],
  ];
};
export const thingsOf = (
  cell: string,
  rows: readonly Row[],
  parts: readonly Part[],
  kinds: readonly Kind[],
): Thing[] => [
  ...rows.flatMap((row): Thing[] => {
    const { stands: spots } = standing(kinds, [row]);
    return spots.length ? [{ name: kinds[row[0]].name, x: row[1], y: row[2], cell, spots, of: spots[0] }] : [];
  }),
  ...parts
    .filter((p) => p.ends)
    .map((p): Thing => ({ name: p.shape, x: p.x, y: p.y, cell, spots: [], span: spanOf(p), of: p })),
];
export const nearestOf = (
  { spots, span }: Pick<Thing, "spots" | "span">,
  x: number,
  y: number,
): { x: number; y: number; r: number } => {
  if (span) {
    const [a, b] = nearestPoint(span[0], span[1], x, y);
    return { x: a, y: b, r: 0.06 };
  }
  return spots.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) - b.r < Math.hypot(a.x - x, a.y - y) - a.r ? b : a));
};
export const drawnIn = (parts: readonly Part[], groups: readonly Group[]): { g: Group; k: number }[] => {
  const out: { g: Group; k: number }[] = [];
  for (const p of parts)
    for (const g of groups) {
      if (g.shape !== p.shape || g.city !== p.city) continue;
      for (let k = 0; k < g.count; k += 1)
        if (
          Math.abs(g.places[k * 16 + 12] - p.x) <= SAME &&
          Math.abs(g.places[k * 16 + 14] + p.y) <= SAME &&
          !out.some((o) => o.g === g && o.k === k)
        )
          out.push({ g, k });
    }
  return out;
};
export const takenOut = (parts: readonly Part[], groups: readonly Group[]): Taken[] => {
  const out: Taken[] = [];
  for (const { g, k } of drawnIn(parts, groups)) {
    const at = k * 16,
      place = g.places.slice(at, at + 16);
    if (out.some((o) => o.shape === g.shape && o.place.every((v, n) => v === place[n]))) continue;
    g.places[at + 12] = AWAY;
    out.push({
      shape: g.shape,
      place,
      tone: g.tones.slice(k * 4, k * 4 + 4),
      back: () => {
        g.places.set(place, at);
      },
    });
  }
  return out;
};
export const bared = (parts: readonly Part[], groups: readonly Group[]): (() => void) => {
  const all = drawnIn(parts, groups).map(({ g, k }) => ({ g, k, was: g.tones[k * 4 + 3] }));
  for (const { g, k } of all) g.tones[k * 4 + 3] = g.shape === POOL ? 0 : BARE;
  return () => {
    for (const { g, k, was } of all) g.tones[k * 4 + 3] = was;
  };
};
export const WAY = 3.4;
const BESIDE = 0.45,
  STEP = 1;
export const inTheWay = (
  { name, spots, span }: Pick<Thing, "name" | "spots" | "span">,
  [x, y]: Point,
  [ox, oy]: Point,
): boolean =>
  !span &&
  spots.some((s) => {
    const dx = s.x - x,
      dy = s.y - y,
      out = dx * ox + dy * oy;
    return out > 0 && out < (name.startsWith("patio") ? WAY : STEP) && Math.abs(dx * oy - dy * ox) < BESIDE + s.r;
  });
export const absent = () => {
  const posts = new Set<number>(),
    gaps = new Set<readonly [Point, Point]>(),
    key = (x: number, y: number): number => Math.round(x * 50) * 1e7 + Math.round(y * 50);
  const spots = ({ spots, span }: Thing): void => {
    if (span) gaps.add(span);
    else for (const s of spots) posts.add(key(s.x, s.y));
  };
  return {
    add: spots,
    drop: ({ spots, span }: Thing): void => {
      if (span) gaps.delete(span);
      else for (const s of spots) posts.delete(key(s.x, s.y));
    },
    post: ({ x, y }: Pick<Stand, "x" | "y">): boolean => posts.size > 0 && posts.has(key(x, y)),
    fence: (x: number, y: number): boolean => {
      for (const [[ax, ay], [bx, by]] of gaps) {
        const ux = bx - ax,
          uy = by - ay,
          long = Math.hypot(ux, uy) || 1,
          along = ((x - ax) * ux + (y - ay) * uy) / long;
        if (along > -0.05 && along < long + 0.05 && Math.abs((x - ax) * uy - (y - ay) * ux) / long < 0.15) return true;
      }
      return false;
    },
  };
};
