import { me } from "../../../base/core/runtime-globals.ts";
import { apart } from "./blueprint.ts";
import type { Inside } from "./index.ts";

const STRAYS = 20;

export const straying =
  ({
    mall,
    inDoors,
    put,
  }: {
    mall: () => Inside | null;
    inDoors: () => boolean;
    put: (x: number, y: number, how: { lift: number }) => void;
  }) =>
  (up: number): void => {
    const hall = inDoors() && mall()?.holds() ? mall() : null;
    if (hall && !up && apart(hall.plan.outline, me.x, me.y) > STRAYS) {
      console.warn("he stood outside", hall.plan.name, me.x.toFixed(), me.y.toFixed());
      put(me.x, me.y, { lift: 0 });
    }
  };
