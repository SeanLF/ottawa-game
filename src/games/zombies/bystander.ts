import type { Triple } from "./gun";
import type { Kind } from "../register";
import type { State } from "./soul";

const GRAZES = 1.7, SKIRTS = 45;
/** Whether a shot can hit somebody who is no zombie. Children, prams and dogs never: the shot goes past them. */
export const mayHit = (kind: Pick<Kind, "shot">, state: State, { safe, quiet, pram }: { safe: boolean; quiet: boolean; pram: boolean }): boolean => kind.shot === "hurt" && !safe && !quiet && !pram && (state === "calm" || state === "flees");
/** Whether a shot passed so near that they duck. */
export const grazed = (from: Triple, way: Triple, { x, y }: { x: number; y: number }, reach: number): boolean => {
  const flat = Math.hypot(way[0], way[1]);
  if (flat < 1e-3) return false;
  const dx = x - from[0], dy = y - from[1], along = (dx * way[0] + dy * way[1]) / flat;
  return along > 0 && along < Math.min(reach, SKIRTS) && Math.abs(dx * way[1] - dy * way[0]) / flat < GRAZES;
};
/** How far off a zombie thinks its prey is: somebody who lies there is easy, a dog is hard to get. */
export const seems = (far: number, { lies, dog }: { lies: boolean; dog: boolean }): number => far * (lies ? 0.45 : dog ? 3 : 1);
