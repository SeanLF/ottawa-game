import { past } from "../../base/core/old-city-check.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { hailed, hails, NODS } from "../../place/street/sitting/greetings.ts";
import { rescue } from "../../place/street/street-life/rescue.ts";
import { collection, collectionPace, works } from "../../place/street/street-life/works.ts";
import { spot } from "./lane-paths.ts";
import type { patrolStops } from "./patrol-stops.ts";
import type { Ride } from "./ride.ts";
import type { rightOfWay } from "./right-of-way.ts";
import { EASY } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

const WAITED = 6,
  SEES = 0.9,
  KERB = 9,
  FORGETS = 32,
  HALTS = 0.5,
  SLOWS = 48;

const until = (r: Ride): number => {
  const { call } = r,
    [way, forth] = call!.route[call!.route.length - 1],
    key = way * 2 + Number(forth),
    k = r.legs.findIndex((l) => l.key === key),
    leg = r.legs[k];
  if (r.leg < call!.route.length - 1) return Infinity;
  if (!leg) return 0;
  if (call!.rest === null) {
    let least = Infinity;
    for (let s = k ? r.legs[k - 1].end : 0; s < leg.end; s += 1) {
      const q = spot(r.path, s),
        e = Math.hypot(q.x - call!.x, q.y - call!.y);
      if (e < least) {
        least = e;
        call!.rest = leg.end - s + call!.stops;
      }
    }
  }
  return leg.end - (call!.rest ?? 0) - r.s;
};
const released = (r: Ride): void => {
  r.call = r.halt = undefined;
  r.over = 0;
};

interface Needs {
  yields: ReturnType<typeof rightOfWay>["yields"];
  strict: ReturnType<typeof patrolStops>["strict"];
}

export const vehicleErrands = (state: TrafficState, needs: Needs) => {
  const { yields, strict } = needs;
  const collects = (turn: Turn): void => {
    const { ride: r, nerve } = turn,
      leg = r.legs[0],
      clear =
        !!r.collection &&
        !r.left &&
        !r.halt &&
        !nerve &&
        !r.hit &&
        !r.turn &&
        !r.over &&
        leg.end - r.s - r.front > works.garbage.clearance &&
        r.gates.every(
          (g) => g.b < r.s + r.rear - works.garbage.clearance || g.a > r.s + r.front + works.garbage.clearance,
        );
    if (r.left && r.collection) r.collection = undefined;
    if (r.collection)
      r.collection = collection(r.collection, {
        clock: state.clock,
        speed: r.v,
        clear,
        luck: (r.own * 0.6180339887) % 1,
      });
    turn.clear = clear;
    turn.workPace = r.collection ? collectionPace(r.collection, clear) : Infinity;
  };
  const answersCall = (turn: Turn, { dt, tick }: Moment): void => {
    const { ride: r } = turn,
      rest = r.call && !r.call.there ? until(r) : Infinity;
    turn.rest = rest;
    if (r.call && !r.call.there) {
      r.call.held = r.v < 0.3 ? r.call.held + dt : 0;
      if ((tick + r.look) % 12 === 0) yields(r, r.call.held);
      if (rest < SLOWS / 2 && r.gap > rest && !r.halt && !r.over) r.halt = { until: Infinity, as: "called" };
      if (
        rest < 1 ||
        (r.call.held > rescue.stuck &&
          Math.hypot(r.call.x - r.x, r.call.y - r.y) < rescue.near * Math.min(2, r.call.held / rescue.stuck))
      ) {
        r.call.there = true;
        r.halt = { until: Infinity, as: "called" };
      }
    }
  };
  const stopsForHail = (turn: Turn, { dt }: Moment): void => {
    const { ride: r, team, far, rest } = turn,
      asks = uni.uT.value - (r.calls ?? -9) < 0.3,
      left3 =
        team && !r.left && !asks && far < 60 && (r.waited ?? 0) < WAITED
          ? hailed(hails.him, r, HALTS, KERB, undefined, r.nods ? NODS : SEES)
          : rest < SLOWS
            ? Math.max(0, rest)
            : null;
    turn.stops = asks || left3 !== null || r.halt !== undefined || r.collection?.until !== undefined;
    turn.eased = Math.sqrt(2 * EASY * Math.max(0, left3 ?? 0));
    r.nods = left3 !== null;
    if (team) r.waited = far > FORGETS ? 0 : (r.waited ?? 0) + (left3 !== null && r.v < 0.3 ? dt : 0);
  };
  const runsErrands = (turn: Turn, moment: Moment): void => {
    const { ride: r, team, far } = turn;
    collects(turn);
    answersCall(turn, moment);
    stopsForHail(turn, moment);
    if (!r.escape && r.fleet === "cars" && !team && !r.free && !past()) strict(r, far);
  };
  return { released, runsErrands };
};
