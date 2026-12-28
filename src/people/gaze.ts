import { chance } from "../core/chance.ts";
export interface Sight {
  far: number;
  turn: number;
}
export const MOST = 1.2;
const BEAT = 2.6,
  NOTICE = 6,
  within = (turn: number, most = MOST): number => Math.max(-most, Math.min(most, turn));
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const sight = (from: { x: number; y: number; face: number }, to: { x: number; y: number }): Sight => ({
  far: Math.hypot(to.x - from.x, to.y - from.y),
  turn: wrap(Math.atan2(to.y - from.y, to.x - from.x) - from.face),
});
export const gaze = (
  t: number,
  seed: number,
  you: Sight | null,
  mate: Sight | null,
  called: Sight | null = null,
): number => {
  if (called) return within(called.turn);
  if (you && you.far < NOTICE && Math.abs(you.turn) < 1.5 && chance(seed, 1) < 0.4) return within(you.turn);
  const beat = seed + 31 * Math.floor(t / BEAT + chance(seed, 5));
  if (mate && chance(beat, 2) < 0.45) return within(mate.turn, 0.95);
  return chance(beat, 3) < 0.2 ? (chance(beat, 4) - 0.5) * 1.6 : 0;
};
export const packedLook = (pieces: number, look: number): number => pieces + 0.5 + (0.45 * within(look)) / MOST;
