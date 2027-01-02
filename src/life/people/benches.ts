import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { layers, world } from "../../base/core/world-settings.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { day } from "../../place/street/daily-schedule/index.ts";
import { seatKey, sitterGone } from "../../place/street/sitting/hidden-sitters.ts";
import { banks, type Seat, SITS } from "../../place/street/sitting/seat-registry.ts";
import { chillOf } from "./clothes.ts";
import { kindFor } from "./habits.ts";
import { company } from "./instanced-people.ts";
import { benchesOf, type Rester, resting } from "./resting.ts";

const FAR = 60,
  MOVED = 6,
  MOST = 24;
export const benches = async (scene: THREE.Scene, turns: () => number = () => 0) => {
  const crowd = await company(scene),
    { all, grown } = crowd,
    ids = all.slice(0, grown).map((k) => k.id),
    dry = (): boolean => skies().rain <= 0.05 && world.get().game === "none" && layers().people;
  let here: (Rester & { kind: number; id: string; size: number; key: string })[] = [],
    looked = [1e9, 1e9, -1, 0];
  const look = (hour: number, month: number, slot: number): void => {
    looked = [me.x, me.y, slot, turns()];
    const seats: Seat[] = me.lift > FAR ? [] : [...(banks.get("kit")?.near(me.x, me.y, FAR) ?? [])],
      taken = new Set<number>();
    here = resting(benchesOf(seats), { hour, chill: chillOf(month, skies().snow), free: day().kind !== "work" })
      .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))
      .slice(0, MOST)
      .map((r) => {
        const kind = kindFor(r.as, ids, grown, taken, r.own / 4096);
        taken.add(kind);
        return {
          ...r,
          z: r.z - SITS,
          kind,
          id: all[kind].id,
          size: 0.96 + (r.own % 9) / 120,
          key: seatKey("rests", r.x, r.y, r.own),
        };
      });
  };
  banks.set("rests", { near: () => [], sat: () => (dry() ? here : []) });
  return (): void => {
    const { hour, month } = world.get(),
      slot = Math.floor(hour * 6) + month * 1000 + (me.dream ? 1e5 : 0) + (past() ? 2e5 : 0);
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) > MOVED || looked[2] !== slot || looked[3] !== turns())
      look(hour, month, slot);
    if (!here.length || !dry()) return;
    crowd.begin();
    const now = uni.uT.value;
    for (const { x, y, z, face, own, kind, as, size, key } of here) {
      if (sitterGone(key, now)) continue;
      const [first, count, fps] = all[kind].acts.sit;
      crowd.put(
        kind,
        x,
        y,
        z,
        face,
        size,
        [first, count, fps * (0.85 + (own % 7) * 0.03), own % count],
        own,
        0,
        0,
        as === "old",
      );
    }
  };
};
