import * as THREE from "three";
import rules from "./traffic.json" with { type: "json" };

export const REACH = 300,
  CELL = 5,
  BESIDE = 0.3,
  NEWS = 90,
  AHEAD = 42,
  EASY = 1.3,
  NEAR = 55,
  GRID = 64,
  WHOLE = 180;

export const duty: Record<string, { share: number; paint: string } | undefined> = rules.cars.duty;
export const peak = (level: number): number => Math.max(0, Math.min(1, (level - 0.7) / 0.25));

export const ONE = new THREE.Vector3(1, 1, 1);
