export type World = "today" | "solarpunk" | "both";
export type Size = number | [number, number, number];
export interface Row { id: string; model: string; x: number; y: number; turn: number; size: Size; world: World }
export interface Model { parts: unknown[][]; sizes: Record<Level, number>; wide?: number; long?: number[]; wet?: boolean }
export type Level = "close" | "near" | "far";
export interface Post { x: number; y: number; r: number }
export const LEVELS: Level[] = ["close", "near", "far"];
export const spread = (size: Size): [number, number, number] => (typeof size === "number" ? [size, size, size] : size);
export const reach = (radius: number): [number, number, number] => [10 + radius * 12, 30 + radius * 40, Math.min(700, 80 + radius * 160)];
export const levelAt = (away: number, radius: number): Level | null => LEVELS[reach(radius).findIndex((to) => away < to)] ?? null;
export const here = (row: Row, dream: boolean): boolean => row.world === "both" || (row.world === "solarpunk") === dream;
export const postsOf = (row: Row, model: Model): Post[] => {
  const [wide, , deep] = spread(row.size);
  if (model.wide) return [{ x: row.x, y: row.y, r: model.wide * Math.max(wide, deep) }];
  if (!model.long) return [];
  const long = model.long[0] * wide, r = (model.long[1] * deep) / 2, n = Math.max(1, Math.ceil((long - 2 * r) / (r + 0.25)));
  return Array.from({ length: n + 1 }, (_, k) => { const u = (k / n - 0.5) * (long - 2 * r); return { x: row.x + Math.cos(row.turn) * u, y: row.y + Math.sin(row.turn) * u, r }; });
};
