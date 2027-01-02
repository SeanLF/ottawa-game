import { MathUtils } from "three";
import { KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { type Fly, flyers } from "../flying/flight-physics.ts";
import type { Drop } from "../flying/parachute-rules.ts";
import shots from "./shots.json" with { type: "json" };

interface Seat {
  back: number;
  up: number;
  wide: number;
}

interface FlightView {
  seat: Seat;
  surge: number;
  paced: number;
}

export const flightView = (): FlightView => {
  const { back, up, wide } = shots.fly;
  return { seat: { back, up, wide }, surge: 0, paced: 0 };
};

interface Air {
  back: number;
  up: number;
  feels: number;
}

export const flightRow = (fly: Fly, blown: boolean, drop: Pick<Drop, "act"> | null, jetKind: number | null): Air =>
  blown
    ? { ...flyers.jet, ...shots.flight.blast }
    : drop
      ? drop.act === "falls"
        ? shots.flight.freefall
        : shots.flight.parachute
      : jetKind !== null
        ? { ...flyers.jet, back: JETS[jetKind].view[0], up: JETS[jetKind].view[1] }
        : flyers[fly];

export const flightSeat = (
  was: FlightView,
  { back, up, feels }: { back: number; up: number; feels: number },
  quick: number,
  rise: number,
  dt: number,
): FlightView => {
  const row = shots.flight,
    [slowest, fastest] = row.speed,
    [less, more] = row.surge,
    [before, after] = row.liftSpeed,
    [down, upmost] = row.pitch,
    slow = 1 - Math.exp(-row.ease * dt),
    fast = MathUtils.smoothstep(quick, slowest, fastest) * feels,
    surge = dt
      ? was.surge +
        (MathUtils.clamp(((quick - was.paced) / dt) * row.acceleration, less, more) * feels - was.surge) *
          (1 - Math.exp(-row.surgeEase * dt))
      : was.surge,
    seat = was.seat;
  return {
    surge,
    paced: quick,
    seat: {
      back: seat.back + (back + surge + quick * row.trail * (1 - feels) - seat.back) * slow,
      up:
        seat.up +
        (up +
          MathUtils.smoothstep(quick, before, after) * row.lift * feels -
          MathUtils.clamp(rise * row.climb, down, upmost) * feels -
          seat.up) *
          slow,
      wide: seat.wide + (shots.fly.wide + surge * row.surgeWide + fast * row.speedWide - seat.wide) * slow,
    },
  };
};
