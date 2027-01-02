import { uni } from "../../base/core/runtime-globals.ts";
import { apart } from "../../place/ground/roads/junctions.ts";
import type { Net } from "../../place/ground/roads/road-network.ts";
import { halts } from "../../place/street/street-life/driver-panic.ts";
import { ASIDES, queued as behind, besides, hurries, tired } from "../../place/street/street-life/temper.ts";
import { type Pose, paceAt, round } from "../../place/street/street-life/u-turn-path.ts";
import { rounds } from "../../place/street/street-life/yield-rules.ts";
import crashes from "../crashes/car-collisions.json" with { type: "json" };
import { homeward } from "../crashes/rail-return.ts";
import { alarm } from "./alarm.ts";
import { lane, onward, spot, track } from "./lane-paths.ts";
import type { Discs, Ground, Ride, Spot, Turning, Way } from "./ride.ts";
import { BESIDE, CELL, NEWS } from "./traffic-limits.ts";

interface Needs {
  ways: Way[];
  net: Net;
  discs: Discs;
  at: Spot;
  world: Ground;
}
const PASS = 3.1,
  PANIC = 4.2,
  TOUCHES = 0.85;
export const bikeOf = (r: Ride): boolean => r.fleet === "bikes";
export const quiet = (): number => uni.uT.value - (alarm.latest()?.t ?? -1e9);
export const passing = ({ ways, net, discs, at, world }: Needs) => {
  const bare = (r: Ride, x: number, y: number, room: number, oncoming = false): boolean => {
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (let q = discs.first(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (
            o.who !== r &&
            !(oncoming && (!o.who || o.who.v < 0.5 || o.who.dx * r.dx + o.who.dy * r.dy > 0)) &&
            !apart(o.z - r.z, 0) &&
            Math.hypot(o.x - x, o.y - y) < o.r + room
          )
            return false;
        }
    return true;
  };
  const views = (r: Ride, { x, y }: { x: number; y: number }): boolean => {
    const ex = x - r.x,
      ey = y - r.y,
      far = Math.hypot(ex, ey);
    if (ex * r.dx + ey * r.dy < far * 0.1) return false;
    for (let d = 1.5; d < far - 1; d += 1.5) if (world.solid(r.x + (ex * d) / far, r.y + (ey * d) / far)) return false;
    return true;
  };
  const planUTurn = (r: Ride): Turning | null => {
    const bike = bikeOf(r),
      leg = r.legs[0],
      w = ways[leg.key >> 1],
      forth = (leg.key & 1) === 1,
      kind = r.yard?.list[r.kind],
      gate = r.gates[0];
    if (
      !w.lanes[forth ? 1 : 0] ||
      r.crew ||
      r.team ||
      (!bike && (kind?.long ?? 9) > 7.2) ||
      (gate && (gate.held || gate.a - r.s - r.front < 9)) ||
      leg.end - r.s < 12
    )
      return null;
    const line = track(w, !forth, 0, bike, net.trim),
      back = r.rear * 0.62,
      x = r.x + r.dx * back,
      y = r.y + r.dy * back;
    let side = 1e9,
      to = 0,
      far = 0,
      run = 0;
    for (let k = 2; k < line.length; k += 2) {
      const ux = line[k] - line[k - 2],
        uy = line[k + 1] - line[k - 1],
        l = Math.hypot(ux, uy) || 1,
        t = Math.max(0, Math.min(1, ((x - line[k - 2]) * ux + (y - line[k - 1]) * uy) / l / l)),
        ex = line[k - 2] + ux * t - x,
        ey = line[k - 1] + uy * t - y,
        e = Math.hypot(ex, ey);
      if (e < side) {
        side = e;
        to = run + l * t;
        far = ey * r.dx - ex * r.dy;
      }
      run += l;
    }
    if (far < 1.4 || far > 22 || to < 8 || run - to < 10) return null;
    const close = Math.hypot(r.nerve.x - r.x, r.nerve.y - r.y) < 14,
      way = round(
        { x, y, face: Math.atan2(r.dy, r.dx) },
        far,
        bike ? 1.9 : (kind?.long ?? 5) > 5.6 ? 6 : 4.6,
        bike ? 0 : close ? 4 : 0,
      ),
      nose2 = r.front - back;
    for (let k = 0; k < way.length; k += 2) {
      const { x: a, y: b, face } = way[k],
        c = Math.cos(face),
        q = Math.sin(face);
      if (
        world.solid(a, b) ||
        world.solid(a + c * nose2, b + q * nose2) ||
        world
          .posts(a + c * nose2, b + q * nose2, 1)
          .some((o) => Math.hypot(o.x - a - c * nose2, o.y - b - q * nose2) < o.r + r.wide / 2)
      )
        return null;
    }
    return { way, k: 0, to: leg.key >> 1, forth: !forth, line };
  };
  const turned = (r: Ride, turn: Turning, dt: number): boolean => {
    const { way } = turn,
      k = Math.min(way.length - 2, Math.floor(turn.k)),
      a = way[k],
      b = way[k + 1],
      reach = Math.min(way.length - 1, k + 5),
      soon2 = way[reach],
      half = turn.home === undefined ? r.wide / 2 + 0.1 : (r.wide / 2) * TOUCHES,
      back = r.rear * 0.62;
    let free2 = true;
    for (let d = r.rear - back + 1; d <= r.front - back; d += 1.6) {
      const ex = soon2.x + Math.cos(soon2.face) * d,
        ey = soon2.y + Math.sin(soon2.face) * d;
      if (!bare(r, ex, ey, half)) free2 = false;
    }
    r.v = free2
      ? Math.min(
          r.v + (turn.home === undefined ? 4.5 : 1.8) * dt,
          paceAt(way, k, turn.home === undefined ? PANIC : crashes.returns.most, 4),
        )
      : 0;
    r.wait = r.v < 0.25 ? r.wait + dt : 0;
    turn.k += (r.v * dt) / (Math.hypot(b.x - a.x, b.y - a.y) || 0.25);
    return turn.k >= way.length - 1;
  };
  const passes = (r: Ride): void => {
    const p = r.path,
      long = r.front - r.rear;
    if (r.over) {
      for (let d = r.rear - 2; d < r.front + 7; d += 1.6) {
        spot(p, Math.max(0, r.s + d), 1, at);
        if (!bare(r, at.x, at.y, r.wide / 2 + 0.2)) return;
      }
      r.over = 0;
      return;
    }
    const leg = r.legs[0],
      w = ways[leg.key >> 1],
      forth = (leg.key & 1) === 1,
      gate = r.gates[0];
    const line = r.gap < 9 ? behind(r) : 0;
    if (
      line &&
      (line === 1 || r.gap > 1.5) &&
      r.wait > hurries(r.own) * line &&
      !(gate && gate.a - r.s < long + r.gap + 16 && !onward(p, r.s, gate.b))
    ) {
      for (const to of besides(w.lanes[forth ? 0 : 1], leg.lane, w.wide)) {
        let free = true;
        for (let d = r.rear - 12; free && d < r.front + 14; d += 1.7) {
          spot(p, Math.max(0, r.s + d), 1, at);
          free = bare(r, at.x - at.dy * to, at.y + at.dx * to, r.wide / 2 + 0.25);
        }
        if (free) {
          r.over = to;
          return;
        }
      }
    }
    if (line === 1 && r.him && gate?.held && r.wait > hurries(r.own)) {
      for (const to of ASIDES) {
        let free = true;
        for (let d = r.rear - 2; free && d < r.front + 9; d += 1.2) {
          spot(p, Math.max(0, r.s + d), 1, at);
          const x = at.x - at.dy * to,
            y = at.y + at.dx * to;
          free = bare(r, x, y, r.wide / 2 + BESIDE + 0.05) && !world.solid(x, y);
        }
        if (free) {
          r.over = to;
          return;
        }
      }
    }
    const by = r.by as Partial<Ride> | null,
      stands =
        by?.halt || by?.collection?.until !== undefined
          ? true
          : by?.nerve
            ? halts(by.nerve)
            : rounds(quiet() < NEWS, Boolean(r.team), Boolean(r.him || r.stuck), tired(r.wait, r.own));
    if (!stands || r.gap > 9 || (!r.call && r.wait < (by ? 0.8 : 3))) return;
    const lateral = lane(w, forth, leg.lane, false),
      need = r.gap + (by?.front ?? 1) - (by?.rear ?? -1) + long + 5;
    if (lateral - PASS < (-(w.lanes[0] + w.lanes[1]) * w.wide) / 2 + 1 || (gate && (gate.held || gate.a - r.s < need)))
      return;
    for (let d = r.rear - 5; d < need + 30; d += 1.7) {
      spot(p, Math.max(0, r.s + d), 1, at);
      const x = at.x - at.dy * PASS,
        y = at.y + at.dx * PASS;
      if (!bare(r, x, y, r.wide / 2 + 0.25, d > need) || (d < need && world.solid(x, y))) return;
    }
    r.over = PASS;
  };
  const leaves = (r: Ride): void => {
    if (!r.free || r.left) return;
    const {
        x,
        y,
        m: { face },
      } = r.free,
      back = r.rear * 0.62,
      c = Math.cos(face),
      s = Math.sin(face),
      half = r.wide / 2,
      room = half * TOUCHES,
      parts = [r.rear + half, 0, r.front - half].map((d) => d - back),
      leg = r.legs[0];
    const free2 = ({ x: px, y: py, face: way }: Pose): boolean =>
      parts.every((d) => {
        const qx = px + Math.cos(way) * d,
          qy = py + Math.sin(way) * d;
        return (
          !world.solid(qx, qy) &&
          bare(r, qx, qy, room) &&
          !world.posts(qx, qy, 2).some((o) => Math.hypot(o.x - qx, o.y - qy) < o.r + room)
        );
      });
    const home = homeward(
      { x: x + c * back, y: y + s * back, face },
      (d) => spot(r.path, Math.max(0, d)),
      r.s + back,
      free2,
    );
    if (!home || home.s - back + r.front > (r.path.far.at(-1) ?? 0)) return;
    Object.assign(r, {
      free: undefined,
      lost: undefined,
      halt: undefined,
      wait: 0,
      turn: { way: home.way, k: 0, to: leg.key >> 1, forth: (leg.key & 1) === 1, line: [], home: home.s - back },
    });
  };
  return { planUTurn, turned, views, passes, leaves };
};
