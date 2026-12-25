import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { me } from "../core";
import { jet } from "./jet";

/** Seen from the left seat, in metres: ahead, up and to the right of his eyes, and how long, high and wide. */
const PARTS: readonly { at: readonly [number, number, number]; size: readonly [number, number, number]; tips?: number; turns?: number }[] = [
  { at: [1.05, -0.52, 0.45], size: [0.7, 0.1, 2.3], tips: 0.12 }, { at: [0.8, -0.78, 0.45], size: [0.12, 0.5, 2.3] },
  { at: [1.12, 0.14, 0.47], size: [0.05, 1.5, 0.07], tips: 0.45 }, { at: [0.89, 0.14, -0.62], size: [0.06, 1.5, 0.08], tips: 0.4, turns: 0.5 }, { at: [0.89, 0.14, 1.5], size: [0.06, 1.5, 0.08], tips: 0.4, turns: -0.5 },
  { at: [0.45, 0.82, 0.45], size: [0.9, 0.08, 2.3], tips: -0.1 },
];
const ROLLS = 0.4;
/** The frame of the windows and the top of the panel, around his eyes while he looks out of the cockpit. */
export const cockpit = (scene: THREE.Scene, camera: THREE.Camera) => {
  const made = PARTS.map(({ at: [x, y, z], size: [a, b, c], tips = 0, turns = 0 }) => new THREE.BoxGeometry(a, b, c).rotateZ(tips).rotateY(turns).translate(x, y, z)), frame = new THREE.Mesh(mergeGeometries(made), new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.85 })), spin = new THREE.Euler(0, 0, 0, "YZX");
  for (const g of made) g.dispose();
  Object.assign(frame, { name: "cockpit", visible: false, frustumCulled: false });
  scene.add(frame);
  return (): void => {
    frame.visible = jet.now !== null && jet.inside && me.dream <= 0.5;
    if (!frame.visible) return;
    frame.position.copy(camera.position);
    frame.quaternion.setFromEuler(spin.set(jet.run.bank * ROLLS, jet.run.face, jet.run.pitch));
  };
};
