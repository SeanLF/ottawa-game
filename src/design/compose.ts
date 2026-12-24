import type { Pick, PartName, Row, Style } from "./catalog";

export interface Wall { ax: number; ay: number; bx: number; by: number; from: number; to: number; base: number; ground: number; seed: number }
export interface Placed { part: PartName | "Eave" | "Ledge"; x: number; y: number; z: number; turn: number; wide: number; tall: number; seed: number; plants: boolean }
export const FIRST = 4.1, STOREY = 3.3;
const hash = (a: number, b = 0, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
const choose = (picks: Pick[], roll: number) => {
  let left = roll * picks.reduce((n, p) => n + p.weight, 0);
  for (const p of picks) if ((left -= p.weight) <= 0) return p;
  return picks[picks.length - 1];
};
const take = (row: Row, seed: number, bay: number, level: number, band: number) => row.rhythm === "alternate" ? row.picks[(bay + Math.floor(hash(seed, 5) * 9) + (row.picks.length > 2 ? level : 0)) % row.picks.length] : choose(row.picks, row.rhythm === "repeat" ? hash(seed, bay, band) : hash(seed, bay, level + 20));
export const compose = (style: Style, wall: Wall, blocked: (x: number, y: number) => boolean): Placed[] => {
  const { ax, ay, bx, by, from, to, base, ground, seed } = wall, long = Math.hypot(bx - ax, by - ay), out: Placed[] = [];
  if (long < 0.9 || to - from < 1.6) return out;
  const dx = (bx - ax) / long, dy = (by - ay) / long, turn = Math.atan2(dy, dx), aim = style.bay[0] + (style.bay[1] - style.bay[0]) * hash(seed, 1), n = Math.max(1, Math.round(long / aim)), wide = long / n, low = Math.max(from, ground - base);
  const floors: [number, number, number][] = [];
  if (from < 0.5 && ground - base < 2) floors.push([low, FIRST, 0]);
  const start = from < 0.5 ? FIRST : from, count = Math.max(0, Math.round((to - start) / STOREY)), each = count ? (to - start) / count : 0;
  for (let k = 0; k < count; k += 1) if (start + each * k > ground - base - 0.6) floors.push([start + each * k, start + each * (k + 1), k + 1]);
  if (!floors.length && to - low > 1.6) floors.push([low, to, 0]);
  if (floors.length && floors[0][1] > to) floors[0][1] = to;
  for (let bay = 0; bay < n; bay += 1) {
    const u = (bay + 0.5) * wide, x = ax + dx * u, y = ay + dy * u;
    if (blocked(x + dy * 1.3, y - dx * 1.3)) continue;
    for (const [z0, z1, level] of floors) {
      const row = level === 0 ? style.rows.ground : level === count && count > 1 ? style.rows.top : style.rows.middle, narrow = wide < 2.2, pick = narrow ? { part: "Boards" as const, weight: 1, plants: 0.2 } : take(row, seed, bay, level, level === 0 ? 0 : 1);
      out.push({ part: pick.part, x, y, z: base + z0, turn, wide, tall: z1 - z0, seed: hash(seed, bay, level + 50) * 97, plants: hash(seed, bay * 3 + 1, level) < pick.plants });
    }
    out.push({ part: "Eave", x, y, z: base + to, turn, wide, tall: style.eave, seed: seed * 1.37 % 97, plants: hash(seed, bay, 90) < 0.45 });
  }
  return out;
};
