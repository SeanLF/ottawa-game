import type * as THREE from "three";
import { still } from "../../base/core/core.ts";
import { empty } from "../../base/core/leave.ts";
import { left } from "../../play/saves/left.ts";
import { cover } from "../loading-screen/index.ts";

export const leaving = ({
  beat,
  picture,
  open,
  blocks,
  scene,
  renderer,
  canvas,
}: {
  beat: { stop: () => void };
  picture: { paint: () => void; shot: () => HTMLCanvasElement };
  open: () => boolean;
  blocks: Parameters<typeof empty>[0][0];
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
}): void => {
  addEventListener(
    "pagehide",
    () => {
      beat.stop();
      if (!still && !left.now && open()) {
        picture.paint();
        cover.keep(picture.shot());
      }
      empty([blocks, [...scene.children]], (o) => ("isMaterial" in o ? renderer.properties.get(o) : null));
      scene.clear();
      renderer.dispose();
      canvas.width = canvas.height = 1;
    },
    { once: true },
  );
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) location.reload();
  });
};
