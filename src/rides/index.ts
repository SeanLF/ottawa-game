import type * as THREE from "three";
import { cycle, type Drawer } from "../player/cycle";
import type { Wheels } from "../player/move.ts";
import { board } from "./board";
import { horse } from "./horse";
import { monowheel } from "./monowheel";
import { scooter } from "./scooter";

export const drawers: Record<string, (scene: THREE.Scene, row: Wheels) => Promise<Drawer>> = { cycle, board, monowheel, horse, scooter };
