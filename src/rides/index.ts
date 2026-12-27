import type * as THREE from "three";
import { cycle, type Drawer } from "../player/cycle";
import type { Wheels } from "../player/move.ts";
import { board } from "./board";
import { carriage } from "./carriage";
import { dogsled } from "./dogsled";
import { horse } from "./horse";
import { monowheel } from "./monowheel";
import { motor } from "./motor";
import { motorcycle } from "./motorcycle";
import { scooter } from "./scooter";
import { skates } from "./skates";
import { skis } from "./skis";
import { snowmobile } from "./snowmobile";

/** The snow machines are drawn with the rest of their fleet. */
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
