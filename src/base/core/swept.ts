import * as THREE from "three";
import { holder } from "./holder.ts";

export const LATE = 1000;
export const uRoads = { value: holder(0, 0, 0, 0) as THREE.Texture },
  uRoadsAt = { value: new THREE.Vector4(0, 0, 0, 0) };
