import type { Opening } from "./arch.ts";

interface View<Scene, Camera> {
  scene: Scene;
  camera: Camera;
}

export interface Aperture extends Pick<Opening, "head" | "spring"> {
  at: readonly [number, number];
  out: readonly [number, number];
  half: number;
  low: number;
  high: number;
}

export interface Doorway<Scene, Camera> {
  room: RoomView<Scene, Camera>;
  openings: readonly Aperture[];
}

export interface CityView<Scene, Camera> extends View<Scene, Camera> {
  kind: "city";
  doorways?: readonly Doorway<Scene, Camera>[];
}

export interface RoomView<Scene, Camera> extends View<Scene, Camera> {
  kind: "room";
}

export type Picture<Scene, Camera> =
  | readonly [CityView<Scene, Camera>]
  | readonly [RoomView<Scene, Camera>]
  | readonly [CityView<Scene, Camera>, RoomView<Scene, Camera>];
