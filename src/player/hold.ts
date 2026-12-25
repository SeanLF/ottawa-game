import type * as THREE from "three";
import type { Figure } from "./figure";

export interface Hold { figure: Figure; floor: { value: number }; aims: () => boolean; calm?: () => number; carry: (row: number) => void }
/** `down`: he lies on the ground, so he does not walk and sees with his own eyes. */
export const hold: { now: Hold | null; down: boolean } = { now: null, down: false };
export type Mount = (into: THREE.Matrix4, row: number) => THREE.Matrix4;
