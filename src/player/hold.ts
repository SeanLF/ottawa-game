import type * as THREE from "three";
import type { Figure } from "./figure";
import type { Vehicle } from "./move.ts";

/** Takes the bones a ride gives him, twelve numbers each, and writes them back with the gun in his right hand. False when his hands stay where they are. */
export type Rides = (whole: THREE.Object3D, cells: Float32Array, feel: Figure["feel"]) => boolean;

/** `feet`: where they point, and whether he goes backwards, when that is not simply where he looks. `turns`: how far aside and up from there he looks. */
export interface Hold { figure: Figure; floor: { value: number }; aims: () => boolean; feet?: (now: { look: number; way: number; speed: number }) => { to: number; back: boolean }; turns?: (aside: number, tilt: number) => void; calm?: () => number; carry: (row: number) => void; rides?: Rides; /** He needs room to swing it, so on his belly his hands are empty. */ swings?: true }
/** `down`: he lies on the ground, so he does not walk and sees with his own eyes. `astride`: what he holds while his ride is being drawn, null at any other moment. `mount`: what he rides or drives, which way it points and its pace in m/s. */
export const hold: { now: Hold | null; down: boolean; astride: Hold | null; mount: { ride: Vehicle; face: number; speed: number } | null } = { now: null, down: false, astride: null, mount: null };
export type Mount = (into: THREE.Matrix4, row: number) => THREE.Matrix4;
