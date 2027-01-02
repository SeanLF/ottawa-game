import type * as THREE from "three";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { banks, type Seat } from "../../street/sitting/seat-registry.ts";
import type { Place } from "./shore-plants.ts";

const homes = new Set<Place[]>(),
  steps = new Set<Seat[]>(),
  MELTED = 0.05;
export const settle = (group: THREE.Group, list: Place[], seats: Seat[]) => {
  if (seats.length) {
    steps.add(seats);
    group.addEventListener("removed", () => {
      steps.delete(seats);
    });
  }
  if (!list.length) return;
  homes.add(list);
  group.addEventListener("removed", () => {
    homes.delete(list);
  });
};
export const settled = function* (): Generator<Place> {
  for (const list of homes) yield* list;
};
banks.set("steps", {
  near: () => (me.dream ? [...steps].flat() : []),
  sat: () => (uni.uSeason.value.x < MELTED ? [...settled()].filter((p) => p.does === "sit") : []),
});
