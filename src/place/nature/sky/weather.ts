import type * as THREE from "three/webgpu";
import type { Step } from "../../../base/core/frame-phases.ts";
import { rainfall, snowfall } from "../winter/precipitation.ts";
import { storm } from "./storm.ts";

export const weather = (scene: THREE.Scene, ground: (x: number, y: number) => number): Step[] => {
  const flakes = snowfall(scene),
    drops = rainfall(scene),
    lightning = storm(scene, ground);
  return [
    { name: "flakes", phase: "air", step: ({ snowing }) => flakes(snowing) },
    { name: "drops", phase: "air", step: ({ rain }) => drops(rain) },
    { name: "lightning", phase: "air", step: ({ dt }) => lightning(dt) },
  ];
};
