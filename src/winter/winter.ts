import type * as THREE from "three";
import { banks } from "./banks";
import type { Terrain } from "../city/terrain";
import { me, uni } from "../core/core";
import { type Around, rounds, type Visit } from "../traffic/rounds";
import { streets } from "./slush";
import { warmth } from "./warmth";
import rules from "./winter.json";

type Streets = Awaited<ReturnType<typeof streets>>;
export const winter = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  land: Terrain,
  around: Pick<Around, "deck" | "people">,
) => {
  let roads: Streets | null = null,
    heaps: ReturnType<typeof banks> | null = null,
    small: Awaited<ReturnType<typeof rounds>> | null = null,
    steam: ReturnType<typeof warmth> | null = null,
    asked = false,
    count = 0;
  const asks: [string, string, () => Visit | null][] = [];
  const start = async () => {
    const r = (roads = await streets(renderer));
    heaps = banks(scene, land, r.net, r.feet);
    steam = warmth(scene);
    small = await rounds(scene, r.feet, r.net.ways, { ...around, land, sweep: r.sweep });
    for (const one of asks) small.invite(...one);
  };
  return {
    swept: (...one: Parameters<Streets["sweep"]>) => roads?.sweep(...one),
    heaps: () => heaps,
    small: () => small?.boxes() ?? [],
    lends: (fleet: string, at: { x: number; y: number; face: number }) => small?.lends(fleet, at) ?? null,
    /** Lends a snow machine ("blower", "tractor", "sweeper") to another area; it appears once snow has lain. */
    invite: (...one: [id: string, paint: string, pose: () => Visit | null]): void => {
      asks.push(one);
      small?.invite(...one);
    },
    posts: (x: number, y: number) => small?.posts(x, y) ?? [],
    step: (snow: number, dt: number) => {
      const floor = around.deck(me.x, me.y) ?? land.height(me.x, me.y);
      if (floor !== null)
        uni.uFloor.value +=
          (floor - uni.uFloor.value) * (Math.abs(floor - uni.uFloor.value) > 3 ? 1 : Math.min(1, dt * 4));
      steam?.(snow);
      if (snow <= rules.least) {
        small?.step(dt, snow);
        return;
      }
      if (!asked) {
        asked = true;
        start().catch((e) => {
          console.warn("winter is not complete", String(e));
        });
      }
      roads?.step(me.x, me.y, uni.uT.value);
      small?.step(dt, snow);
      count += 1;
      if (count % 2) heaps?.step();
    },
  };
};
