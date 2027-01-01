import type { Object3D } from "three";

type Updating<T> = { onObjectUpdate: (get: (drawn: { object: Object3D }) => unknown) => T };
export const eachObject =
  <Told>(name: string) =>
  <T>(node: T, get: (told: Told) => unknown): T =>
    (node as Updating<T>).onObjectUpdate(({ object }) => get(object.userData[name] as Told));
