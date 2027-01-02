import { nearestIn, type Outlined } from "../../../base/core/outline-collision.ts";
import { nearestPoint } from "../../../base/core/solid-volume.ts";
import type { Kind } from "../../../base/design/item-kind.ts";
import type { Group } from "./instanced-items.ts";
import type { Item } from "./item-meshes.ts";
import type { Part } from "./part-layout.ts";
import { PANEL, POOL } from "./part-layout.ts";
import { standing } from "./random-picks.ts";
import type { Row } from "./shape-catalogue.ts";

type Point = readonly [x: number, y: number];
export interface Thing {
  name: string;
  x: number;
  y: number;
  cell: string;
  outline?: Outlined;
  r?: number;
  span?: readonly [Point, Point];
  of: Pick<Group, "city" | "months" | "old">;
}
export interface Taken {
  shape: string;
  place: Float32Array;
  tone: Float32Array;
  back: () => void;
}
const BARE = -1,
  THIN = 0.06,
  BROAD = 1.2;
export const broad = ({ outline }: Pick<Thing, "outline">): boolean => (outline?.reach ?? 0) > BROAD;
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
  outline: (item: Item) => Outlined | null,
): Thing[] => [
  ...rows.flatMap((row): Thing[] => {
    const [item] = standing(kinds, [row]).items,
      own = outline(item);
    return own ? [{ name: kinds[row[0]].name, x: row[1], y: row[2], cell, outline: own, of: item }] : [];
  }),
  ...parts.filter((p) => p.ends).map((p): Thing => ({ name: p.shape, x: p.x, y: p.y, cell, span: spanOf(p), of: p })),
];
export const nearestOf = (
  { x: ox, y: oy, r = THIN, outline, span }: Pick<Thing, "x" | "y" | "r" | "outline" | "span">,
  x: number,
  y: number,
): { x: number; y: number; r: number } => {
  if (span) {
    const [a, b] = nearestPoint(span[0], span[1], x, y);
    return { x: a, y: b, r: THIN };
  }
  return outline ? nearestIn(outline, x, y) : { x: ox, y: oy, r };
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
export const inTheWay = (thing: Omit<Thing, "cell" | "of">, [x, y]: Point, [ox, oy]: Point): boolean => {
  if (thing.span) return false;
  const far = thing.name.startsWith("patio") ? WAY : STEP,
    many = Math.ceil(far / BESIDE);
  return Array.from({ length: many + 1 }, (_, k) => (k / many) * far).some((out) => {
    const px = x + ox * out,
      py = y + oy * out,
      met = nearestOf(thing, px, py),
      ahead = (met.x - x) * ox + (met.y - y) * oy;
    return ahead > 0 && ahead < far && Math.hypot(met.x - px, met.y - py) < BESIDE + met.r;
  });
};
export const absent = () => {
  const posts = new Set<number>(),
    gaps = new Set<readonly [Point, Point]>(),
    key = (x: number, y: number): number => Math.round(x * 50) * 1e7 + Math.round(y * 50);
  return {
    add: ({ x, y, span }: Pick<Thing, "x" | "y" | "span">): void => {
      if (span) gaps.add(span);
      else posts.add(key(x, y));
    },
    drop: ({ x, y, span }: Pick<Thing, "x" | "y" | "span">): void => {
      if (span) gaps.delete(span);
      else posts.delete(key(x, y));
    },
    post: ({ x, y }: { x: number; y: number }): boolean => posts.size > 0 && posts.has(key(x, y)),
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
