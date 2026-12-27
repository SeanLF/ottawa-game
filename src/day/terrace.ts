import type * as THREE from "three";
import { company } from "../people/bodies";
import { me } from "../core/core";
import { banks } from "../seats/places.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { lingers } from "./doors";
import { day } from "./index";
import { type Seat, seated, type Table } from "./seated";

const FAR = 70,
  MOST = 24,
  MOVED = 6;
/** People on the chairs of the terraces while the kitchens and bars are open and it is dry; the nearest `MOST` are drawn, together with the people of the street. */
export const terrace = async (
  scene: THREE.Scene,
  tables: () => Table[],
  height: (x: number, y: number) => number | null,
  /** Another number whenever a table went or came back. */ turns: () => number = () => 0,
) => {
  const crowd = await company(scene),
    { all, grown } = crowd;
  let near: Seat[] = [],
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
                .sort((a, b) => away(a) - away(b))
                .slice(0, MOST);
      }
      if (!served()) return;
      crowd.begin();
      for (const { x, y, face, own } of near) {
        const kind = own % grown,
          [first, count, fps] = all[kind].acts.sit ?? all[kind].acts.stand,
          z = height(x, y);
        if (z !== null)
          crowd.put(
            kind,
            x,
            y,
            z,
            face,
            0.95 + (own % 11) / 120,
            [first, count, fps * (0.9 + (own % 7) * 0.03), own % count],
            own,
          );
      }
    },
  };
};
