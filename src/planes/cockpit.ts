import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FIGHTER } from "./hull.ts";
import { jet } from "./jet";

/** Seen from the left seat, in metres: ahead, up and to the right of his eyes, and how long, high and wide. */
const PARTS: readonly {
  at: readonly [number, number, number];
  size: readonly [number, number, number];
  tips?: number;
  turns?: number;
}[] = [
  { at: [1.05, -0.52, 0.45], size: [0.7, 0.1, 2.3], tips: 0.12 },
  { at: [0.8, -0.78, 0.45], size: [0.12, 0.5, 2.3] },
  { at: [1.12, 0.14, 0.47], size: [0.05, 1.5, 0.07], tips: 0.45 },
  { at: [0.89, 0.14, -0.62], size: [0.06, 1.5, 0.08], tips: 0.4, turns: 0.5 },
  { at: [0.89, 0.14, 1.5], size: [0.06, 1.5, 0.08], tips: 0.4, turns: -0.5 },
  { at: [0.45, 0.82, 0.45], size: [0.9, 0.08, 2.3], tips: -0.1 },
];
/** In the fighter: the top of the panel, and the frame of the canopy before him. */
const BOW: typeof PARTS = [
  { at: [0.95, -0.5, 0], size: [0.6, 0.1, 0.86], tips: 0.1 },
  { at: [0.72, -0.72, 0], size: [0.1, 0.4, 0.86] },
  { at: [0.9, -0.36, 0], size: [0.24, 0.16, 0.3] },
  { at: [0.84, -0.06, -0.43], size: [0.04, 0.74, 0.045], tips: 0.55 },
  { at: [0.84, -0.06, 0.43], size: [0.04, 0.74, 0.045], tips: 0.55 },
  { at: [0.63, 0.3, 0], size: [0.045, 0.04, 0.88] },
  { at: [0.1, -0.36, -0.47], size: [1.7, 0.06, 0.05] },
  { at: [0.1, -0.36, 0.47], size: [1.7, 0.06, 0.05] },
];
const ROLLS = 0.4,
  still = matchMedia("(prefers-reduced-motion: reduce)");
/** The frame of the windows and the top of the panel, around his eyes while he looks out of the cockpit. */
export const cockpit = (scene: THREE.Scene, camera: THREE.Camera) => {
  const framed = (parts: typeof PARTS): THREE.BufferGeometry => {
    const made = parts.map(({ at: [x, y, z], size: [a, b, c], tips = 0, turns = 0 }) =>
        new THREE.BoxGeometry(a, b, c).rotateZ(tips).rotateY(turns).translate(x, y, z),
      ),
      whole = mergeGeometries(made);
    for (const g of made) g.dispose();
    return whole;
  };
  const wide = framed(PARTS),
    narrow = framed(BOW),
    frame = new THREE.Mesh(wide, new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.85 })),
    spin = new THREE.Euler(0, 0, 0, "YZX");
  Object.assign(frame, { name: "cockpit", visible: false, frustumCulled: false });
  scene.add(frame);
  return (): void => {
    frame.visible = jet.now !== null && jet.inside;
    if (!frame.visible) return;
    frame.geometry = jet.now?.kind === FIGHTER ? narrow : wide;
    frame.position.copy(camera.position);
    const { bank, face, pitch, aero } = jet.run;
    if (aero?.act && still.matches) frame.quaternion.setFromEuler(spin.set(0, face, 0));
    else frame.quaternion.setFromEuler(spin.set(bank * ROLLS + (aero?.roll ?? 0), face, pitch + (aero?.nose ?? 0)));
  };
};
