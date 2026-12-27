import { passes } from "../../player/room.ts";

const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2],
  STEP = 0.1;
type Wall = (x: number, y: number) => boolean;
const clear = (wall: Wall, x: number, y: number, way: number, far: number): boolean => {
  const dx = Math.cos(way) * STEP,
    dy = Math.sin(way) * STEP;
  for (let k = 0; k * STEP < far; k += 1)
    if (!passes(wall, x + dx * k, y + dy * k, x + dx * (k + 1), y + dy * (k + 1))) return false;
  return true;
};
/** Where a bite pushes him: away from the zombie, or, with a wall there, the nearest way along it or off it. `null` where nothing is clear. */
export const shoved = (wall: Wall, x: number, y: number, away: number, far: number): number | null => {
  const turn = TURNS.find((q) => clear(wall, x, y, away + q, far));
  return turn === undefined ? null : away + turn;
};
