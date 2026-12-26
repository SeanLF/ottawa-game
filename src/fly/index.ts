import { helicopter } from "./rotor";
import type * as THREE from "three";
import type { Drawer } from "../player/cycle";
import { arms } from "./arms";
import { balloon } from "./balloon";
import { broom } from "./broom";
import { drone } from "./drone";
import type { Fly, Flyer } from "./flight.ts";
import { jet } from "./jet";
import { plane } from "./plane";

export const drawers: Record<Fly, (scene: THREE.Scene, row: Flyer) => Promise<Drawer>> = { arms, broom, drone, plane, jet, balloon, "police-helicopter": helicopter("police-helicopter"), "civil-helicopter": helicopter("civil-helicopter"), "medical-helicopter": helicopter("medical-helicopter") };
