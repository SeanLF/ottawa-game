import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { soft, tinted } from "./parts";

const QUIET = { shell: 0x2c3137, cuff: 0x3a4148, sole: 0x8a5a34, lace: 0xd9cfbb, hub: 0xc8643a };
/** The boots of the crowd are quiet. His own are bright, because he sees them from behind and five metres off. */
const TONES = {
  crowd: { blades: { ...QUIET, holder: 0xd9cfbb, run: 0x9aa3a8 }, wheels: { ...QUIET, holder: 0x9aa3a8, run: 0xd8c9a4 } },
  own: { blades: { shell: 0xf3f1ea, cuff: 0xe4e1d6, sole: 0x24303f, lace: 0x2f6f73, holder: 0xd8432b, run: 0xffffff, hub: 0xf08a24 }, wheels: { shell: 0x17898c, cuff: 0xf3f1ea, sole: 0x24303f, lace: 0xf3f1ea, holder: 0xf5f5f1, run: 0xff7a1f, hub: 0xf5f5f1 } },
};
/** How high the sole stands on wheels or blades. */
export const HIGH = 0.09;
/** A boot in the space of the standing body: up is y, the toes point along z, the sole is at 0. */
export const boot = (paved: boolean, whose: keyof typeof TONES = "crowd", /** A cover on the blade, to walk on. */ guards = false): THREE.BufferGeometry => {
  const { shell: SHELL, cuff: CUFF, sole: SOLE, lace: LACE, holder: HOLDER, run: RUN, hub: HUB } = TONES[whose][paved ? "wheels" : "blades"];
  const parts = [tinted(soft(0.106, 0.075, 0.3, 0.034).translate(0, 0.045, 0.065), SHELL), tinted(soft(0.1, 0.09, 0.19, 0.036).rotateX(0.22).translate(0, 0.1, 0.02), SHELL), tinted(soft(0.116, 0.125, 0.134, 0.042).rotateX(0.1).translate(0, 0.172, -0.012), CUFF), tinted(soft(0.106, 0.018, 0.306, 0.008).translate(0, 0.007, 0.065), SOLE)];
  for (let k = 0; k < 4; k += 1) parts.push(tinted(soft(0.07, 0.007, 0.012, 0.003).rotateX(0.5).translate(0, 0.108 + k * 0.03, 0.115 - k * 0.022), LACE));
  if (paved) {
    parts.push(tinted(soft(0.024, 0.034, 0.27, 0.006).translate(0, -0.016, 0.06), HOLDER), tinted(soft(0.03, 0.03, 0.045, 0.01).translate(0, -0.035, -0.115), SHELL));
    for (let k = 0; k < 4; k += 1) for (const [r, w, tone] of [[0.038, 0.022, RUN], [0.014, 0.027, HUB]] as const) parts.push(tinted(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(0, -HIGH + 0.038, -0.055 + k * 0.078), tone));
  } else {
    parts.push(tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, 0.155), HOLDER), tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, -0.035), HOLDER), tinted(soft(0.02, 0.016, 0.27, 0.005).translate(0, -0.045, 0.06), HOLDER), guards ? tinted(soft(0.022, 0.042, 0.335, 0.008).translate(0, -HIGH + 0.021, 0.062), HUB) : tinted(soft(whose === "own" ? 0.009 : 0.0045, 0.045, 0.31, 0.002).translate(0, -HIGH + 0.024, 0.062), RUN));
  }
  return mergeGeometries(parts);
};
