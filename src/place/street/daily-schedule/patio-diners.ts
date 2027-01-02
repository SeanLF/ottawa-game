import type * as THREE from "three";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { skies } from "../../nature/sky/live-sky.ts";
import { seatKey, sitterGone } from "../sitting/hidden-sitters.ts";
import { banks } from "../sitting/seat-registry.ts";
import { lingers } from "./door-traffic.ts";
import { day } from "./index.ts";
import { type Seat, seated, type Table } from "./seating.ts";

const FAR = 70,
  MOST = 24,
  MOVED = 6;
export const terrace = async (
  scene: THREE.Scene,
  tables: () => Table[],
  height: (x: number, y: number) => number | null,
  turns: () => number = () => 0,
) => {
  const crowd = await company(scene),
    { all, grown } = crowd;
  let near: (Seat & { kind: number; id: string; size: number; z: number; key: string })[] = [],
    looked = [1e9, 1e9, -1, 0],
    dream = -1;
  const served = (): boolean => near.length > 0 && world.get().game === "none" && skies().rain <= 0.05;
  banks.set("terraces", { near: () => [], sat: () => (served() ? near : []) });
  return {
    here: (): readonly Seat[] => near,
    step: (): void => {
      const { hour, month } = world.get(),
        slot = Math.floor(hour * 6) + month * 1000;
      if (
        Math.hypot(looked[0] - me.x, looked[1] - me.y) > MOVED ||
        looked[2] !== slot ||
        looked[3] !== turns() ||
        dream !== me.dream
      ) {
        looked = [me.x, me.y, slot, turns()];
        dream = me.dream;
        const d = day(),
          share =
            me.dream || me.lift > 60 ? 0 : Math.max(lingers("food", d, hour, 0), lingers("night", d, hour, 0)) * 0.85,
          away = (s: { x: number; y: number }): number => Math.hypot(s.x - me.x, s.y - me.y);
        near =
          share < 0.03
            ? []
            : seated(
                tables().filter((t) => away(t) < FAR),
                share,
              )
                .flatMap((one) => {
                  const kind = one.own % grown,
                    z = height(one.x, one.y);
                  return z === null
                    ? []
                    : [
                        {
                          ...one,
                          kind,
                          id: all[kind].id,
                          size: 0.95 + (one.own % 11) / 120,
                          z,
                          key: seatKey("terraces", one.x, one.y, one.own),
                        },
                      ];
                })
                .sort((a, b) => away(a) - away(b))
                .slice(0, MOST);
      }
      if (!served()) return;
      crowd.begin();
      const t = uni.uT.value;
      for (const { x, y, face, own, kind, size, z, key } of near) {
        if (sitterGone(key, t)) continue;
        const [first, count, fps] = all[kind].acts.sit ?? all[kind].acts.stand;
        crowd.put(kind, x, y, z, face, size, [first, count, fps * (0.9 + (own % 7) * 0.03), own % count], own);
      }
    },
  };
};
