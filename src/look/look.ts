import type * as THREE from "three";
import type { Block } from "../city/block";
import type { Light } from "../sky/light";
import { corners } from "./corners";
import { install, uLook } from "./install";
import { probes } from "./probes";

const asked = new URLSearchParams(location.search),
  traced = asked.has("traced"),
  hurry = asked.has("still") && !asked.has("paced"),
  FADE = 1000;
corners();
if (traced) install();

export const look = (
  renderer: THREE.WebGLRenderer,
  city: THREE.Scene,
  blocks: () => ReadonlyMap<string, Block>,
  light: () => Light,
) => {
  const field = probes(renderer, hurry);
  let works = traced,
    much = 0,
    before = 0;
  return {
    left: field.left,
    render: (scene: THREE.Scene, camera: THREE.Camera, now: number, longer = 1): void => {
      const l = light(),
        out = works && scene === city ? field.step(blocks(), l, now) : null;
      if (out && field.broken()) {
        works = false;
        console.error("The traced light is off: one of its shaders does not compile.");
      }
      if (out?.ready) much = hurry ? 1 : Math.min(1, much + Math.min(100, now - before) / FADE);
      if (out) before = now;
      uLook.value.x = works && out ? much * much * (3 - 2 * much) : 0;
      uLook.value.y = out?.mean ?? 1;
      renderer.toneMappingExposure = l.exposure * (works && out ? 1 + (out.wide - 1) * uLook.value.x : 1) * longer;
      renderer.render(scene, camera);
    },
  };
};
