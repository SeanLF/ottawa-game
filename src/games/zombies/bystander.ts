import type { Triple } from "./gun";
import type { Kind } from "../register";
import type { State } from "./soul";

const GRAZES = 1.7,
  SKIRTS = 45;
/** Whether a shot can hit somebody who is no zombie. Children, prams and dogs never: the shot goes past them. */
export const mayHit = (
  kind: Pick<Kind, "shot">,
  state: State,
  { safe, pram }: { safe: boolean; pram: boolean },
): boolean => kind.shot === "hurt" && !safe && !pram && (state === "calm" || state === "flees");
/** Whether a shot passed so near that they duck. */
export const grazed = (from: Triple, way: Triple, { x, y }: { x: number; y: number }, reach: number): boolean => {
  const flat = Math.hypot(way[0], way[1]);
  if (flat < 1e-3) return false;
  const dx = x - from[0],
    dy = y - from[1],
    along = (dx * way[0] + dy * way[1]) / flat;
  return along > 0 && along < Math.min(reach, SKIRTS) && Math.abs(dx * way[1] - dy * way[0]) / flat < GRAZES;
};
/** Whether a shot would have gone through somebody this tall, had it not passed them by. */
export const through = (
  from: Triple,
  way: Triple,
  { x, y, z }: { x: number; y: number; z: number },
  tall: number,
  reach: number,
): boolean => {
  const flat = Math.hypot(way[0], way[1]);
  if (flat < 1e-3) return false;
  const dx = x - from[0],
    dy = y - from[1],
    along = (dx * way[0] + dy * way[1]) / flat,
    high = from[2] + (way[2] * along) / flat - z;
  return (
    along > 0 &&
    along < Math.min(reach, SKIRTS) &&
    Math.abs(dx * way[1] - dy * way[0]) / flat < 0.4 &&
    high > 0 &&
    high < tall
  );
};
/** How far off a zombie thinks its prey is: somebody who lies there is easy, a dog is hard to get. */
export const seems = (far: number, { lies, dog }: { lies: boolean; dog: boolean }): number =>
  far * (lies ? 0.45 : dog ? 3 : 1);
