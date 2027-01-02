import type { Ride } from "./ride.ts";
import { EASY } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

interface Needs {
  young: () => boolean;
  ram: { struck: { least: number } };
}

export const vehicleAdvance = (state: TrafficState, needs: Needs) => {
  const { young, ram } = needs;
  const recovers = (r: Ride, hit: NonNullable<Ride["hit"]>, dt: number): void => {
    const stops = Math.exp(-3.2 * dt);
    hit.x += hit.vx * dt;
    hit.y += hit.vy * dt;
    hit.vx *= stops;
    hit.vy *= stops;
    if (state.clock < hit.until) {
      r.v = 0;
      r.wait = 0;
    } else {
      const eases = Math.exp(-0.9 * dt);
      hit.x *= eases;
      hit.y *= eases;
      if (Math.hypot(hit.x, hit.y) < 0.03) r.hit = undefined;
    }
  };
  const changesSpeed = ({ ride: r, rule, stops, eased, pull }: Turn, dt: number): void => {
    r.v = Math.max(0, r.v + (stops ? Math.min(pull, r.v > eased ? -EASY * 1.25 : pull) : pull) * dt);
    if (stops && eased < 1 && r.v < 0.3) r.v = 0;
    if (
      r.gap < rule.gap * 0.8 &&
      r.lead < 0.3 &&
      !((r.blind ?? 0) > state.clock) &&
      (!r.him || young() || r.v < ram.struck.least)
    )
      r.v = Math.min(r.v, r.gap * 0.5);
    r.gap -= Math.max(0, r.v - r.lead) * dt;
    r.wait = r.v < 0.25 && !stops ? r.wait + dt : 0;
  };
  const travels = ({ ride: r, clear }: Turn, dt: number): void => {
    const travel = r.collection?.left !== undefined && clear ? Math.min(r.v * dt, r.collection.left) : r.v * dt;
    r.s += travel;
    if (r.collection?.left !== undefined) {
      r.collection.left = Math.max(0, r.collection.left - travel);
      if (clear && r.collection.left === 0) r.v = 0;
    }
  };
  const advances = (turn: Turn, { dt }: Moment): void => {
    const { ride: r } = turn,
      { hit } = r;
    turn.hit = hit;
    if (r.free) r.v = Math.max(0, r.free.m.vx * Math.cos(r.free.m.face) + r.free.m.vy * Math.sin(r.free.m.face));
    else if (!r.turn) {
      changesSpeed(turn, dt);
      if (hit) recovers(r, hit, dt);
      travels(turn, dt);
    }
  };
  return { advances };
};
