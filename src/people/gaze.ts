export interface Sight { far: number; turn: number }
export const MOST = 1.2;
const BEAT = 2.6, NOTICE = 6, toss = (seed: number, k: number): number => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, within = (turn: number, most = MOST): number => Math.max(-most, Math.min(most, turn));
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const sight = (from: { x: number; y: number; face: number }, to: { x: number; y: number }): Sight => ({ far: Math.hypot(to.x - from.x, to.y - from.y), turn: wrap(Math.atan2(to.y - from.y, to.x - from.x) - from.face) });
export const gaze = (t: number, seed: number, you: Sight | null, mate: Sight | null, called: Sight | null = null): number => {
  if (called) return within(called.turn);
  if (you && you.far < NOTICE && Math.abs(you.turn) < 1.5 && toss(seed, 1) < 0.4) return within(you.turn);
  const beat = seed + 31 * Math.floor(t / BEAT + toss(seed, 5));
  if (mate && toss(beat, 2) < 0.45) return within(mate.turn, 0.95);
  return toss(beat, 3) < 0.2 ? (toss(beat, 4) - 0.5) * 1.6 : 0;
};
export const packedLook = (pieces: number, look: number): number => pieces + 0.5 + (0.45 * within(look)) / MOST;
