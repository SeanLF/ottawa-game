import { alarm } from "../traffic/alarm.ts";

interface Spot {
  x: number;
  y: number;
}
/** Seconds between two looks at where they are, and how close together some of them count as one group, in metres. */
const EVERY = 3,
  GROUP = 12;
/** One of each group: thirty of them on a square are one reason to ride off, not thirty. */
export const groups = <T extends Spot>(all: Iterable<T>): T[] => {
  const one = new Map<string, T>();
  for (const z of all) {
    const key = `${Math.floor(z.x / GROUP)},${Math.floor(z.y / GROUP)}`;
    if (!one.has(key)) one.set(key, z);
  }
  return [...one.values()];
};
let told = -EVERY;
/** Zombies near frighten whoever rides or drives, also when nobody fires. People on foot are told by the game itself. */
export const dread = (undead: Iterable<Spot>, t: number): void => {
  if (t >= told && t - told < EVERY) return;
  told = t;
  for (const { x, y } of groups(undead)) alarm.raise({ kind: "zombie", x, y, by: "other", t });
};
