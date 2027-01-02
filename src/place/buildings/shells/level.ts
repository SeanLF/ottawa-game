import { gait, leaving } from "../interiors/approach-prediction.ts";
import type { Level } from "./landmark-model.ts";

export type Table = readonly (readonly [level: Level, to: number])[];
export interface Seen {
  mid?: boolean;
  flock?: string;
  fine: boolean;
  light: number;
}
const FLOCK = 190;
const reach = ([level, to]: Table[number], { mid, flock, fine, light }: Seen): number =>
  Math.min(to, flock ? FLOCK : to, mid && level === "near" && !fine ? light : to);
const plainer = (levels: Table, { fine }: Seen): boolean => levels[0]?.[0] === "close" && levels.length > 1 && !fine;
export const levelAt = (levels: Table, far: number, how: Seen): number =>
  levels.findIndex((row) => far < reach(row, how));
export const asks = (levels: Table, now: number, how: Seen): Level =>
  levels[now === 0 && plainer(levels, how) ? 1 : now][0];
export const until = (levels: Table, level: Level, how: Seen): number => {
  const k = levels.findIndex(([own]) => own === level);
  if (k < 0) return 0;
  const to = reach(levels[k], how);
  return k === 1 && plainer(levels, how) ? Math.max(to, reach(levels[0], how)) : to;
};
export const spare = (levels: Table, level: Level, ready: (level: Level) => boolean): boolean => {
  const k = levels.findIndex(([own]) => own === level);
  return ready(level) && levels.slice(k + 1).some(([own]) => ready(own));
};
export const watch = () => {
  const step = gait(),
    gone = leaving(0);
  return (dt: number, { x, y, lift }: { x: number; y: number; lift: number }, beyond: number): boolean =>
    gone(dt, step(dt, x, y, lift, beyond));
};
