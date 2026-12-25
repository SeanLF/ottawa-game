import type * as THREE from "three";
import type { Figure } from "./figure";

export interface Hold { figure: Figure; floor: { value: number }; aims: () => boolean; calm?: () => number; carry: (row: number) => void }
export const hold: { now: Hold | null } = { now: null };
export type Mount = (into: THREE.Matrix4, row: number) => THREE.Matrix4;
