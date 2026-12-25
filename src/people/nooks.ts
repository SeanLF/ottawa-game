import type { Sign } from "../signs";

/** A place on the ground before a house front: the wall is behind it and `face` looks away from the wall. */
export interface Nook { x: number; y: number; face: number }
const LEAST = 4.5, SIDE = 1.1, OUT = 0.34, EACH = 5;
const mark = (name: string): number => { let h = 2166136261; for (let k = 0; k < name.length; k += 1) h = Math.imul(h ^ name.charCodeAt(k), 16777619); return (h ^ (h >>> 15)) >>> 0; };
/** Beside the shop door by day, in the middle of the front where the door is once the shop is shut. Always the same houses, one in five: people have their places. */
export const nooksOf = (signs: Iterable<Sign>, shut: boolean): Nook[] => [...signs].flatMap(([ax, ay, bx, by, , , name]) => {
  const long = Math.hypot(bx - ax, by - ay);
  if (long < LEAST || mark(name) % EACH) return [];
  const ux = (bx - ax) / long, uy = (by - ay) / long, s = shut ? long / 2 : long - SIDE;
  return [{ x: ax + ux * s + uy * OUT, y: ay + uy * s - ux * OUT, face: Math.atan2(-ux, uy) }];
});
