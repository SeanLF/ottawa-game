import type { Pose } from "../../place/street/street-life/u-turn-path.ts";
import { spot } from "./lane-paths.ts";
import * as steer from "./lane-steering.ts";
import { type Ground, heightOf, type Turning, type Way } from "./ride.ts";
import { geared, still } from "./snow-blower.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { vehicleAdvance } from "./vehicle-advance.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";
import type { vehiclesEntering } from "./vehicles-entering.ts";

const CREEPS = 1.8;

export const poseOf = ({ way, k }: Turning): Pose => {
  const i = Math.min(way.length - 2, Math.floor(k)),
    f = Math.min(1, k - i),
    a = way[i],
    b = way[i + 1];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, face: a.face + (b.face - a.face) * f, way: b.way };
};

interface Needs {
  world: Ground;
  ways: Way[];
  gone: (k: number) => void;
  plough: ReturnType<typeof vehiclesEntering>["plough"];
  advances: ReturnType<typeof vehicleAdvance>["advances"];
}

export const vehicleMotion = (state: TrafficState, needs: Needs) => {
  const { world, ways, gone, plough, advances } = needs;
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const swerves = ({ ride: r, bike, a, b }: Turn, dt: number): void => {
    if (bike) {
      const looking = state.clock - r.turned < (r.peek > 0 ? 0.55 : 0.25);
      Object.assign(r, steer.swerve(r, looking ? r.off : steer.LINES[r.goal], r.v, dt));
      for (const q of [a, b]) {
        q.x -= q.dy * r.off;
        q.y += q.dx * r.off;
      }
    } else if (r.over || r.off) {
      Object.assign(r, steer.swerve(r, r.over, Math.max(r.v, r.halt ? 1 : CREEPS), r.v > 0.1 ? dt : 0));
      for (const q of [a, b]) {
        q.x -= q.dy * r.off;
        q.y += q.dx * r.off;
      }
    }
  };
  const followsUTurn = ({ ride: r, a, b }: Turn): void => {
    if (!r.turn) return;
    const { x, y, face } = poseOf(r.turn),
      up = ways[r.turn.to].up,
      long = (r.front - r.rear) * 0.62;
    Object.assign(a, { x, y, up });
    Object.assign(b, { x: x + Math.cos(face) * long, y: y + Math.sin(face) * long, up });
  };
  const followsBody = ({ ride: r, a, b }: Turn): void => {
    if (!r.free) return;
    const {
        x,
        y,
        m: { face },
      } = r.free,
      c = Math.cos(face),
      s = Math.sin(face);
    for (const [q, d] of [
      [a, r.rear * 0.62],
      [b, r.front * 0.62],
    ] as const) {
      q.x = x + c * d;
      q.y = y + s * d;
      const deck = world.deck(q.x, q.y),
        low = world.height(q.x, q.y);
      q.up = deck !== null && (low === null || Math.abs(deck - r.z) < Math.abs(low - r.z));
    }
  };
  const stands = (turn: Turn): boolean => {
    const { ride: r, drawn, hit, a, b } = turn,
      lx = b.x - a.x,
      ly = b.y - a.y,
      l = Math.hypot(lx, ly) || 1,
      za = r.sunk ? r.sunk.at.y : height(a.x, a.y, a.up),
      zb = r.sunk ? r.sunk.at.y : height(b.x, b.y, b.up),
      t = drawn ? 0 : -r.rear / (r.front - r.rear);
    if (za === null || zb === null) return false;
    r.rise = (zb - za) / l;
    r.dx = lx / l;
    r.dy = ly / l;
    r.x = a.x + lx * t;
    r.y = a.y + ly * t;
    r.z = za + (zb - za) * t;
    if (hit) {
      r.x += hit.x;
      r.y += hit.y;
    }
    Object.assign(turn, { lx, ly, za, zb });
    return true;
  };
  const clearsSnow = ({ ride: r }: Turn, dt: number): void => {
    if (r.crew) {
      const works = r.wait < 1.5;
      r.gear = geared(r.gear ?? { ...still(), lift: 0 }, { ahead: r.v * dt, turn: 0, gauge: 0, works, dt });
      if (works) plough(r, r.x, r.y, r.dx, r.dy, 0);
    }
  };
  const moves = (turn: Turn, moment: Moment): boolean => {
    const { ride: r, drawn, path: p, tail, head } = turn;
    advances(turn, moment);
    turn.a = spot(p, Math.max(0, r.s + (drawn ? 0 : r.rear * 0.62)), 1, tail);
    turn.b = spot(p, r.s + (drawn ? (drawn.pin ?? drawn.horse) : r.front * 0.62), 1, head);
    swerves(turn, moment.dt);
    followsUTurn(turn);
    followsBody(turn);
    if (!stands(turn)) {
      gone(turn.k);
      return false;
    }
    clearsSnow(turn, moment.dt);
    return true;
  };
  return { moves };
};
