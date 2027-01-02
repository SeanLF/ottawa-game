import type * as THREE from "three";
import { company } from "../../../life/people/instanced-people.ts";
import { shod } from "./footwear.ts";
import type { Piste } from "./piste-data.ts";
import { goers, type Habit } from "./trail-users.ts";

const HABIT: Habit = {
  every: 160,
  most: 5,
  pace: [2.8, 4],
  right: 0.7,
  left: -0.7,
  acts: ["skate", "skate-calm"],
  seed: 733,
};
export const rollers = async (
  scene: THREE.Scene,
  paths: readonly Piste[],
  height: (x: number, y: number) => number | null,
) => {
  const folk = await company(scene),
    boots = await shod(scene, folk, true, HABIT.most),
    step = goers(paths, folk, HABIT, height, (p, at) => {
      boots.put(p.kind, HABIT.acts[p.calm ? 1 : 0], at, p.size, p.act, p.seed);
    });
  return (dt: number, out: boolean): void => {
    boots.begin();
    step(dt, out);
  };
};
