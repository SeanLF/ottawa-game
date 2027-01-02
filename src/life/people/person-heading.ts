import { uni } from "../../base/core/runtime-globals.ts";
import type { CrowdState } from "./crowd-state.ts";
import type { keepingDistance } from "./keeping-distance.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { peopleArriving } from "./people-arriving.ts";
import type { Part, Person } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { berth, WIDEST } from "./personal-space.ts";
import { headingTo } from "./steer.ts";
import { isLow } from "./unhoused.ts";
import { closed, passing, track, veer } from "./veer.ts";
import { clears } from "./walking-together.ts";
import { spot, type Way } from "./ways.ts";

type Distance = ReturnType<typeof keepingDistance>;

interface Needs {
  back: ReturnType<typeof ordersToPeople>["back"];
  distance: Pick<Distance, "about" | "open" | "push">;
  next: ReturnType<typeof peopleArriving>["next"];
  parts: WeakMap<Person, Part>;
  people: Person[];
  ways: Way[];
}

export const personHeading = (state: CrowdState, needs: Needs) => {
  const { back, distance, next, parts, people, ways } = needs;
  const { about, open, push } = distance;
  const goalAt: [number, number, number, number] = [0, 0, 0, 0];
  const aimsOnward = (p: Person, w: Way): boolean => {
    const [x, y, dx, dy] = spot(w, p.forth ? p.s : w.long - p.s, goalAt),
      sign = p.forth ? 1 : -1;
    state.gx = x + dy * sign * p.side - p.x;
    state.gy = y - dx * sign * p.side - p.y;
    state.headed = Math.atan2(dy * sign, dx * sign);
    return (state.gx * dx + state.gy * dy) * sign > Math.max(1, 0.9 * Math.abs(state.gx * dy - state.gy * dx));
  };
  const looksAlongWay = ({ p, order }: Turn): void => {
    let w = ways[p.way];
    state.gx = state.gy = 0;
    for (let tries = 0; tries < 12 && !order?.to; tries += 1) {
      if (aimsOnward(p, w)) break;
      p.s += 0.35;
      if (p.s > w.long) {
        next(p, order?.from);
        w = ways[p.way];
      }
    }
    if (order?.to) [state.gx, state.gy] = order.to;
    const far = Math.hypot(state.gx, state.gy) || 1;
    state.gx /= far;
    state.gy /= far;
  };
  const keepsOffPeople = ({ p, order }: Turn): void => {
    for (const o of people)
      if (o !== p && Math.abs(o.x - p.x) < WIDEST && Math.abs(o.y - p.y) < WIDEST) {
        const other = parts.get(o);
        if (other?.lead !== p)
          push(
            p.x - o.x,
            p.y - o.y,
            berth(
              { walks: o.pace > 0, lies: other?.told?.lies === true || isLow(other?.shown ?? "") },
              order?.ill !== undefined,
            ),
            1.3,
          );
      }
  };
  const steersClear = (turn: Turn, walks: Part | null): void => {
    const { p, part, order, flee } = turn;
    if (flee) {
      state.gx += flee[0];
      state.gy += flee[1];
    }
    if (order?.from) push(p.x - order.from.x, p.y - order.from.y, passing(part?.track, uni.uT.value) ? 2.5 : 7, 1.6);
    if (!walks && !order?.mount) {
      for (const q of about(p)) push(p.x - q.x, p.y - q.y, q.r + 0.75, 2.6);
      keepsOffPeople(turn);
    }
    if (p.shy) [state.gx, state.gy] = clears(state.gx, state.gy, p, p.shy);
  };
  const headsFor = ({ p, part, order, told }: Turn): number => {
    const runs =
      part && order && told?.act === "jog" && !order.into
        ? (part.track = track(part.track, p.x, p.y, uni.uT.value, p.own))
        : null;
    if (runs && closed(runs, uni.uT.value) && !order?.to) back(p);
    const want = Math.atan2(state.gy, state.gx) + (runs ? veer(runs, uni.uT.value) : 0);
    return runs ? (headingTo(p.x, p.y, want, p.face, open) ?? want) : want;
  };
  return { looksAlongWay, steersClear, headsFor };
};
