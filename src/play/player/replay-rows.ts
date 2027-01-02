import { me, uni } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { textOf } from "../../base/replay/digest.ts";
import { sky } from "../flying/balloon-controls.ts";
import type { Stage } from "./replay-stage.ts";

export const FIELDS = [
  "me",
  "height",
  "facing",
  "speed",
  "pose",
  "camera",
  "reports",
  "trip",
  "events",
  "others",
] as const;

export const rowOf = ({ walker, camera, events, notes }: Stage): string[] => {
  const pose = walker.pose();
  const { x, y, z, face, speed, goes, ahead, rise, ...rest } = pose;
  return [
    textOf([x, y, me.x, me.y, me.look, me.tilt, me.indoors]),
    textOf([z, me.lift, walker.eye(), rise]),
    textOf([face, me.look]),
    textOf([speed, goes, ahead, walker.speed(), walker.drift()]),
    textOf(rest),
    textOf([camera.position.toArray(), camera.quaternion.toArray(), camera.fov, uni.uClear.value.toArray()]),
    textOf([
      walker.indoors() !== null,
      walker.seated(),
      walker.aboard()?.says,
      walker.stands(),
      walker.onIce(),
      walker.gusts(),
      walker.train(),
      walker.drowned(me.x, me.y),
      walker.walls().length,
      walker.streets(),
    ]),
    textOf([walker.trip(), walker.rush()]),
    textOf([events.splice(0), see("notice"), notes.splice(0)]),
    textOf([sky.up, sky.burns, sky.other, sky.asks, uni.uMe.value.toArray()]),
  ];
};
