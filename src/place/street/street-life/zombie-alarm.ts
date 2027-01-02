import { alarm } from "../../../life/traffic/alarm.ts";

interface Spot {
  x: number;
  y: number;
}
const EVERY = 3,
  GROUP = 12;
export const groups = <T extends Spot>(all: Iterable<T>): T[] => {
  const one = new Map<string, T>();
  for (const z of all) {
    const key = `${Math.floor(z.x / GROUP)},${Math.floor(z.y / GROUP)}`;
    if (!one.has(key)) one.set(key, z);
  }
  return [...one.values()];
};
let told = -EVERY;
export const dread = (undead: Iterable<Spot>, t: number): void => {
  if (t >= told && t - told < EVERY) return;
  told = t;
  for (const { x, y } of groups(undead)) alarm.raise({ kind: "zombie", x, y, by: "other", t });
};
