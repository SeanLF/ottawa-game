import type * as THREE from "three";
import { banks } from "./banks";
import type { Terrain } from "./city/terrain";
import { me, uni } from "./core";
import { streets } from "./slush";
import rules from "./winter.json";

export const winter = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, land: Terrain) => {
  let roads: Awaited<ReturnType<typeof streets>> | null = null, heaps: ReturnType<typeof banks> | null = null, asked = false, count = 0;
  return {
    swept: (...one: Parameters<Awaited<ReturnType<typeof streets>>["sweep"]>) => roads?.sweep(...one),
    heaps: () => heaps,
    step: (snow: number) => {
      if (snow <= rules.least) return;
      if (!asked) { asked = true; streets(renderer).then((r) => { roads = r; heaps = banks(scene, land, r.net, r.feet); }).catch((e) => { console.warn("no winter streets", String(e)); }); }
      roads?.step(me.x, me.y, uni.uT.value);
      count += 1;
      if (count % 2) heaps?.step();
    },
  };
};
