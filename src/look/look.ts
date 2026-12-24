import type * as THREE from "three";
import type { Block } from "../city/block";
import type { Light } from "../light";
import { install, uLook } from "./install";
import { probes } from "./probes";

const traced = new URLSearchParams(location.search).has("traced");
if (traced) install();

export const look = (renderer: THREE.WebGLRenderer, city: THREE.Scene, blocks: Map<string, Block>, light: () => Light) => {
  const field = probes(renderer);
  let works = traced;
  return {
    left: field.left,
    render: (scene: THREE.Scene, camera: THREE.Camera, now: number, longer = 1): void => {
      const l = light(), out = works && scene === city ? field.step(blocks, l, now) : null;
      if (out && field.broken()) { works = false; console.error("The traced light is off: one of its shaders does not compile."); }
      uLook.value.x = works && out ? 1 : 0;
      uLook.value.y = out?.mean ?? 1;
      renderer.toneMappingExposure = l.exposure * (works && out ? out.wide : 1) * longer;
      renderer.render(scene, camera);
    },
  };
};
