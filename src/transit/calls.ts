import type { Trip } from "./timetable.ts";

export interface Call {
  trip: Trip;
  k: number;
  time: number;
  eager: number;
}
export const calls = (trips: Trip[]): Map<number, Call[]> => {
  const out = new Map<number, Call[]>();
  for (const trip of trips)
    trip.stops.slice(0, -1).forEach((stop, k) => {
      const list = out.get(stop) ?? [];
      if (!list.length) out.set(stop, list);
      list.push({ trip, k, time: trip.times[k], eager: (((trip.id * 0.754877 + k * 0.56984) % 1) + 1) % 1 });
    });
  for (const list of out.values()) list.sort((a, b) => a.time - b.time);
  return out;
};
export const expected = (list: Call[], clock: number, ahead: number): Call[] =>
  list.filter((c) => c.time > clock && c.time - clock < ahead * (0.25 + 0.75 * c.eager));
