import { Vector3 } from "three";
import { type Getup, getup, type Takes } from "../getup/getup.ts";
import type { Manner } from "../getup/choose.ts";
import { EYE } from "../player/headless.ts";
import { CHEST_AT, hipsOf, pointOf, type Root } from "./body.ts";
import type { Thrown } from "./fallen.ts";
import type { Physics, Pose } from "./index.ts";

/** His own eyes: where they are in map metres, how far they look up, and how far his head leans to its right, in radians. */
interface Eyes {
  x: number;
  y: number;
  z: number;
  nod: number;
  leans: number;
}
/** Where he is drawn from while he falls and gets up, in map metres, how high his chest is over that, and where his hips are: there he is for the city. */
export interface Lying {
  x: number;
  y: number;
  z: number;
  face: number;
  chest: number;
  falls: boolean;
  cells: Float32Array;
  hips: { x: number; y: number };
  eyes: Eyes;
}
interface Spot {
  x: number;
  y: number;
  z: number;
  face: number;
}
interface Rises {
  manner?: Manner;
  rate?: number;
  level: (x: number, y: number, z: number) => number;
  free: (x: number, y: number) => boolean;
}
const MAN = "Male_Adult",
  a = new Vector3(),
  b = new Vector3(),
  BEFORE = [EYE.x, EYE.y, EYE.z + 1],
  BESIDE = [EYE.x + 1, EYE.y, EYE.z],
  eye = EYE.toArray();
/** The player himself, thrown by the same physics as the street. Whoever draws him begins it, for only he knows the pose; whoever moves him reads where he is, and says when he gets up. */
export const himself = (world: () => Physics | null, takes: () => Takes | null) => {
  let slot: number | null = null,
    now: Lying | null = null,
    up: Getup | null = null;
  const rootOf = (at: Spot): Root => ({ x: at.x, y: at.z, z: -at.y, turn: at.face + Math.PI / 2, size: 1 });
  /** Reads his hips, his chest and his eyes from his bones. */
  const reads = (one: Lying): void => {
    const root = rootOf(one),
      { x, z } = hipsOf(one.cells, root),
      from = pointOf(one.cells, root, "head", eye, a);
    one.hips.x = x;
    one.hips.y = -z;
    Object.assign(one.eyes, { x: from.x, y: -from.z, z: from.y });
    const nods = pointOf(one.cells, root, "head", BEFORE, b).y - from.y,
      leans = from.y - pointOf(one.cells, root, "head", BESIDE, b).y;
    one.eyes.nod = Math.asin(Math.max(-1, Math.min(1, nods)));
    one.eyes.leans = -Math.asin(Math.max(-1, Math.min(1, leans)));
  };
  const ends = (): void => {
    if (slot !== null) world()?.drop(slot);
    slot = null;
    now = null;
    up = null;
  };
  return {
    now: (): Lying | null => now,
    begin: ({ x, y, z, face }: Spot, cells: Float32Array, thrown: Thrown): boolean => {
      ends();
      const at = { x, y, z, face },
        mine: Lying = {
          ...at,
          chest: 1.3,
          falls: true,
          cells: cells.slice(),
          hips: { x: at.x, y: at.y },
          eyes: { x: at.x, y: at.y, z: at.z + EYE.y, nod: 0, leans: 0 },
        };
      slot =
        world()?.begin(at, { sort: MAN, root: { size: 1 }, cells: mine.cells, ...thrown }, (pose: Pose) => {
          if (now !== mine || up) return;
          Object.assign(mine, {
            x: pose.x,
            y: pose.y,
            z: pose.z,
            face: pose.face,
            chest: pose.chest - pose.z,
            falls: pose.falls,
          });
          mine.cells.set(pose.cells);
          reads(mine);
          if (!pose.falls) slot = null;
        }) ?? null;
      if (slot === null) return false;
      now = mine;
      return true;
    },
    /** He begins to get up from how he lies. Says how many seconds that takes: none when he has not learnt it. */
    rises: ({ manner, rate, level, free }: Rises): number => {
      const known = takes();
      if (!now || !known) return 0;
      if (slot !== null) {
        world()?.drop(slot);
        slot = null;
        now.falls = false;
      }
      up = getup(MAN, known, now.cells, rootOf(now), { manner, rate, free: (x, z) => free(x, -z) });
      if (!up) return 0;
      const { x, z, turn } = up.root;
      Object.assign(now, { x, y: -z, z: level(x, -z, now.z), face: turn - Math.PI / 2 });
      return up.lasts;
    },
    /** So many seconds he is at it. */
    risen: (age: number): void => {
      if (!now || !up) return;
      up.at(age, now.cells);
      reads(now);
      now.chest = pointOf(now.cells, rootOf(now), "spine_05", CHEST_AT, a).y - now.z;
    },
    ends,
  };
};
