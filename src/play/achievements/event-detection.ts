import type { Event } from "../../base/core/game-events.ts";

export interface Place {
  name: string;
  x: number;
  y: number;
  far: number;
}
export interface Sight {
  t: number;
  x: number;
  y: number;
  lift: number;
  tilt: number;
  ride: string;
  season: string;
  snowing: number;
  out: boolean;
}
export interface Memory {
  t: number;
  x: number;
  y: number;
  far: number;
  way: string;
  asked: number;
  sky: number;
  still: number;
  snow: number;
  ride: string;
  season: string;
  place: string;
}
const STEP = 25,
  FASTEST = 130,
  AFOOT = 20,
  UP = 0.6,
  HIGH = 20,
  FLIES = 3,
  SNOWS = 0.15;
export const begun = ({ t, x, y }: Sight): Memory => ({
  t,
  x,
  y,
  far: 0,
  way: "walk",
  asked: t,
  sky: 0,
  still: 0,
  snow: 0,
  ride: "walk",
  season: "",
  place: "",
});
export const watch = (was: Memory, now: Sight, places: readonly Place[]): { memory: Memory; events: Event[] } => {
  const dt = Math.min(0.5, now.t - was.t),
    went = Math.hypot(now.x - was.x, now.y - was.y),
    events: Event[] = [],
    way = now.ride === "walk" && now.lift > FLIES ? "air" : now.ride,
    jumped = went > (way === "walk" ? AFOOT : FASTEST) * Math.max(dt, 0.05);
  const m: Memory = {
    ...was,
    t: now.t,
    x: now.x,
    y: now.y,
    way,
    sky: now.out && now.tilt > UP ? was.sky + dt : 0,
    still: went < 0.01 ? was.still + dt : 0,
    snow: now.out && now.snowing > SNOWS ? was.snow + dt : 0,
  };
  const add = (what: Event["what"], kind: string, much: number): void => {
    events.push({ what, kind, much });
  };
  if (way !== was.way && was.far > 0) {
    add("rode", was.way, was.far);
    m.far = 0;
  }
  if (!jumped) m.far += went;
  if (m.far >= STEP) {
    add("rode", way, m.far);
    m.far = 0;
  }
  if (now.ride !== was.ride) {
    m.ride = now.ride;
    if (now.ride !== "walk") add("mounted", now.ride, 1);
  }
  if (now.t - was.asked < 1) return { memory: m, events };
  m.asked = now.t;
  if (m.sky >= 1) add("sky", "", m.sky);
  if (m.still >= 1) add("still", "", m.still);
  if (m.snow >= 1) add("snow", "", m.snow);
  if (now.lift > HIGH) add("high", "", now.lift);
  if (now.out && now.season !== was.season) {
    m.season = now.season;
    add("season", now.season, 1);
  }
  const place = now.lift > HIGH ? "" : (places.find((p) => Math.hypot(p.x - now.x, p.y - now.y) < p.far)?.name ?? "");
  if (place !== was.place) {
    m.place = place;
    if (place) add("place", place, 1);
  }
  return { memory: m, events };
};
