import { SOLAR } from "../../../base/city-styles/city.ts";
import type { Post } from "../../../base/core/body-collision.ts";
import { hashText } from "../../../base/core/hash-noise.ts";
import type { Kind } from "../../../base/design/item-kind.ts";
import type { Model } from "./prop-schema.ts";

export type { Model } from "./prop-schema.ts";
export type World = "today" | "solarpunk" | "both";
export type Size = number | [number, number, number];
export interface Row {
  id: string;
  model: string;
  paint?: number;
  x: number;
  y: number;
  turn: number;
  size: Size;
  world: World;
}
export interface Folded {
  models: string[];
  roofs: Record<string, number[][]>;
}
export const unfold = ({ models, roofs }: Folded): Row[] =>
  Object.entries(roofs).flatMap(([roof, list]) =>
    list.map(
      ([model, x, y, turn, size = 1], k): Row => ({
        id: `roof-${roof}-${k + 1}`,
        model: models[model],
        x,
        y,
        turn,
        size,
        world: "solarpunk",
      }),
    ),
  );
export type Level = "close" | "near" | "far";
export const LEVELS: Level[] = ["close", "near", "far"];
export const spread = (size: Size): [number, number, number] => (typeof size === "number" ? [size, size, size] : size);
export const FARTHEST = 700;
const nearOf = (radius: number): number => 30 + radius * 32;
const seeOf = (radius: number): number => Math.min(FARTHEST, 80 + radius * 160);
export const levelAt = (away: number, radius: number, share = 1): Level | null =>
  away < (10 + radius * 8) * share
    ? "close"
    : away < nearOf(radius) * share
      ? "near"
      : away < seeOf(radius)
        ? "far"
        : null;
const AGED = "hill_";
export const here = (row: Row, dream: boolean, old = false): boolean =>
  (row.world === "both" || (row.world === SOLAR) === dream) && (!old || row.model.startsWith(AGED));
export type Foot = readonly number[];
export const postsOf = ({ x, y, turn, size }: Row, feet: readonly Foot[] = []): Post[] => {
  const [wide, , deep] = spread(size),
    c = Math.cos(turn),
    s = Math.sin(turn);
  return feet.map(([out, side, r]) => ({
    x: x + c * out * deep - s * side * wide,
    y: y + s * out * deep + c * side * wide,
    r: r * Math.max(wide, deep),
  }));
};
export const placedKind = (name: string, radius: number): Kind => ({
  name,
  city: 0,
  looks: [{ parts: [[name]] }],
  near: Math.min(nearOf(radius), FARTHEST),
  see: seeOf(radius),
});
export const dressed = (row: Row, { cold }: Model, month: number, snow: number): string | null => {
  if (!cold || (cold.months && !cold.months.includes(month)) || snow < (cold.snow ?? 0)) return row.model;
  return cold.as[Math.floor((hashText(row.id) / 4294967296) * cold.as.length)];
};
