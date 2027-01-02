import crashes from "../crashes/car-collisions.json" with { type: "json" };
import type { knockedVehicles } from "./knocked-vehicles.ts";
import { type Path, spot } from "./lane-paths.ts";
import type { passing } from "./passing.ts";
import type { Ride } from "./ride.ts";
import type { rightOfWay } from "./right-of-way.ts";
import type { routePlanning } from "./route-planning.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

const shortens = (r: Ride, p: Path): void => {
  const cut = spot(p, r.s - 40).k - 1,
    base = p.far[cut];
  p.at.splice(0, cut * 2);
  p.up.splice(0, cut);
  p.pace.splice(0, cut);
  p.far = p.far.slice(cut).map((v) => v - base);
  r.s -= base;
  r.seen -= base;
  for (const l of r.legs) l.end -= base;
  for (const g of r.gates) {
    g.edge -= base;
    g.a -= base;
    g.b -= base;
    g.trace = null;
  }
};

interface Needs {
  leaves: ReturnType<typeof passing>["leaves"];
  turned: ReturnType<typeof passing>["turned"];
  passes: ReturnType<typeof passing>["passes"];
  rejoin: ReturnType<typeof routePlanning>["rejoin"];
  astray: ReturnType<typeof knockedVehicles>["astray"];
  see: ReturnType<typeof rightOfWay>["see"];
  weave: (r: Ride, t: number) => void;
}

export const vehicleCourse = (state: TrafficState, needs: Needs) => {
  const { leaves, turned, passes, rejoin, astray, see, weave } = needs;
  const turnsAround = (r: Ride, dt: number): void => {
    if (r.turn && turned(r, r.turn, dt)) {
      if (r.turn.home === undefined) rejoin(r, r.turn);
      else {
        Object.assign(r, { s: r.turn.home, turn: null, off: 0, over: 0, slide: 0 });
      }
    } else if (r.turn?.home !== undefined && r.wait > crashes.returns.again) astray(r);
  };
  const looksAround = ({ ride: r, bike, team }: Turn, tick: number): void => {
    if (!r.turn && !r.free && (tick + r.look) % (bike ? 6 : 3) === 0) {
      if (bike) weave(r, state.clock);
      else {
        see(r);
        if (
          (r.fleet === "cars" || team) &&
          !r.left &&
          (r.over || r.wait > 0.8 || r.call) &&
          !r.halt &&
          r.collection?.until === undefined
        )
          passes(r);
      }
    }
  };
  const followsCourse = (turn: Turn, { dt, tick }: Moment): void => {
    const { ride: r, path: p, mid } = turn;
    if (r.lost && state.clock > (r.halt?.until ?? 0) && (tick + r.look) % 60 === 0) leaves(r);
    turnsAround(r, dt);
    if (r.s > 160 && !r.turn) shortens(r, p);
    spot(p, r.s + r.front * 0.5, 1, mid);
    looksAround(turn, tick);
  };
  return { followsCourse };
};
