import type * as THREE from "three";
import { still, uni } from "../core";
import { day } from "../day";
import { past } from "../old/shader";
import { world } from "../world";
import { pastHour, secondOf, type Show } from "./clock";
import rows from "./shows.json";

type Runs = (t: number | null) => void;
interface Up { show: Show; bring: () => Promise<(scene: THREE.Object3D) => Promise<Runs>>; runs: Runs | null; asked: boolean; since: number | null }
/** So long before its hour a show is fetched, and `?show=95` stops it at a second of its own for a picture. */
const EARLY = 0.2, held = (): number | null => { const at = still ? new URLSearchParams(location.search).get("show") : null; return at === null ? null : Number(at); };
/** What happens in the sky on some days, at its hour: fetched only then. */
export const shows = (scene: THREE.Object3D): (() => void) => {
  const all: Up[] = [{ show: rows.snowbirds, bring: () => import("./flock").then((m) => m.flock) }, { show: rows.fireworks, bring: () => import("./sparks").then((m) => m.fireworks) }].map((s) => ({ ...s, runs: null, asked: false, since: null }));
  return () => {
    const { month, hour, now } = world.get(), { day: date } = day();
    for (const up of all) {
      const { days, from } = up.show, due = !past() && days.some(([m, d]) => m === month && d === date) && hour > from - EARLY && hour < from + EARLY * 2;
      if (due && !up.asked) { up.asked = true; up.bring().then((make) => make(scene)).then((runs) => { up.runs = runs; }, (e: unknown) => { console.warn("no show", String(e)); }); }
      if (!up.runs) continue;
      const t = due ? secondOf(up.show, { month, day: date, hour, now }, up.since === null ? 0 : uni.uT.value - up.since, pastHour(new Date())) : null;
      if (t === null) up.since = null; else up.since ??= uni.uT.value;
      up.runs(t === null ? null : held() ?? t);
    }
  };
};
