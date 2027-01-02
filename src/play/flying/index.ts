import type * as THREE from "three";
import type { Drawer } from "../player/bike-rider.ts";
import { arms } from "./arm-swimming.ts";
import { balloon } from "./balloon.ts";
import { broom } from "./broomstick.ts";
import { drone } from "./drone.ts";
import type { Fly, Flyer } from "./flight-physics.ts";
import { jet } from "./jet.ts";
import { plane } from "./plane.ts";

export const drawers: Record<Fly, (scene: THREE.Scene, row: Flyer) => Promise<Drawer>> = {
  arms,
  broom,
  drone,
  plane,
  jet,
  balloon,
};
