import { uni } from "../../../base/core/runtime-globals.ts";
import { headingTo } from "../../../life/people/steer.ts";
import type { Spot } from "..";
import type { Horde } from "./horde-entries.ts";
import { fanned, outOf, round } from "./zombie-ai.ts";
import { ACTS } from "./zombie-animations.ts";
import { type Being, isDog, type Mind, roll } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const DASH = 4,
  FREES = 5,
  CLOSE = 0.8,
  NEAR = 3,
  BEATS = 1.6,
  HURRY = 1.5;

interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
}
export type Chased = { pace: number; to?: [number, number] };

const facing = (m: Mind): [number, number] => [Math.cos(m.heading), Math.sin(m.heading)];

const unsticks = ({ minds }: Needs, b: Being, m: Mind, goal: Spot | null, pace: number): Chased | null => {
  const out = outOf(b.x, b.y, minds.free);
  if (out !== null) {
    m.heading = out;
    return { pace, to: facing(m) };
  }
  if (m.stuck >= 3) {
    if (m.stuck >= 3 + FREES) m.stuck = 0;
    else if (goal) {
      m.heading =
        headingTo(
          b.x,
          b.y,
          round(Math.atan2(goal.y - b.y, goal.x - b.x), uni.uT.value / FREES + b.own),
          m.heading,
          minds.free,
          0.8,
        ) ?? m.heading;
      return { pace, to: facing(m) };
    }
  }
  return null;
};

const closes = ({ setting: { sorts }, minds, coming }: Needs, b: Being, m: Mind, goal: Spot, pace: number): Chased => {
  const far = Math.hypot(goal.x - b.x, goal.y - b.y),
    straight = Math.atan2(goal.y - b.y, goal.x - b.x);
  if (far < CLOSE * m.kind.reach) {
    m.heading = straight;
    return { pace: 0.02, to: facing(m) };
  }
  const leads = m.prey === "player" && far > NEAR ? coming().way(b.x, b.y) : null,
    way = headingTo(
      b.x,
      b.y,
      fanned(leads ?? straight, straight, far, uni.uT.value < m.quick ? 0.5 : roll(b, 0.437)),
      m.heading,
      minds.free,
    );
  if (way === null) {
    m.stuck += 0.02;
    return { pace };
  }
  m.heading = way;
  return { pace: far < DASH ? pace * (isDog(b) ? 1.7 : sorts[m.sort].rushes) : pace, to: facing(m) };
};

export const zombieChase =
  (needs: Needs) =>
  (b: Being, m: Mind): Chased => {
    const goal = m.prey ? needs.minds.spotOf(m.prey) : null,
      { speed } = ACTS[m.walk],
      more = uni.uT.value < m.quick ? HURRY : 1,
      pace = (isDog(b) ? m.pace : Math.min(m.pace, speed * BEATS * b.size)) * more;
    const stuck = unsticks(needs, b, m, goal, pace);
    if (stuck) return stuck;
    return goal ? closes(needs, b, m, goal, pace) : { pace };
  };
