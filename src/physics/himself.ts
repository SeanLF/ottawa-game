import { hipsOf, type Root } from "./body.ts";
import type { Physics, Pose } from "./index.ts";
import { rising } from "./rising.ts";
import type { Thrown } from "./fallen.ts";

/** Where he is drawn from while he falls, in map metres, how high his chest is over the street, and where his hips are: there he is for the city, and there he stands up. */
export interface Lying { x: number; y: number; z: number; face: number; chest: number; falls: boolean; cells: Float32Array; hips: { x: number; y: number } }
interface Spot { x: number; y: number; z: number; face: number }
/** The player himself, thrown by the same physics as the street. Whoever draws him begins it, for only he knows the pose; whoever moves him reads where he is. */
export const himself = (world: () => Physics | null) => {
  let slot: number | null = null, now: Lying | null = null, up: ReturnType<typeof rising> | null = null;
  const rootOf = (at: Spot): Root => ({ x: at.x, y: at.z, z: -at.y, turn: at.face + Math.PI / 2, size: 1 });
  const ends = (): void => { if (slot !== null) world()?.drop(slot); slot = null; now = null; up = null; };
  return {
    now: (): Lying | null => now,
    begin: (at: Spot, cells: Float32Array, thrown: Thrown): boolean => {
      ends();
      const mine: Lying = { ...at, chest: 1.3, falls: true, cells: cells.slice(), hips: { x: at.x, y: at.y } };
      slot = world()?.begin(at, { sort: "Male_Adult", root: { size: 1 }, cells: mine.cells, ...thrown }, (pose: Pose) => {
        if (now !== mine) return;
        Object.assign(mine, { x: pose.x, y: pose.y, z: pose.z, face: pose.face, chest: pose.chest - pose.z, falls: pose.falls });
        mine.cells.set(pose.cells);
        const h = hipsOf(mine.cells, rootOf(mine));
        mine.hips = { x: h.x, y: -h.z };
        if (!pose.falls) slot = null;
      }) ?? null;
      if (slot === null) return false;
      now = mine;
      return true;
    },
    /** He gets up: `share` of the way from how he lies to the pose that he stands in. */
    rises: (share: number, stands: ArrayLike<number>, out: Float32Array): void => {
      if (!now) return;
      if (slot !== null) { world()?.drop(slot); slot = null; now.falls = false; }
      up ??= rising("Male_Adult", now.cells.slice(), rootOf(now), stands, rootOf({ ...now, ...now.hips }));
      up(share, out);
    },
    ends,
  };
};
export type Himself = ReturnType<typeof himself>;
