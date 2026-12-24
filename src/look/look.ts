import type * as THREE from "three";
import type { Block } from "../city/block";
import type { Light } from "../light";
import { install, uLook } from "./install";
import { probes } from "./probes";

const traced = new URLSearchParams(location.search).has("traced");
if (traced) install();

/** Draws the frame with the traced light. Rooms have their own lamps, so they are drawn without it. */
export const look = (renderer: THREE.WebGLRenderer, city: THREE.Scene, blocks: Map<string, Block>, light: () => Light) => {
  const field = probes(renderer);
  return {
    left: field.left,
    render: (scene: THREE.Scene, camera: THREE.Camera, now: number, longer = 1): void => {
      const l = light(), out = traced && scene === city ? field.step(blocks, l, now) : null;
      uLook.value.x = out ? 1 : 0;
      uLook.value.y = out?.mean ?? 1;
      renderer.toneMappingExposure = l.exposure * (out?.wide ?? 1) * longer;
      renderer.render(scene, camera);
    },
  };
};
