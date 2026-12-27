import type * as THREE from "three";
import type { Figure } from "./figure";
import type { Vehicle } from "./move.ts";

export type Rides = (whole: THREE.Object3D, cells: Float32Array, feel: Figure["feel"]) => boolean;

export interface Hold {
  figure: Figure;
  floor: { value: number };
  aims: () => boolean;
  feet?: (now: { look: number; way: number; speed: number }) => { to: number; back: boolean };
  turns?: (aside: number, tilt: number) => void;
  calm?: () => number;
  carry: (row: number) => void;
  rides?: Rides;
  swings?: true;
}
export const hold: {
  now: Hold | null;
  down: boolean;
  astride: Hold | null;
  mount: { ride: Vehicle; face: number; speed: number } | null;
} = { now: null, down: false, astride: null, mount: null };
