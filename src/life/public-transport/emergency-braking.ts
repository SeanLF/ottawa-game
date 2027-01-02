import type { Moment } from "./timetable.ts";

export const braking = (was: Moment, dt: number, brake: number, edge: number, stops: Float64Array): Moment => {
  const slowing = Math.min(dt, was.v / brake),
    v = Math.max(0, was.v - brake * slowing),
    s = Math.min(edge, was.s + ((was.v + v) / 2) * slowing),
    speed = s >= edge ? 0 : v,
    stop = speed > 0 ? -1 : stops.findIndex((d) => d === s);
  return { s, v: speed, stop, door: speed === 0 ? 1 : 0 };
};
