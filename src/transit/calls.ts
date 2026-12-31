import type { Trip } from "./timetable.ts";

export interface Call {
  trip: Trip;
  k: number;
  time: number;
  eager: number;
}
export const calls = (trips: Trip[]): ((stop: number) => Call[]) => {
  const passing = new Map<number, number[]>(),
    made = new Map<number, Call[]>();
  trips.forEach((trip, t) => {
    trip.stops.slice(0, -1).forEach((stop, k) => {
      const list = passing.get(stop);
      if (list) list.push(t, k);
      else passing.set(stop, [t, k]);
    });
  });
  return (stop) => {
    const had = made.get(stop);
    if (had) return had;
    const at = passing.get(stop) ?? [],
      list: Call[] = [];
    for (let q = 0; q < at.length; q += 2) {
      const trip = trips[at[q]],
        k = at[q + 1];
      list.push({ trip, k, time: trip.times[k], eager: (((trip.id * 0.754877 + k * 0.56984) % 1) + 1) % 1 });
    }
    list.sort((a, b) => a.time - b.time);
    made.set(stop, list);
    return list;
  };
};
export const expected = (list: Call[], clock: number, ahead: number): Call[] =>
  list.filter((c) => c.time > clock && c.time - clock < ahead * (0.25 + 0.75 * c.eager));
