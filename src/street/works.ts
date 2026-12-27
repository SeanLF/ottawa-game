import { z } from "zod";
import raw from "./works.json" with { type: "json" };
import routes from "./works-route.json" with { type: "json" };

const positive = z.number().positive(),
  share = z.number().min(0).max(1),
  point = z.tuple([z.number(), z.number(), z.number()]);
const names = z.enum(["garbage-truck", "dump-truck", "timber-truck", "tow-truck", "farm-tractor"]);
export type WorkModel = z.infer<typeof names>;
export const works = z
  .strictObject({
    garbage: z.strictObject({
      hours: z.tuple([z.number().min(0).max(24), z.number().min(0).max(24)]),
      most: z.int().positive(),
      retry: positive,
      rank: z.int().nonnegative(),
      laneWidth: positive,
      pace: positive,
      spacing: positive,
      dwell: z.tuple([positive, positive]),
      brake: positive,
      clearance: positive,
    }),
    models: z.record(names, z.strictObject({ share, horn: positive, lamps: z.array(point).optional() })),
    tractor: z.strictObject({ x: z.number(), y: z.number(), face: z.number(), paint: z.string() }),
    flash: z.strictObject({ seconds: positive, on: positive, reach: positive }),
    stock: z.strictObject({ tag: z.int().min(1).max(63), snow: z.string() }),
  })
  .parse(raw);
export const WORKS_LIST = "works-2";
export const workModel = (model: string): model is WorkModel => Object.hasOwn(works.models, model);
const route = z.record(z.string(), z.array(z.tuple([z.number(), z.number(), z.number(), z.number()]))).parse(routes);
const routeKeys = new Set(
  Object.values(route)
    .flat()
    .map((row) => row.join(",")),
);
export const timberWay = (at: number[]): boolean =>
  routeKeys.has([at[0], at[1], at.at(-2), at.at(-1)].join(",")) ||
  routeKeys.has([at.at(-2), at.at(-1), at[0], at[1]].join(","));
export const collectionHour = (weekday: number, hour: number): boolean =>
  weekday > 0 && weekday < 6 && hour >= works.garbage.hours[0] && hour < works.garbage.hours[1];
export const workWay = (
  model: string,
  { rank, lanes, wide, at }: { rank: number; lanes: number[]; wide: number; at: number[] },
): boolean => {
  if (model === "timber-truck") return timberWay(at);
  if (model === "garbage-truck")
    return (
      rank >= 0 &&
      rank <= works.garbage.rank &&
      wide >= works.garbage.laneWidth &&
      lanes.every((n) => n <= 1) &&
      lanes.some((n) => n > 0)
    );
  return true;
};
export const workLights = (
  model: string,
  clock: number,
  collecting: boolean,
): [number, number, number][] | undefined => {
  if (!workModel(model) || (model !== "tow-truck" && !collecting) || clock % works.flash.seconds >= works.flash.on)
    return undefined;
  return works.models[model].lamps;
};

export type Collection = { left: number; until?: never } | { left?: never; until: number };
export const collection = (
  stop: Collection,
  at: { clock: number; speed: number; clear: boolean; luck: number },
): Collection => {
  const { spacing, dwell } = works.garbage;
  if (stop.until !== undefined) return at.clock >= stop.until ? { left: spacing } : stop;
  return at.clear && stop.left <= 0 && at.speed === 0
    ? { until: at.clock + dwell[0] + (dwell[1] - dwell[0]) * at.luck }
    : stop;
};
export const collectionPace = (stop: Collection, clear: boolean): number => {
  const { pace, brake } = works.garbage;
  if (stop.until !== undefined) return 0;
  return clear ? Math.min(pace, Math.sqrt(2 * brake * Math.max(0, stop.left))) : pace;
};
