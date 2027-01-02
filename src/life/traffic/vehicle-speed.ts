import { uni } from "../../base/core/runtime-globals.ts";
import { halts } from "../../place/street/street-life/driver-panic.ts";
import { hurry, manners } from "../../place/street/street-life/manners.ts";
import { rescue } from "../../place/street/street-life/rescue.ts";
import { slowest } from "./decorated-cars.ts";
import { spot } from "./lane-paths.ts";
import type { Ride } from "./ride.ts";
import { hold } from "./snow-plough.ts";
import rules from "./traffic.json" with { type: "json" };
import type { TrafficState } from "./traffic-state.ts";
import type { Turn } from "./vehicle-turn.ts";

const NOSES = 0.7,
  EDGES = 0.9,
  SHY = 2.2,
  SLAMS = 7.5;

const lead = (r: Ride, o: Ride): number => {
  const far = Math.hypot(o.x - r.x, o.y - r.y);
  if (far > 36) return far;
  let least = 1e9,
    at = far;
  for (let d = -12; d <= 40; d += 2) {
    const q = spot(r.path, Math.max(0, r.s + d)),
      ex = o.x - q.x,
      ey = o.y - q.y,
      e = Math.hypot(ex, ey);
    if (e < least) {
      least = e;
      at = d + Math.max(-2, Math.min(2, ex * q.dx + ey * q.dy));
    }
  }
  return at;
};
const pack = (r: Ride) => {
  const gang = r.crew?.gang ?? [],
    file = gang.indexOf(r),
    { stagger, apart } = rules.ploughs;
  if (file > 0) return hold(Math.min(...gang.slice(0, file).map((o) => lead(r, o))), stagger, apart);
  return gang.length > 1 && Math.hypot(gang[1].x - r.x, gang[1].y - r.y) > stagger * 3 ? 0.5 : 1;
};
const wished = (turn: Turn): number => {
  const { ride: r, bike, drawn, rule, path: p, wild, mid, soon, workPace } = turn;
  return Math.max(
    0.01,
    Math.min(
      Math.max(2, Math.min(mid.pace, spot(p, r.s + r.front + r.v * 1.1, 1, soon).pace)) *
        (r.fleet === "cars" && !r.meek && !r.after && Math.min(mid.pace, soon.pace) > (rule.turn ?? 0) + 0.5
          ? Math.max(hurry(r.own), uni.uT.value < (r.urged ?? 0) ? 1.25 : 0, r.call ? rescue.pace : 0)
          : 1) *
        (r.crew ? pack(r) : drawn ? drawn.pace : uni.uSeason.value.x > 0.5 ? 0.8 : 1) *
        (wild ? (mid.pace > (rule.turn ?? 0) + 0.5 ? wild.pace : 1.2) : 1),
      bike ? r.calm : workPace,
      wild?.top ?? Infinity,
      slowest(r.model),
      r.over ? (!r.halt && Math.abs(r.off - r.over) > EDGES ? NOSES : 6) : Infinity,
    ),
  );
};

export const vehicleSpeed = (state: TrafficState) => {
  const picksPull = (turn: Turn): void => {
    const { ride: r, bike, rule, nerve, wild } = turn;
    const wish = wished(turn),
      dv = r.v - r.lead,
      brake =
        rule.gap +
        Math.max(
          0,
          r.v * rule.headway * (wild?.close ?? 1) + (r.v * dv) / (2 * Math.sqrt(rule.accelerate * rule.brake)),
        ),
      slam = nerve !== null && halts(nerve) && !(bike && nerve.does === "starts" && r.v < SHY);
    turn.pull = r.turn
      ? 0
      : (r.blind ?? 0) > state.clock
        ? r.v > manners.bump.speed
          ? -1.5
          : 0.4
        : slam
          ? r.v > 0
            ? -SLAMS
            : 0
          : Math.max(
              -7,
              rule.accelerate * (wild?.pull ?? 1) * (1 - (r.v / wish) ** 4 - (brake / Math.max(r.gap, 0.3)) ** 2),
            );
  };
  return { picksPull };
};
