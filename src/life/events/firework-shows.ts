import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { still, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { day } from "../../place/street/daily-schedule/index.ts";
import rows from "./firework-shows.json" with { type: "json" };
import { pastHour, type Show, secondOf } from "./show-timing.ts";

export interface Spot {
  x: number;
  y: number;
}
type Runs = (t: number | null) => Spot | null;
interface Up {
  show: Show;
  bring: () => Promise<(scene: THREE.Object3D) => Promise<Runs>>;
  runs: Runs | null;
  asked: boolean;
  since: number | null;
}
const EARLY = 0.2,
  held = (): number | null => {
    const at = still ? new URLSearchParams(location.search).get("show") : null;
    return at === null ? null : Number(at);
  };
export const shows = (scene: THREE.Object3D): (() => (Spot & { t: number }) | null) => {
  const all: Up[] = [
    { show: rows.snowbirds, bring: () => import("./snowbird-smoke.ts").then((m) => m.flock) },
    { show: rows.fireworks, bring: () => import("./fireworks-render.ts").then((m) => m.fireworks) },
  ].map((s) => ({ ...s, runs: null, asked: false, since: null }));
  return () => {
    const { month, hour, now } = world.get(),
      { day: date } = day();
    let seen: (Spot & { t: number }) | null = null;
    for (const up of all) {
      const { days, from } = up.show,
        due =
          !past() && days.some(([m, d]) => m === month && d === date) && hour > from - EARLY && hour < from + EARLY * 2;
      if (due && !up.asked) {
        up.asked = true;
        up.bring()
          .then((make) => make(scene))
          .then(
            (runs) => {
              up.runs = runs;
            },
            (e: unknown) => {
              console.warn("no show", String(e));
            },
          );
      }
      if (!up.runs) continue;
      const t = due
        ? secondOf(
            up.show,
            { month, day: date, hour, now },
            up.since === null ? 0 : uni.uT.value - up.since,
            pastHour(new Date()),
          )
        : null;
      if (t === null) up.since = null;
      else up.since ??= uni.uT.value;
      const at = t === null ? null : (held() ?? t),
        over = up.runs(at);
      if (over && at !== null) seen = { ...over, t: at };
    }
    return seen;
  };
};
