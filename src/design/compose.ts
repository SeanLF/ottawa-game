import type { Pick, PartName, Row, Style } from "./catalog";
import type { Opening } from "../core/openings.ts";

export interface Wall {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  from: number;
  to: number;
  base: number;
  ground: number;
  seed: number;
  at: number;
  covered?: boolean;
  plain?: boolean;
  openings?: readonly Opening[];
}
export interface Placed {
  part: PartName | "Eave" | "Gable";
  style: number;
  x: number;
  y: number;
  z: number;
  turn: number;
  wide: number;
  tall: number;
  seed: number;
  plants: boolean;
}
const FIRST = 4.1,
  STOREY = 3.3;
export const low = (h: number) => (h < 13.2 ? h : 13.2 + (h - 13.2) * 0.2);
export const hash = (a: number, b = 0, c = 0) => {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const choose = (picks: Pick[], roll: number) => {
  let left = roll * picks.reduce((n, p) => n + p.weight, 0);
  for (const p of picks) if ((left -= p.weight) <= 0) return p;
  return picks[picks.length - 1];
};
const take = (row: Row, seed: number, bay: number, level: number, band: number) =>
  row.rhythm === "alternate"
    ? row.picks[(bay + Math.floor(hash(seed, 5) * 9) + (row.picks.length > 2 ? level : 0)) % row.picks.length]
    : choose(row.picks, row.rhythm === "repeat" ? hash(seed, bay, band) : hash(seed, bay, level + 20));
export const plots = (long: number) => (long > 17 ? Math.max(1, Math.round(long / 12.5)) : 1);
export const styleAt = (seed: number, plot: number, n: number, styles: number) =>
  (Math.floor(seed) + (plot === n - 1 ? 0 : plot) * 5) % styles;
export const street = (styles: Style[], wall: Wall, blocked: (x: number, y: number) => boolean): Placed[] => {
  const { ax, ay, bx, by } = wall,
    long = Math.hypot(bx - ax, by - ay),
    n = plots(long),
    out: Placed[] = [];
  for (let k = 0; k < n; k += 1) {
    const at = (u: number) => ({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u }),
      a = at(k / n),
      b = at((k + 1) / n),
      pick = styleAt(wall.seed, k, n, styles.length),
      seed = wall.seed + k * 3.7;
    const house = compose(styles[pick], { ...wall, ax: a.x, ay: a.y, bx: b.x, by: b.y, seed }, blocked).map((p) => ({
      ...p,
      style: pick,
    }));
    out.push(...house);
  }
  return out;
};
const compose = (style: Style, wall: Wall, blocked: (x: number, y: number) => boolean): Placed[] => {
  const { ax, ay, bx, by, from, to, base, ground, seed } = wall,
    long = Math.hypot(bx - ax, by - ay),
    out: Placed[] = [];
  if (long < 0.9 || to - from < 1.6) return out;
  const dx = (bx - ax) / long,
    dy = (by - ay) / long,
    turn = Math.atan2(dy, dx),
    aim = style.bay[0] + (style.bay[1] - style.bay[0]) * hash(seed, 1),
    n = Math.max(1, Math.round(long / aim)),
    wide = long / n,
    low = Math.max(from, ground - base);
  const floors: [number, number, number][] = [];
  if (from < 0.5 && ground - base < 2) floors.push([low, FIRST, 0]);
  const start = from < 0.5 ? FIRST : from,
    count = Math.max(0, Math.round((to - start) / STOREY)),
    each = count ? (to - start) / count : 0;
  for (let k = 0; k < count; k += 1)
    if (start + each * k > ground - base - 0.6) floors.push([start + each * k, start + each * (k + 1), k + 1]);
  if (!floors.length && to - low > 1.6) floors.push([low, to, 0]);
  if (floors.length && floors[0][1] > to) floors[0][1] = to;
  for (let bay = 0; bay < n; bay += 1) {
    const u = (bay + 0.5) * wide,
      u0 = bay * wide,
      u1 = u0 + wide,
      x = ax + dx * u,
      y = ay + dy * u;
    if (blocked(x + dy * 1.3, y - dx * 1.3)) continue;
    if (!wall.plain)
      for (const [z0, z1, level] of floors) {
        if (level === 0 && wall.openings?.some((o) => o.from < u1 && o.to > u0)) continue;
        const row = level === 0 ? style.rows.ground : level === count && count > 1 ? style.rows.top : style.rows.middle,
          narrow = wide < 2.2,
          pick = narrow
            ? { part: "Boards" as const, weight: 1, plants: 0.2 }
            : take(row, seed, bay, level, level === 0 ? 0 : 1);
        out.push({
          part: pick.part,
          style: 0,
          x,
          y,
          z: base + z0,
          turn,
          wide,
          tall: z1 - z0,
          seed: hash(seed, bay, level + 50) * 97,
          plants: hash(seed, bay * 3 + 1, level) < pick.plants,
        });
      }
    if (!wall.covered)
      out.push({
        part: "Eave",
        style: 0,
        x,
        y,
        z: base + to,
        turn,
        wide,
        tall: style.eave,
        seed: (seed * 1.37) % 97,
        plants: hash(seed, bay, 90) < 0.45,
      });
  }
  return out;
};
