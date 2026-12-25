import type { Line } from "../furniture/fences.ts";
import { type Frame, loopOf, world } from "../rinks/turn.ts";
import table from "./places.json" with { type: "json" };
import rules from "./courts.json" with { type: "json" };
import type { Point, Sport } from "./marks.ts";

export interface Court { sport: Sport; at: Point; turn: number; also?: string }
export interface Yard { name: string; turn: number; ring: Point[]; apron: number[]; tone: number[]; light: boolean; fenced: boolean; private: boolean; gates: [x: number, y: number, turn: number][]; courts: Court[] }
export const yards = table.yards as unknown as Yard[];
export const bounds = yards.map(({ ring }) => ({ ring, loop: loopOf(ring) }));
export const frameOf = ({ sport, at, turn }: Court): Frame => ({ mid: at, turn, long: rules.sports[sport].size[0], wide: rules.sports[sport].size[1] });
export const spot = (court: Court, u: number, v: number): Point => world(frameOf(court), u, v);
/** Where a point of the city lies on a court: along it and across it, from its middle. */
export const onto = ({ at: [mx, my], turn }: Court, x: number, y: number): Point => { const c = Math.cos(turn), s = Math.sin(turn); return [(x - mx) * c + (y - my) * s, (y - my) * c - (x - mx) * s]; };
/** Where a ball goes that is hit along this look: how far across the court at the other end. */
export const aimOf = ({ turn }: Court, [u, v]: Point, look: number, long: number): number => { const side = u < 0 ? -1 : 1, off = Math.atan2(Math.sin(look - turn - (side < 0 ? 0 : Math.PI)), Math.cos(look - turn - (side < 0 ? 0 : Math.PI))); return v - side * Math.tan(Math.max(-1.2, Math.min(1.2, off))) * (Math.abs(u) + long / 2); };
const own = table.fences as unknown as Record<string, Line[]>, CELL = 12800, ALONG = 1.4, MESH = "fence_mesh";
const inside = (ring: Point[], x: number, y: number): number => {
  let on = false, near = Infinity;
  ring.forEach(([px, py], k) => {
    const [qx, qy] = ring[(k + 1) % ring.length], ux = qx - px, uy = qy - py, t = Math.max(0, Math.min(1, ((x - px) * ux + (y - py) * uy) / (ux * ux + uy * uy || 1)));
    near = Math.min(near, Math.hypot(px + ux * t - x, py + uy * t - y));
    if (py > y !== qy > y && x < ux * (y - py) / uy + px) on = !on;
  });
  return on ? -near : near;
};
/** The parts of a fence that do not run along a court or across it. The court has its own, high one. */
export const beside = (line: Line, i: number, j: number, rings: Point[][] = yards.map((y) => y.ring)): Line[] => {
  const [shape, tall, seed] = line, at: Point[] = [], out: Line[] = [];
  for (let k = 3, x = i * CELL, y = j * CELL; k + 1 < line.length; k += 2) { x += line[k]; y += line[k + 1]; at.push([x, y]); }
  const near = rings.filter((ring) => at.some(([x, y]) => Math.hypot(ring[0][0] - x / 100, ring[0][1] - y / 100) < 160));
  if (!near.length) return [line];
  let now: Point[] = [];
  const end = () => { if (now.length > 1) out.push([shape, tall, seed, ...now.flatMap(([x, y], k) => (k ? [x - now[k - 1][0], y - now[k - 1][1]] : [x - i * CELL, y - j * CELL]))]); now = []; };
  for (let k = 1; k < at.length; k += 1) {
    const [a, b] = [at[k - 1], at[k]], gone = near.some((ring) => [0.1, 0.5, 0.9].every((t) => inside(ring, (a[0] + (b[0] - a[0]) * t) / 100, (a[1] + (b[1] - a[1]) * t) / 100) < ALONG));
    if (gone) { end(); continue; }
    if (!now.length) now.push(a);
    now.push(b);
  }
  end();
  return out;
};
export const fenced = (key: string, had: Line[], names: readonly string[]): Line[] => {
  const [i, j] = key.split(",").map(Number), mesh = names.indexOf(MESH);
  return [...had.flatMap((l) => beside(l, i, j)), ...(mesh < 0 ? [] : own[key] ?? []).map(([, ...rest]): Line => [mesh, ...rest] as Line)];
};
/** How far a gate stands open, from 0 to 1, when somebody is so near. */
export const swing = (open: number, far: number, dt: number): number => Math.max(0, Math.min(1, open + (far < rules.gate.near ? 1 : -0.45) * rules.gate.pace * dt));
