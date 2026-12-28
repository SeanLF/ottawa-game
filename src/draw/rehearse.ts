import type { Camera, Scene } from "three";

type Rehearse = (room: Scene, camera: Camera) => Promise<unknown>;
let how: Rehearse = () => Promise.resolve();
export const rehearsesWith = (next: Rehearse): void => {
  how = next;
};
export const rehearse: Rehearse = (room, camera) => how(room, camera);
