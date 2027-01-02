import type * as THREE from "three";
import { input } from "../../base/core/controls";
import { world } from "../../base/core/world";
import type { terrain } from "../../place/city/terrain";
import { flooring } from "../../play/player/aim";
import type { aimer } from "../../play/player/aim";
import type { player } from "../../play/player/player";
import { tell } from "../shell/tell.ts";
import { cursor, type Hit } from "./cursor";
import { ignoresTap, marked } from "./pointed.ts";

type Walker = Pick<ReturnType<typeof player>, "indoors" | "trip" | "visit">;

export const pointing = ({
  scene,
  camera,
  land,
  walker,
  hit,
  at,
}: {
  scene: THREE.Scene;
  camera: THREE.Camera;
  land: ReturnType<typeof terrain>;
  walker: () => Walker;
  hit: ReturnType<typeof aimer>["hit"];
  at: () => [number, number] | null;
}) => {
  const pin = cursor(scene, camera, flooring(land)),
    flag = cursor(scene, camera, flooring(land), true);
  let flagged: Hit | null = null,
    aim: Hit | null = null;
  const under = (x: number, y: number) => {
    const room = walker().indoors();
    return room ? room.hit(x, y) : hit(x, y);
  };
  return {
    under,
    tap: (x: number, y: number): void => {
      const told = tell.tap(x, y),
        { camera: view, game } = world.get();
      if (ignoresTap(told, view, game)) return;
      const room = walker().indoors(),
        h = room ? room.hit(x, y) : hit(x, y);
      if (!h) return;
      walker().visit(h);
      aim = h;
      (room?.pin ?? pin).press();
    },
    point: (dt: number): void => {
      const room = walker().indoors(),
        trip = walker().trip(),
        mark = room?.pin ?? pin,
        pointer = at(),
        told = room ? null : tell.foot();
      if (told && told !== flagged) flag.press();
      flagged = told;
      flag.show(dt, told);
      if (trip && aim) {
        mark.show(dt, aim, Math.min(1, (1 - trip.t) * 3));
        return;
      }
      aim = null;
      const hovers = pointer && !trip && !told && input.device() === "mouse" && world.get().camera !== "photo",
        h = hovers ? under(...pointer) : null;
      mark.show(dt, h && marked(h.far) ? h : null);
    },
  };
};
