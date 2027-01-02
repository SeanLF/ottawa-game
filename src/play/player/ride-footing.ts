import { type Footing, footingOn } from "../rides/surface-needs.ts";
import ground from "./ground.json" with { type: "json" };
import { type Ride, rows } from "./move.ts";

interface State {
  on: Footing | null;
  time: number;
}

const observed = (was: State, now: Footing | null | undefined, dt: number, gone: number): State => {
  if (now === undefined) return was;
  const time = now === was.on ? 0 : was.time + dt;
  return time > (now === null ? gone : ground.footingSettle) ? { on: now, time: 0 } : { on: was.on, time };
};

export const rideFooting = () => {
  let state: State = { on: null, time: 0 };
  return {
    get now() {
      return state.on;
    },
    step: (ride: Ride, dt: number, sample: () => Parameters<typeof footingOn>[1]): void => {
      const row = ride === "walk" ? null : rows[ride];
      if (!row?.ground || !row.stroke) {
        state.on = null;
        return;
      }
      state = observed(state, footingOn(row.ground, sample()), dt, row.stroke.gone);
    },
  };
};
