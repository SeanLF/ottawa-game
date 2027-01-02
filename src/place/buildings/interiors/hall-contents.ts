import * as THREE from "three";
import type { Built } from "./build.ts";
import type { Goods } from "./goods-instances.ts";
import type { Plan } from "./plan.ts";
import type { Public } from "./visitors.ts";

export interface Dress {
  plan: Plan;
  all: THREE.Group;
  shell: THREE.Group;
  names: THREE.Group;
  rest: THREE.Group;
  map: THREE.DataArrayTexture | null;
  made: Built;
  goods: Goods | null;
  standers: Public | null;
  feast: { all: THREE.Group; posts: { x: number; y: number; r: number }[] } | null;
  open: Set<number>;
  whole: boolean;
}
export const emptied = (): Omit<Dress, "plan" | "all" | "shell" | "names" | "rest"> => ({
  map: null,
  made: { roll: () => {}, day: () => {} },
  goods: null,
  standers: null,
  feast: null,
  open: new Set(),
  whole: false,
});
export const dress = (plan: Plan): Dress => {
  const shell = new THREE.Group(),
    names = new THREE.Group(),
    rest = new THREE.Group();
  return { plan, all: new THREE.Group().add(shell, names, rest), shell, names, rest, ...emptied() };
};
