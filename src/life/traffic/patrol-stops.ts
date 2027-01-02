import { uni } from "../../base/core/runtime-globals.ts";
import type { horns } from "../../place/street/street-life/horns.ts";
import { fault, manners } from "../../place/street/street-life/manners.ts";
import type { knockedVehicles } from "./knocked-vehicles.ts";
import type { Ride, Way } from "./ride.ts";
import type { TrafficState } from "./traffic-state.ts";

const calm = (q: Ride): boolean => q.nerve.does === "rides" && !q.turn && !q.over && !q.left;

interface Needs {
  chance: () => number;
  rides: Ride[];
  ways: Way[];
  noise: ReturnType<typeof horns>;
  shove: ReturnType<typeof knockedVehicles>["shove"];
}

export const patrolStops = (state: TrafficState, needs: Needs) => {
  const { chance, rides, ways, noise, shove } = needs;
  const some = ([a, b]: number[]): number => a + chance() * (b - a);
  const endsHalt = (r: Ride): void => {
    if (r.halt && state.clock > r.halt.until) {
      r.meek ||= r.halt.as !== "aside";
      r.halt = undefined;
      r.over = 0;
      r.after = undefined;
    }
  };
  const chases = (r: Ride, o: Ride | undefined, far: number): void => {
    const { patrol } = manners;
    if (o && !rides.includes(o)) r.after = undefined;
    else if (
      o &&
      !o.halt &&
      far < patrol.sees &&
      o.v > 3 &&
      calm(r) &&
      calm(o) &&
      Math.hypot(o.x - r.x, o.y - r.y) < patrol.near &&
      r.legs[0].key === o.legs[0].key &&
      ways[o.legs[0].key >> 1].pace < 20 &&
      o.gates.every((g) => g.b < o.s + o.rear || g.a - o.s > patrol.free) &&
      r.gates.every((g) => g.b < r.s + r.rear || g.a - r.s > patrol.free)
    ) {
      const until = state.clock + some(patrol.lasts);
      o.halt = { until, as: "stopped" };
      r.halt = { until: until + 2.5, as: "patrol" };
      noise.horn(r, uni.uT.value, 0.9, false);
    }
  };
  const bumps = (r: Ride, far: number): void => {
    const { bump } = manners,
      by = r.by as Ride | null;
    if ((r.blind ?? 0) > state.clock) {
      if (r.gap > 0.3 || !by?.yard) {
        if (!by) r.blind = undefined;
        return;
      }
      const until = state.clock + some(bump.lasts);
      r.blind = undefined;
      shove(by, r.dx * bump.push, r.dy * bump.push, 0.6);
      r.v = 0;
      by.halt = { until, as: "bumped" };
      r.halt = { until: until + 3, as: "bumped" };
      noise.bump(r);
    } else if (
      state.clock - state.bumped > bump.again &&
      fault(r.own) === "dreams" &&
      by?.yard &&
      by.fleet === "cars" &&
      !by.halt &&
      !r.meek &&
      far < bump.sees &&
      r.v > 2 &&
      by.v < 1 &&
      r.gap < bump.from &&
      r.gap > 2 &&
      calm(r) &&
      calm(by)
    ) {
      state.bumped = state.clock;
      r.blind = state.clock + 6;
    }
  };
  const strict = (r: Ride, far: number): void => {
    const o = r.after;
    endsHalt(r);
    if (r.halt) {
      r.over = r.v > 0.1 && r.halt.as !== "bumped" ? -manners.patrol.aside : r.over;
      return;
    }
    chases(r, o, far);
    bumps(r, far);
  };
  return { strict };
};
