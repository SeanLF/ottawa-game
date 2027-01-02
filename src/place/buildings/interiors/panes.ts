import * as THREE from "three";
import row from "./panes.json" with { type: "json" };

const DARK = new THREE.Color(row.night);
export const paned = (to: THREE.Color, air: THREE.Color, night: number, bright: number): THREE.Color =>
  to.copy(air).multiplyScalar(bright).lerp(DARK, night);
