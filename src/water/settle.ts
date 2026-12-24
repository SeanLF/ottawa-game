import type * as THREE from "three";
import type { Place } from "./garden";

const homes = new Set<Place[]>();
export const settle = (group: THREE.Group, list: Place[]) => {
  if (!list.length) return;
  homes.add(list);
  group.addEventListener("removed", () => { homes.delete(list); });
};
export const settled = function* (): Generator<Place> { for (const list of homes) yield* list; };
