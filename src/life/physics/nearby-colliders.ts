import { wallsNear } from "../../base/core/body-collision.ts";
import type { City } from "./city-physics-bridge.ts";
import { struck } from "./player-struck.ts";

const CHEST = 0.5;

export const around = <R extends string>({
  level,
  walls,
  posts,
  wet,
  splashes,
  solid,
  drowned,
  wheeled,
  pose,
  body,
  hull,
  weight,
  self,
}: Pick<City, "posts" | "wet" | "splashes" | "wheeled"> & {
  level: (x: number, y: number) => number | null;
  walls: () => Parameters<typeof wallsNear>[0];
  solid: (x: number, y: number) => unknown;
  drowned: (x: number, y: number) => unknown;
  pose: () => Parameters<typeof struck>[0] & { ride: R | null };
  body: Parameters<typeof struck<R, Record<string, unknown>>>[1];
  hull: () => Record<string, unknown> | null;
  weight: (ride: R) => number;
  self: object;
}): City => ({
  height: (x, y) => level(x, y) ?? 0,
  walls: (x, y) => wallsNear(walls(), x, y, (level(x, y) ?? 0) + CHEST),
  posts,
  wet,
  splashes,
  free: (x, y) => !solid(x, y) && !drowned(x, y),
  wheeled,
  his: () => struck(pose(), body, hull, weight, self) as ReturnType<City["his"]>,
});
