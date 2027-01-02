import { PUBLIC } from "../../base/core/public-paths.ts";
import rules from "./rules.json" with { type: "json" };
import { fits, fresh } from "./schedule-keeping.ts";
import { nearest, type Path, type Trip, when } from "./timetable.ts";

export interface Report {
  x: number;
  y: number;
  at: number;
}
export interface Answer {
  now: number;
  cars: [trip: number, x: number, y: number, at: number][];
}
const OFF = 45,
  zone = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
export const clockOf = (epoch: number): number => {
  const part = Object.fromEntries(zone.formatToParts(new Date(epoch * 1000)).map((p) => [p.type, Number(p.value)]));
  return part.hour * 3600 + part.minute * 60 + part.second + (epoch % 1);
};
export const lateness = (trip: Trip, path: Path, r: Report, now: number, clock: number): number | null => {
  if (!fresh(r.at, now)) return null;
  const { s, off } = nearest(path, r.x, r.y),
    late = clock - (now - r.at) - when(trip, path, s);
  return off < OFF && fits(late) ? late : null;
};
export const reports = (heard: (r: Map<number, Report>) => void) => {
  let asked = -Infinity,
    busy = false;
  return (now: number) => {
    if (PUBLIC || busy || now - asked < rules.live.every) return;
    asked = now;
    busy = true;
    fetch("/live")
      .then((r) => {
        if (!r.ok) throw new Error(`/live ${r.status}`);
        return r.json() as Promise<Answer>;
      })
      .then(
        (a) => heard(new Map(a.cars.map(([trip, x, y, at]) => [trip, { x, y, at }]))),
        (e) => {
          console.warn("no live buses", String(e));
        },
      )
      .finally(() => {
        busy = false;
      });
  };
};
