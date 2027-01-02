import { me } from "../../base/core/runtime-globals.ts";
import { ENDS } from "./crowd-limits.ts";
import type { CrowdState } from "./crowd-state.ts";
import { canters, type Gait, picks, slips } from "./gait.ts";
import { type keepingDistance, NOWAY } from "./keeping-distance.ts";
import type { Part, Person } from "./person.ts";
import type { Turn } from "./person-turn.ts";

const HORSE = 2.1;

interface Needs {
  distance: Pick<ReturnType<typeof keepingDistance>, "among" | "clearOf" | "open">;
  settle: (p: { x: number; y: number; z: number; face: number }, dt: number) => void;
}

export const personMounted = (state: CrowdState, needs: Needs) => {
  const { distance, settle } = needs;
  const { among, clearOf, open } = distance;
  const slidesOn = (p: Person, g: Gait, dt: number): void => {
    const to = g.v
      ? slips(p.x, p.y, Math.cos(p.face) * g.v * dt, Math.sin(p.face) * g.v * dt, clearOf(p.x, p.y) ? clearOf : open)
      : null;
    if (to) {
      p.x = to[0];
      p.y = to[1];
      if (!to[2]) g.v *= 1 - Math.min(1, dt * 5);
    } else g.v = 0;
  };
  const ridesOn = ({ p, order, dt }: Turn, part: Part): void => {
    const g = part.gait,
      pace = order?.pace ?? 0,
      was = p.face;
    state.self = p;
    state.headed = Math.atan2(state.gy, state.gx);
    if (pace > ENDS) state.headed = picks(p.x, p.y, state.headed, p.face, g.v, clearOf);
    const free = pace > ENDS ? among(p, part, state.headed, pace, me.lift < 3 ? HORSE : 0, true) : NOWAY,
      along = Math.hypot(free.x, free.y);
    p.face = canters(g, p.face, along > ENDS ? Math.atan2(free.y, free.x) : state.headed, along, dt);
    (part.hoofs ??= { now: "stand", was: "stand", turns: 0 }).turns = dt > 0 ? (p.face - was) / dt : 0;
    slidesOn(p, g, dt);
    settle(p, dt);
  };
  return { ridesOn };
};
