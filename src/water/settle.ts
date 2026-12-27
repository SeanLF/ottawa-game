import type * as THREE from "three";
import { banks, type Seat } from "../seats/places.ts";
import { me, uni } from "../core/core";
import type { Place } from "./garden";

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
/** The wooden steps stand only in Solarpunk. */
banks.set("steps", {
  near: () => (me.dream ? [...steps].flat() : []),
  sat: () => (uni.uSeason.value.x < MELTED ? [...settled()].filter((p) => p.does === "sit") : []),
});
