import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { soft, tinted } from "./parts";

const SHELL = 0x2c3137, CUFF = 0x3a4148, SOLE = 0x8a5a34, LACE = 0xd9cfbb, STEEL = 0x9aa3a8, WHEEL = 0xd8c9a4, HUB = 0xc8643a;
/** How high the sole stands on wheels or blades. */
export const HIGH = 0.09;
/** A boot in the space of the standing body: up is y, the toes point along z, the sole is at 0. */
export const boot = (paved: boolean): THREE.BufferGeometry => {
  const parts = [tinted(soft(0.106, 0.075, 0.3, 0.034).translate(0, 0.045, 0.065), SHELL), tinted(soft(0.1, 0.09, 0.19, 0.036).rotateX(0.22).translate(0, 0.1, 0.02), SHELL), tinted(soft(0.116, 0.125, 0.134, 0.042).rotateX(0.1).translate(0, 0.172, -0.012), CUFF), tinted(soft(0.106, 0.018, 0.306, 0.008).translate(0, 0.007, 0.065), SOLE)];
  for (let k = 0; k < 4; k += 1) parts.push(tinted(soft(0.07, 0.007, 0.012, 0.003).rotateX(0.5).translate(0, 0.108 + k * 0.03, 0.115 - k * 0.022), LACE));
  if (paved) {
    parts.push(tinted(soft(0.024, 0.034, 0.27, 0.006).translate(0, -0.016, 0.06), STEEL), tinted(soft(0.03, 0.03, 0.045, 0.01).translate(0, -0.035, -0.115), SHELL));
    for (let k = 0; k < 4; k += 1) for (const [r, w, tone] of [[0.038, 0.022, WHEEL], [0.014, 0.027, HUB]] as const) parts.push(tinted(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(0, -HIGH + 0.038, -0.055 + k * 0.078), tone));
  } else {
    parts.push(tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, 0.155), LACE), tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, -0.035), LACE), tinted(soft(0.02, 0.016, 0.27, 0.005).translate(0, -0.045, 0.06), LACE), tinted(soft(0.0045, 0.045, 0.31, 0.002).translate(0, -HIGH + 0.024, 0.062), STEEL));
  }
  return mergeGeometries(parts);
};
