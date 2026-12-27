import type * as THREE from "three";
import { say } from "../../shell/words.ts";
import { marker } from "../marker";
import type { Light } from "./guards.ts";
import { leads, type Rise } from "./route.ts";
import type { Spot } from "./watch.ts";

const TONE = "#1a7f4b",
  SIGN = { near: 2.6, stands: false, high: 1.7 },
  UP = "Up the escalator",
  DOWN = "Down the escalator";
export interface Goal extends Spot {
  name: string;
}

/** The sign over the place he has to go to next, seen through walls, and the same place on the map. On another floor it leads him to the escalator first. */
export const goals = (scene: THREE.Scene, rises: readonly Rise[] = []) => {
  const sign = marker(scene, undefined, false, SIGN);
  return {
    show: (goal: Goal | null, him: Spot): Light[] => {
      if (!goal) {
        sign.show(null, () => 0);
        return [];
      }
      const { x, y, up } =
          him.level === null || goal.level === null
            ? { ...goal, up: null }
            : leads({ ...him, level: him.level }, { ...goal, level: goal.level }, rises),
        name = up === null ? goal.name : up ? UP : DOWN;
      sign.show({ x, y, name }, () => him.z);
      return [{ x, y, tone: TONE, name: say(name) }];
    },
    stop: sign.stop,
  };
};
