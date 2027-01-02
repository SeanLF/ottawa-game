import type * as THREE from "three";
import { say } from "../../../base/core/translation.ts";
import { marker } from "../objective-marker.ts";
import type { Light } from "./guard-sight.ts";
import { leads, type Rise } from "./level-routes.ts";
import type { Spot } from "./police-senses.ts";

const TONE = "#1a7f4b",
  SIGN = { near: 2.6, stands: false, high: 1.7 },
  UP = "Up the escalator",
  DOWN = "Down the escalator";
export interface Goal extends Spot {
  name: string;
}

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
