import { me } from "../../../base/core/runtime-globals.ts";
import type { Gait } from "../../../play/rides/gaits.ts";
import type { Team } from "./horse-teams.ts";

const HEARS = 28,
  LONG: Record<Gait, number> = { stand: 0, walk: 1.62, trot: 2.55, gallop: 3.96 };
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
