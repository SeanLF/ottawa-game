import type { Camera, Mesh, Scene } from "three";

type Prepare = (room: Scene, camera: Camera, meshes: Mesh[]) => Promise<unknown>;

let prepare: Prepare = () => Promise.resolve();

export const preparesRoomsWith = (next: Prepare): void => {
  prepare = next;
};

export const roomShaders: Prepare = (room, camera, meshes) => prepare(room, camera, meshes);
