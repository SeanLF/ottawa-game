import type * as THREE from "three";
import { cycle, type Drawer } from "../player/bike-rider.ts";
import type { Wheels } from "../player/move.ts";
import { motor } from "./car-ride.ts";
import { carriage } from "./cart-ride.ts";
import { dogsled } from "./dogsled.ts";
import { horse } from "./horse.ts";
import { monowheel } from "./monowheel.ts";
import { motorcycle } from "./motorcycle.ts";
import { scooter } from "./scooter.ts";
import { board } from "./skateboard.ts";
import { skates } from "./skates.ts";
import { skis } from "./skis.ts";
import { snowmobile } from "./snowmobile.ts";

const none = (): Promise<Drawer> => Promise.resolve(() => {});
export const drawers: Record<string, (scene: THREE.Scene, row: Wheels) => Promise<Drawer>> = {
  none,
  carriage,
  cycle,
  board,
  monowheel,
  motor,
  motorcycle,
  dogsled,
  horse,
  scooter,
  skates,
  skis,
  snowmobile,
};
