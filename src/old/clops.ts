import { me } from "../core/core";
import type { Gait } from "../rides/gaits.ts";
import type { Team } from "./teams";

const HEARS = 28,
  LONG: Record<Gait, number> = { stand: 0, walk: 1.62, trot: 2.55, gallop: 3.96 };
/** The hooves before the carriages and horse trams near him: two beats at a time, twice a stride at a walk and once at a trot, in step with the legs. */
export const clops = (
  rides: readonly { team?: Team; v: number }[],
  beat: (at: { x: number; y: number }, lasts: number) => void,
): void => {
  for (const { team, v } of rides) {
    if (!team || team.gone || v < 0.4) continue;
    const { now, stride } = team.gait,
      pairs = now === "walk" ? 2 : 1,
      k = Math.floor(stride * pairs);
    if (k === team.beat) continue;
    team.beat = k;
    if (Math.abs(team.x - me.x) + Math.abs(team.y - me.y) < HEARS) beat(team, LONG[now] / v / pairs);
  }
};
