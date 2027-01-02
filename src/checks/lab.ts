import * as THREE from "three";
import { happen, onHappen } from "../base/core/game-events.ts";
import { me, sunWay, uni } from "../base/core/runtime-globals.ts";
import { world } from "../base/core/world-settings.ts";
import { alarm } from "../life/traffic/alarm.ts";
import type { buildings } from "../place/buildings/interiors/hall-streaming.ts";
import * as justice from "../place/buildings/interiors/justice.ts";

interface Late {
  readonly now: unknown;
}

export const opensLab = (
  lab: Record<string, unknown>,
  {
    indoor,
    knocks,
    stuff,
    wheels,
    crowd,
    loads,
    gpu,
    scene,
    walker,
    land,
    frost,
    shadows,
    ...more
  }: {
    indoor: () => ReturnType<typeof buildings> | null;
    knocks: () => unknown;
    stuff: Late;
    wheels: Late;
    crowd: Late;
    loads: () => unknown;
    gpu: { census: (scene: THREE.Scene) => unknown };
    scene: THREE.Scene;
    walker: { trip: unknown; turn: unknown; drowned: unknown };
    land: { solid: unknown };
    frost: { swept: unknown };
    shadows: { drawn: unknown };
  } & Record<string, unknown>,
): void => {
  Object.assign(window, {
    lab: Object.assign(lab, {
      alarm,
      justice,
      shops: () => indoor()?.shops() ?? [],
      now: () => uni.uT.value,
      happen,
      onHappen,
      knocks,
      street: () => stuff.now,
      loads,
      traffic: () => wheels.now,
      people: () => crowd.now,
      census: () => gpu.census(scene),
      swept: frost.swept,
      scene,
      indoor: () => indoor()?.at() ?? null,
      THREE,
      me,
      land,
      solid: land.solid,
      trip: walker.trip,
      walker,
      turn: walker.turn,
      drowned: walker.drowned,
      world,
      cast: shadows.drawn,
      sunWay,
      frost,
      ...more,
    }),
  });
};
