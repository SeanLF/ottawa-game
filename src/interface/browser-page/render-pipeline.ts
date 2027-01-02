import type * as THREE from "three/webgpu";
import { me, still, uni } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { hides } from "../../base/quality/full-screen-map.ts";
import { phone } from "../../base/quality/settings.ts";
import type { Buildings } from "../../place/buildings/interiors/hall-streaming.ts";
import type { begin } from "../../place/rendering/index.ts";
import { cover } from "../loading-screen/index.ts";

type Gpu = Awaited<ReturnType<typeof begin>>;

const WIDE = 1600,
  KEPT = 20_000,
  ELSEWHERE = 60,
  RUSHED = 1.4;

export const pictures = ({
  canvas,
  scene,
  camera,
  seen,
  indoor,
  walker,
  sorts,
  log,
  shown,
}: {
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  seen: ReturnType<Gpu["look"]>;
  indoor: () => Pick<Buildings, "draw"> | null;
  walker: { rush: () => { much: number } | null | undefined; speed: () => number; trip: () => unknown };
  sorts: () => { hide: () => void; back: () => void };
  log: () => { draw: (work: () => void) => void };
  shown: () => boolean;
}) => {
  const small = document.createElement("canvas"),
    pen = small.getContext("2d");
  let shoot = Infinity,
    stood = { x: Infinity, y: 0 };
  const paint = (longer = 1, inGame = false): void => {
    const town = {
      city: { kind: "city" as const, scene, camera },
      draw: (views: Parameters<typeof seen.draw>[0]) => seen.draw(views, longer, inGame),
    };
    const inside = indoor();
    if (inside) inside.draw(town);
    else town.draw([town.city]);
  };
  const shot = (): HTMLCanvasElement => {
    const { width, height } = canvas;
    Object.assign(small, { width: WIDE, height: Math.round((WIDE * height) / width) });
    pen?.drawImage(canvas, 0, 0, small.width, small.height);
    return small;
  };
  return {
    paint,
    shot,
    opened: (now: number): void => {
      shoot = now + KEPT / 2;
    },
    covered: (): void => {
      shoot = Infinity;
    },
    draw: (paged: boolean): void => {
      if (hides(phone, see("map"), paged)) return;
      const longer = 1 + (walker.rush()?.much ?? 0) * uni.uNight.value * RUSHED;
      sorts().hide();
      log().draw(() => {
        paint(longer, shown());
      });
      sorts().back();
    },
    keep: (now: number): void => {
      if (
        still ||
        now <= shoot ||
        !shown() ||
        hides(phone, see("map")) ||
        walker.speed() >= 0.2 ||
        walker.trip() ||
        Math.hypot(me.x - stood.x, me.y - stood.y) <= ELSEWHERE
      )
        return;
      shoot = now + KEPT;
      stood = { x: me.x, y: me.y };
      cover.remember(shot());
    },
  };
};
