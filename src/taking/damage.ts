import { Color } from "three";
import { me, uni } from "../core/core";
import type { Order, Person } from "../people/folk";
import { costOf, wronged } from "../harm/harm.ts";
import type { Ride } from "../traffic/traffic";
import type { Site } from "./index.ts";
import type { owners } from "./owners.ts";
import { dear } from "./makes.ts";
import { landing, rides } from "./taking.ts";

interface Out {
  p: Person /** Where his door is, from the middle of the car. */;
  door: { x: number; y: number };
  back: number | null;
}
const /** Seconds before he opens the door, and how long he tries. */ OPENS = 0.7,
  TRIES = 7,
  STILL = 0.3,
  DOOR = 0.6,
  INSIDE = 0.9,
  PUSHES = 9,
  STUCK = 25,
  WALKS = 1.4,
  LOST = 120,
  STAYS = new Set(["rides", "starts", "stands"]);
/** What he does to vehicles: each one goes on the bill once, for what it has suffered. Whoever drives it gets out and tells him, and then drives on. */
export const damage = (
  site: Site,
  of: {
    robbed: ReturnType<typeof owners>;
    bills: (car: object, cost: number, meant: boolean) => void;
    says: (p: Person, line: string) => void;
  },
) => {
  const holes = new WeakMap<object, number>(),
    waits = new Map<Ride, number>(),
    out = new Map<Ride, Out>();
  /** Only from a car with somebody in it who has not run away already. */
  const drives = (r: Ride): boolean =>
    r.fleet === "cars" &&
    !r.team &&
    !r.rider &&
    !r.call &&
    !r.left &&
    r.yard !== null &&
    (!r.nerve || STAYS.has(r.nerve.does) || (r.nerve.mild && r.nerve.does === "flees"));
  const opens = (r: Ride): void => {
    const crowd = site.crowd(),
      { model, own, x, y, z } = r,
      face = Math.atan2(r.dy, r.dx),
      at = landing({ x, y, face }, me, r.wide / 2 + DOOR, site.free),
      [id] = of.robbed.crew(model, own),
      p = crowd?.alight(
        id,
        { ...at, z, face: Math.atan2(at.y - y, at.x - x) },
        of.robbed.officer(model) ? "officer" : undefined,
      );
    if (!p) {
      site.street()?.released(r);
      return;
    }
    out.set(r, { p, door: { x: at.x - x, y: at.y - y }, back: null });
    of.says(p, of.robbed.hit(p, model, own, rides.takes[model]?.says ?? "car"));
  };
  return {
    step: (on: boolean): void => {
      const t = uni.uT.value,
        street = site.street(),
        crowd = site.crowd();
      for (const { car, by } of wronged.splice(0)) {
        if (!on) continue;
        if (by === "shot") holes.set(car, (holes.get(car) ?? 0) + 1);
        const { model = "", paint } = car as {
            model?: string /** A colour, a word for one, or a number on what has only a few coats. */;
            paint?: unknown;
          },
          coat = typeof paint === "string" ? paint : paint instanceof Color ? `#${paint.getHexString()}` : "";
        of.bills(
          car,
          Math.round((costOf(car.harm, holes.get(car) ?? 0) * dear(model, coat)) / 50) * 50,
          by !== "crash",
        );
        const ride = by === "shot" ? undefined : street?.rides.find((r) => r === car);
        if (!ride || out.has(ride) || waits.has(ride) || !drives(ride)) continue;
        ride.halt = { until: Infinity, as: "bumped" };
        waits.set(ride, t);
      }
      if (!street || !crowd) return;
      for (const [r, since] of waits) {
        if (t - since < OPENS || (r.v > STILL && t - since < TRIES)) continue;
        waits.delete(r);
        if (!street.rides.includes(r)) continue;
        if (drives(r) && r.v <= STILL && on) opens(r);
        else if (r.halt?.as === "bumped") street.released(r);
      }
      for (const [r, one] of out) {
        if (!street.rides.includes(r)) {
          out.delete(r);
          continue;
        }
        if (!crowd.people.includes(one.p)) {
          out.delete(r);
          street.released(r);
          continue;
        }
        if (Math.hypot(r.x - me.x, r.y - me.y) > LOST) {
          out.delete(r);
          street.clears(r);
        }
      }
    },
    /** Back to his car, when he has said all he had to say. */
    order: (p: Person): Order | null => {
      for (const [r, one] of out) {
        if (one.p !== p) continue;
        const t = uni.uT.value,
          since = (one.back ??= t),
          dx = r.x + one.door.x - p.x,
          dy = r.y + one.door.y - p.y;
        return Math.hypot(dx, dy) < INSIDE || t - since > STUCK
          ? { act: "stand", gone: true, into: true }
          : { act: "walk", pace: WALKS, to: [dx, dy], keep: true, into: t - since > PUSHES };
      }
      return null;
    },
    /** Its driver stands in the street. */
    empty: (r: Ride): boolean => out.has(r),
  };
};
