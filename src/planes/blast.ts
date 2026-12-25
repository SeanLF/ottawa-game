import { z } from "zod";
import raw from "./blast.json" with { type: "json" };

const much = z.number().positive();
/** From which speed a wreck blows up, in m/s, and how long each thing after it lasts, in seconds. */
export const row = z.strictObject({ from: much, watches: much, fire: much, smokes: much, fades: much, lies: much, rests: much, pieces: much.int(), quake: z.strictObject({ lasts: much, near: much, much, tilts: much }), sound: much }).parse(raw);
export type Into = "wall" | "ground" | "water";
/** Where a plane blew up: east, north, height over the sea, the ground under it, when, how it flew, and how large it was: a fighter is 1. */
export interface Blast { x: number; y: number; z: number; floor: number; t: number; face: number; v: number; into: Into; size: number; kind: number; coat: number; /** The stand that is empty because of it. */ stand?: number }
/** A plane that is done for blows up when it was fast; a slow one only stands there broken. */
export const bursts = (v: number, breaks: boolean): boolean => breaks && Math.abs(v) >= row.from;
export const sizeOf = (long: number): number => 0.5 + long / 17;
const G = 9.81, BOUNCE = 0.28, TAU = Math.PI * 2;
const dice = (k: number, n: number): number => { const s = Math.sin(k * 91.345 + n * 47.853) * 47453.5453; return s - Math.floor(s); };
export interface Piece { x: number; y: number; z: number; /** How far it has turned about its own axis. */ turn: number; lies: boolean }
/** How a piece leaves, in m/s: off a wall back to where it came from, on the ground on and up, on water hardly at all. */
export const leaves = (k: number, { face, v, into, size }: Blast): [vx: number, vy: number, up: number] => {
  const on = { wall: -0.12, ground: 0.3, water: 0.12 }[into] * Math.min(v, 160), wide = (into === "wall" ? 0.42 : 1) * Math.PI, way = face + (into === "wall" ? Math.PI : 0) + (dice(k, 1) - 0.5) * wide * 2 * (into === "wall" ? 1 : 0.9), out = (5 + 17 * dice(k, 2)) * (0.7 + 0.3 * size);
  return [Math.cos(face) * on * dice(k, 3) + Math.cos(way) * out, Math.sin(face) * on * dice(k, 3) + Math.sin(way) * out, (into === "wall" ? 3 : 8) + 15 * dice(k, 4)];
};
/** Where a piece is so many seconds after it: thrown, one bounce, a short slide, and then it lies there. */
export const piece = (k: number, b: Blast, since: number, floor = b.floor): Piece => {
  const [vx, vy, up] = leaves(k, b), high = Math.max(0, b.z - floor), first = (up + Math.sqrt(up * up + 2 * G * high)) / G, hits = Math.max(0, G * first - up), again = (2 * hits * BOUNCE) / G, t = Math.min(since, first), u = Math.min(Math.max(0, since - first), again), gone = t + u * 0.4, spins = (3 + 9 * dice(k, 5)) * (dice(k, 6) < 0.5 ? -1 : 1);
  return { x: b.x + vx * gone, y: b.y + vy * gone, z: since < first ? b.z + up * t - (G * t * t) / 2 : floor + hits * BOUNCE * u - (G * u * u) / 2, turn: dice(k, 7) * TAU + spins * gone, lies: since >= first + again };
};
/** How hard the picture shakes, from 0 to 1, so far away and so long after it: the shock takes its time like the sound. */
export const quakes = (far: number, since: number): number => { const { lasts, near } = row.quake, s = since - far / row.sound; return s < 0 || s > lasts ? 0 : (1 - s / lasts) ** 2 * Math.min(1, (near / Math.max(1, far)) ** 1.2); };
/** What is left of it after so many seconds: nothing, and the stand gets its plane back when nothing is. */
export const over = (since: number): boolean => since > row.lies || since < 0;
