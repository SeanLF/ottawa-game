import { SOLAR } from "../cities/city.ts";
import { hashText } from "../core/chance.ts";
import type { Post, Topped } from "../core/room.ts";
import type { Span } from "../core/solid.ts";
import type { Kind } from "../design/item-kind.ts";
import type { Model } from "./models.ts";
export type { Model } from "./models.ts";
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
export const modelSpan = (size: Size, base: number, bounds: { min: { y: number }; max: { y: number } }): Span => {
  const [, tall] = spread(size);
  return { bottom: base + bounds.min.y * tall, top: base + bounds.max.y * tall };
};
export const FARTHEST = 700;
const nearOf = (radius: number): number => 30 + radius * 32;
const seeOf = (radius: number): number => Math.min(FARTHEST, 80 + radius * 160);
export const levelAt = (away: number, radius: number): Level | null =>
  away < 10 + radius * 8 ? "close" : away < nearOf(radius) ? "near" : away < seeOf(radius) ? "far" : null;
const AGED = "hill_";
export const here = (row: Row, dream: boolean, old = false): boolean =>
  (row.world === "both" || (row.world === SOLAR) === dream) && (!old || row.model.startsWith(AGED));
export const postsOf = (row: Row, model: Pick<Model, "wide" | "long" | "solid">): Post[] => {
  const [wide, , deep] = spread(row.size);
  if (model.solid) {
    const c = Math.cos(row.turn),
      s = Math.sin(row.turn);
    return model.solid.map(([out, side, r]) => ({
      x: row.x + c * out * deep - s * side * wide,
      y: row.y + s * out * deep + c * side * wide,
      r: r * Math.max(wide, deep),
    }));
  }
  if (model.wide) return [{ x: row.x, y: row.y, r: model.wide * Math.max(wide, deep) }];
  if (!model.long) return [];
  const long = model.long[0] * wide,
    r = (model.long[1] * deep) / 2,
    n = Math.max(1, Math.ceil((long - 2 * r) / (r + 0.25)));
  return Array.from({ length: n + 1 }, (_, k) => {
    const u = (k / n - 0.5) * (long - 2 * r);
    return { x: row.x - Math.sin(row.turn) * u, y: row.y + Math.cos(row.turn) * u, r };
  });
};
export interface PostBounds {
  min: { y: number };
  max: { y: number };
  shape?: string;
}
export interface PostState {
  row: Row;
  model: Pick<Model, "wide" | "long" | "solid"> | null;
  base: number | null;
  bounds: PostBounds | null;
}
export interface PostCache {
  key: string;
  posts: Topped<Post>[];
}
export const blockPosts = ({ row, model, base, bounds }: PostState): Topped<Post>[] => {
  if (!model || base === null) return [];
  const span = modelSpan(row.size, base, bounds ?? { min: { y: 0 }, max: { y: 1 } });
  return postsOf(row, model).map((post) => ({ ...post, z: base, span }));
};
const boundsKey = (bounds: PostBounds | null): string =>
  bounds ? `${bounds.shape ?? ""}:${bounds.min.y}:${bounds.max.y}` : "data";
export const postKey = (
  row: Row,
  wears: string | null,
  level: Level | null,
  bounds: PostBounds | null,
  base: number | null,
): string =>
  [
    row.id,
    row.model,
    row.x,
    row.y,
    row.turn,
    ...spread(row.size),
    row.world,
    wears ?? "",
    level ?? "",
    boundsKey(bounds),
    base ?? "",
  ].join("|");
export const postsFor = (had: PostCache | null, key: string, state: PostState): PostCache =>
  had?.key === key ? had : { key, posts: blockPosts(state) };
type Foot = [out: number, side: number, r: number];
export const placedKind = (name: string, model: Model, radius: number): Kind & { solid: Foot[] } => ({
  name,
  city: 0,
  looks: [{ parts: [[name]] }],
  near: Math.min(nearOf(radius), FARTHEST),
  see: seeOf(radius),
  solid: postsOf({ id: name, model: name, x: 0, y: 0, turn: 0, size: 1, world: "both" }, model).map(({ x, y, r }) => [
    x,
    y,
    r,
  ]),
});
export const dressed = (row: Row, { cold }: Model, month: number, snow: number): string | null => {
  if (!cold || (cold.months && !cold.months.includes(month)) || snow < (cold.snow ?? 0)) return row.model;
  return cold.as[Math.floor((hashText(row.id) / 4294967296) * cold.as.length)];
};
