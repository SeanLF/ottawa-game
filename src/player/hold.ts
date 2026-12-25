import type * as THREE from "three";
import type { Figure } from "./figure";

/** `feet`: where they point, and whether he goes backwards, when that is not simply where he looks. `turns`: how far aside and up from there he looks. */
export interface Hold { figure: Figure; floor: { value: number }; aims: () => boolean; feet?: (now: { look: number; way: number; speed: number }) => { to: number; back: boolean }; turns?: (aside: number, tilt: number) => void; calm?: () => number; carry: (row: number) => void }
/** `down`: he lies on the ground, so he does not walk and sees with his own eyes. */
export const hold: { now: Hold | null; down: boolean } = { now: null, down: false };
export type Mount = (into: THREE.Matrix4, row: number) => THREE.Matrix4;
