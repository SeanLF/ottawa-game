import { SOLAR } from "../cities/city.ts";
export type World = "today" | "solarpunk" | "both";
export type Size = number | [number, number, number];
export interface Row {
  id: string;
  model: string;
  x: number;
  y: number;
  turn: number;
  size: Size;
  world: World;
}
export interface Model {
  parts?: unknown[][];
  made?: boolean;
  sizes: Record<Level, number>;
  wide?: number;
  long?: number[];
  wet?: boolean;
  cold?: Cold;
  hearth?: [Heat, x: number, up: number, z: number, size: number][];
}
export type Heat = "fire" | "steam" | "smoke" | "lamp";
/** What a thing turns into in some months, or when at least so much snow lies; null is put away. The row's own name decides which one it gets. */
export interface Cold {
  months?: number[];
  snow?: number;
  as: (string | null)[];
}
export interface Folded {
  models: string[];
  roofs: Record<string, number[][]>;
}
/** The things on the big roofs are stored per roof, without the words every row repeats. */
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
export interface Post {
  x: number;
  y: number;
  r: number;
}
export const LEVELS: Level[] = ["close", "near", "far"];
export const spread = (size: Size): [number, number, number] => (typeof size === "number" ? [size, size, size] : size);
/** Beyond this nothing placed is drawn, however large it is. */
export const FARTHEST = 700;
export const levelAt = (away: number, radius: number): Level | null =>
  away < 10 + radius * 8
    ? "close"
    : away < 30 + radius * 32
      ? "near"
      : away < Math.min(FARTHEST, 80 + radius * 160)
        ? "far"
        : null;
/** The walls and iron fences round Parliament stand since the 1870s, the rest of what is placed is younger. */
const AGED = "hill_";
export const here = (row: Row, dream: boolean, old = false): boolean =>
  (row.world === "both" || (row.world === SOLAR) === dream) && (!old || row.model.startsWith(AGED));
export const postsOf = (row: Row, model: Model): Post[] => {
  const [wide, , deep] = spread(row.size);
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
const lot = (id: string): number => {
  let h = 2166136261;
  for (let k = 0; k < id.length; k += 1) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** The model a row shows this month under this much snow; null when it is put away. */
export const dressed = (row: Row, { cold }: Model, month: number, snow: number): string | null => {
  if (!cold || (cold.months && !cold.months.includes(month)) || snow < (cold.snow ?? 0)) return row.model;
  return cold.as[Math.floor(lot(row.id) * cold.as.length)];
};
