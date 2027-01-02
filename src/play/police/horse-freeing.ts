import { heard } from "../../base/core/hearing.ts";
import { me } from "../../base/core/runtime-globals.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";

interface Needs {
  site: Site;
}

export const horseFreeing =
  (state: TheftState, { site }: Needs) =>
  (horse: object, way: number): boolean => {
    const street = site.street(),
      r = street?.rides.find(({ team }) => team === horse),
      b = r ? street?.unhitch(r, way) : null;
    if (!b) return false;
    site.crowd()?.herd.push(b);
    state.sound.whinny(heard(b, me));
    for (let k = 0; k < 6; k += 1)
      state.sound.hooves(heard({ x: b.x + Math.cos(way) * k * 5, y: b.y + Math.sin(way) * k * 5 }, me), 0.4 + k * 0.4);
    return true;
  };
