import { Vector3 } from "three";
import { EYE } from "../../play/player/headless.ts";
import { type Getup, getup, type Takes } from "../getting-up/getup-animation.ts";
import type { Manner } from "../getting-up/recovery-choice.ts";
import type { Thrown } from "./fallen-bodies.ts";
import type { Physics, Pose } from "./index.ts";
import { CHEST_AT, hipsOf, pointOf, type Root } from "./ragdoll-pieces.ts";

interface Eyes {
  x: number;
  y: number;
  z: number;
  nod: number;
  leans: number;
}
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
export const himself = (world: () => Physics | null, takes: () => Takes | null) => {
  let slot: number | null = null,
    now: Lying | null = null,
    up: Getup | null = null;
  const rootOf = (at: Spot): Root => ({ x: at.x, y: at.z, z: -at.y, turn: at.face + Math.PI / 2, size: 1 });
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
    risen: (age: number): void => {
      if (!now || !up) return;
      up.at(age, now.cells);
      reads(now);
      now.chest = pointOf(now.cells, rootOf(now), "spine_05", CHEST_AT, a).y - now.z;
    },
    ends,
  };
};
