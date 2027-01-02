import type { Room } from "./plan.ts";
import styles from "./styles.json" with { type: "json" };
import type { Tint } from "./triangle-buffer.ts";

interface Front {
  frame: Tint;
  post: number;
  every: number;
  base: number;
  deep: number;
  fascia: Tint | null;
  strip: Tint | null;
  awning?: Tint;
}
interface Row {
  fronts: string[];
  floors: ["wood" | "tile", Tint][];
  walls: Tint[];
  backs: Tint[];
  light: Tint;
}
export interface Hall {
  garden: boolean;
  sun: number;
  stone: Tint;
  dark: Tint;
  floor: Tint;
  wall: Tint;
  border: Tint;
  wood: Tint;
  rail: Tint;
  lamp: Tint;
  base: number;
  paints: string[][];
}
export interface Style {
  hall: Hall;
  fronts: Record<string, Front>;
  rows: Record<string, Row>;
}
export interface Look {
  front: Front;
  floor: ["wood" | "tile", Tint];
  wall: Tint;
  back: Tint;
  light: Tint;
}
export type City = keyof typeof styles;

const number = (r: Room): number => {
  let h = 11;
  for (const c of `${r.name}${Math.round(r.at[0])}`) h = (h * 33 + (c.codePointAt(0) ?? 0)) % 99991;
  return h;
};
export const styleOf = (city: City): Style => styles[city] as unknown as Style;
export const lookOf = ({ rows, fronts }: Style, r: Room): Look => {
  const row = rows[r.group] ?? rows.other,
    n = number(r),
    pick = <T>(l: T[], by: number): T => l[Math.floor(n / by) % l.length];
  return {
    front: fronts[pick(row.fronts, 1)],
    floor: pick(row.floors, 7),
    wall: pick(row.walls, 13),
    back: pick(row.backs, 29),
    light: row.light,
  };
};
