import type { Shot } from "./camera-rig.ts";

export const overrideShot = (photo: boolean, blown: boolean, wreckage: Shot | null, fallen: boolean): Shot | null =>
  photo ? "photo" : blown ? "fly" : (wreckage ?? (fallen ? "down" : null));

export const seatedShot = (shoulder: boolean, seatCamera: Shot | null): Shot =>
  shoulder ? (seatCamera ?? "eyes") : "eyes";

export const travelShot = (
  shoulder: boolean,
  closed: boolean,
  air: boolean,
  ride: Shot | null,
  thrown: boolean,
): Shot => (!shoulder || closed ? "eyes" : air ? "fly" : (ride ?? (thrown ? "thrown" : "walk")));
