import { uni } from "../../base/core/runtime-globals.ts";
import { apart, nextGate } from "../../place/ground/roads/junctions.ts";
import { rescue } from "../../place/street/street-life/rescue.ts";
import { heeds } from "../../place/street/street-life/yield-rules.ts";
import { spot } from "./lane-paths.ts";
import type { Discs, Ride, Spot, Way } from "./ride.ts";
import { AHEAD, BESIDE, CELL } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";

interface Needs {
  rides: Ride[];
  ways: Way[];
  state: TrafficState;
  chance: () => number;
  at: Spot;
  discs: Discs;
  nose: Spot;
  young: () => boolean;
}
const ROOMY = 2;
export const rightOfWay = ({ rides, ways, state, chance, at, discs, nose, young }: Needs) => {
  const yields = (
    from: {
      x: number;
      y: number;
      dx: number;
      dy: number;
      all?: boolean;
    },
    held = 0,
  ): void => {
    for (const r of rides) {
      const ex = r.x - from.x,
        ey = r.y - from.y,
        along = ex * from.dx + ey * from.dy,
        gate = r.gates[0];
      if (
        r === from ||
        r.fleet !== "cars" ||
        r.call ||
        r.free ||
        r.left ||
        r.turn ||
        (r.halt && r.halt.as !== "aside") ||
        along < 3 ||
        along > rescue.ahead * (from.all ? 1.5 : 1) ||
        Math.abs(ey * from.dx - ex * from.dy) > (from.all ? rescue.road : rescue.corridor)
      )
        continue;
      const same = r.dx * from.dx + r.dy * from.dy;
      if (same < 0.5 && !(from.all && same < -0.5)) continue;
      if (
        held > rescue.stuck / 2 ||
        ways[r.way].lanes[0] + ways[r.way].lanes[1] < 2 ||
        (gate && (gate.held || gate.a - r.s - r.front < rescue.gate))
      ) {
        if (r.halt) {
          r.halt = undefined;
          r.over = 0;
        }
        r.urged = uni.uT.value + rescue.stuck;
      } else if (uni.uT.value > (r.urged ?? 0)) r.halt = { until: state.clock + rescue.stands, as: "aside" };
    }
  };
  const notices = (r: Ride): boolean => {
    const e = (r.eyes ??= {
        since: state.clock,
        last: state.clock,
        slow: heeds(Boolean(r.team), chance(), chance()),
        honks: false,
      }),
      was = state.clock - e.since > e.slow;
    if (state.clock - e.last > 3) e.since = state.clock;
    e.last = state.clock;
    const is = state.clock - e.since > e.slow;
    if (is && (!was || e.since === state.clock) && r.v > 3 && !r.team) e.honks = true;
    return is;
  };
  const see = (r: Ride) => {
    const p = r.path,
      from = r.s + r.front,
      gate = nextGate(r),
      halt = gate ? gate.a - from : Infinity,
      end = Math.min(AHEAD, 7 + r.v * 2.6);
    spot(p, from, 1, nose);
    r.gap = halt < end ? Math.max(0.1, halt) : 99;
    r.lead = 0;
    r.by = null;
    r.him = r.stuck = false;
    for (let d = 0.8, k = nose.k; d <= Math.min(end, halt); d += 1.7) {
      k = spot(p, from + d, k, at).k;
      if (r.over) {
        at.x -= at.dy * r.over;
        at.y += at.dx * r.over;
      }
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q];
            const mate = o.who && "crew" in o.who ? o.who : null;
            if (
              o.who === r ||
              (mate && r.crew && mate.crew === r.crew && r.crew.gang.indexOf(mate) > r.crew.gang.indexOf(r))
            )
              continue;
            const ex = o.x - at.x,
              ey = o.y - at.y,
              side = Math.abs(ex * at.dy - ey * at.dx),
              along = ex * at.dx + ey * at.dy;
            if (
              Math.abs(along) > 1.7 ||
              apart(o.z - r.z, d) ||
              side > o.r + r.wide / 2 + (o.who ? 0.15 : r.over ? BESIDE : 0.5)
            )
              continue;
            if (o.him && !notices(r) && !young()) continue;
            const same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
            const past = o.who ? (o.who.x - r.x) * (r.dx + o.who.dx) + (o.who.y - r.y) * (r.dy + o.who.dy) : 1;
            if (
              o.who &&
              ((same < -0.3 && side > 0.9) ||
                (same > 0.5 && (past < 0 || (past === 0 && mate && rides.indexOf(mate) > rides.indexOf(r)))))
            )
              continue;
            r.gap = Math.max(0.05, d + along - o.r - (o.him ? ROOMY : 0));
            r.lead = o.who && same > 0.3 ? o.who.v * same : 0;
            r.by = o.who;
            r.him = o.him;
            r.stuck = o.stuck;
            return;
          }
    }
  };
  return { yields, see };
};
