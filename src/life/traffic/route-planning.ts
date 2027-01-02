import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { bygone } from "../../place/buildings/old-town/old-town-state.ts";
import { unbuilt } from "../../place/ground/bridges/bridge-decks.ts";
import { allowed, type Boxes, exit, mark, TAPER, type Turn, turning } from "../../place/ground/roads/junctions.ts";
import { type Net, trimmed } from "../../place/ground/roads/road-network.ts";
import { follows } from "../../place/street/street-life/manners.ts";
import { workWay } from "../../place/street/street-life/works.ts";
import { shutToday } from "../events/crowd-days/crowd-areas.ts";
import { join, long, type Path, shorten, spot, track } from "./lane-paths.ts";
import type { Ride, Turning, Way } from "./ride.ts";
import { berth } from "./snow-plough.ts";
import rules from "./traffic.json" with { type: "json" };
import { REACH } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";

interface Needs {
  ways: Way[];
  arms: Map<number, number[]>;
  net: Net;
  crossings: Boxes;
  back: Map<string, number>;
  chance: () => number;
  state: TrafficState;
}
const FULL = 3,
  ROOM = 0.15,
  TIGHT = 6,
  LANES = 8;
export const lost = (w: Way): boolean =>
  (w.later ??= bygone.net && !bygone.net.stood(w.at)) ||
  (w.unbuilt ??=
    w.up &&
    [0.25, 0.5, 0.75].some((t) => {
      const k = Math.min(w.far.length - 2, Math.max(0, w.far.findIndex((s) => s > w.long * t) - 1)),
        q = (w.long * t - w.far[k]) / (w.far[k + 1] - w.far[k] || 1);
      return unbuilt(
        w.at[k * 2] + (w.at[k * 2 + 2] - w.at[k * 2]) * q,
        w.at[k * 2 + 1] + (w.at[k * 2 + 3] - w.at[k * 2 + 1]) * q,
      );
    }));
export const closed = (w: Way): boolean =>
  (w.shut ??= [0.2, 0.5, 0.8].some((t) => {
    const k = Math.min(w.far.length - 2, Math.max(0, w.far.findIndex((s) => s > w.long * t) - 1)),
      q = (w.long * t - w.far[k]) / (w.far[k + 1] - w.far[k] || 1);
    return shutToday(
      w.at[k * 2] + (w.at[k * 2 + 2] - w.at[k * 2]) * q,
      w.at[k * 2 + 1] + (w.at[k * 2 + 3] - w.at[k * 2 + 1]) * q,
    );
  }));

export const routePlanning = ({ ways, arms, net, crossings, back, chance, state }: Needs) => {
  const load = new Float32Array(ways.length * 2),
    queued = new Float32Array(ways.length * 2 * LANES),
    crammed = (way: number, forth: boolean): number =>
      load[way * 2 + Number(forth)] / Math.max(20, ways[way].long * ways[way].lanes[forth ? 0 : 1]);
  const count = (key: number, n: number, long: number): void => {
    load[key] += long;
    queued[key * LANES + Math.min(n, LANES - 1)] += long;
  };
  const clearLoads = (): void => {
    load.fill(0);
    queued.fill(0);
  };
  const painted = new Map((net.turns ?? []).map(([way, end, arrows]) => [way * 2 + end, arrows])),
    plans = new Map<number, Turn[][]>();
  const planOf = (way: number, forth: boolean): Turn[][] => {
    const key = way * 2 + Number(forth),
      had = plans.get(key),
      { at, ends, lanes } = ways[way],
      n = at.length,
      node = ends[forth ? 1 : 0],
      hx = forth ? at[n - 2] - at[n - 4] : at[0] - at[2],
      hy = forth ? at[n - 1] - at[n - 3] : at[1] - at[3],
      lh = Math.hypot(hx, hy) || 1;
    if (had) return had;
    const plan = allowed(
      lanes[forth ? 0 : 1],
      (arms.get(node) ?? []).flatMap((k) => {
        const o = ways[k],
          out = o.ends[0] === node,
          many = o.lanes[out ? 0 : 1],
          m = o.at.length,
          ex = out ? o.at[2] - o.at[0] : o.at[m - 4] - o.at[m - 2],
          ey = out ? o.at[3] - o.at[1] : o.at[m - 3] - o.at[m - 1],
          straight = (hx * ex + hy * ey) / lh / (Math.hypot(ex, ey) || 1);
        return k === way || o.rank < 0 || !many || straight < -0.75
          ? []
          : [{ turn: turning(straight, hx * ey - hy * ex), many }];
      }),
      painted.get(key),
    );
    plans.set(key, plan);
    return plan;
  };
  const extend = (r: Ride): boolean => {
    const w = ways[r.way],
      bike = r.fleet === "bikes",
      slow = r.fleet === "carts" ? rules.carts.fast : Infinity,
      node = w.ends[r.forth ? 1 : 0],
      n = r.path.far.length,
      hx = r.path.at[n * 2 - 2] - r.path.at[n * 2 - 4],
      hy = r.path.at[n * 2 - 1] - r.path.at[n * 2 - 3],
      lh = Math.hypot(hx, hy) || 1;
    const plan = bike ? [] : planOf(r.way, r.forth);
    let best = -9,
      to = -1,
      forth = true,
      on: Turn = "on";
    const set = r.crew?.route[r.leg + 1] ?? r.call?.route[r.leg + 1],
      tracks = r.after
        ? follows(
            r.way * 2 + Number(r.forth),
            r.after.legs,
            (key) => key >> 1 !== r.way && ways[key >> 1].ends[key & 1 ? 0 : 1] === node,
          )
        : null;
    if (r.after && !tracks) r.after = undefined;
    if (tracks) {
      to = tracks.key >> 1;
      forth = (tracks.key & 1) === 1;
    } else if (set) [to, forth] = set;
    else
      for (const k of arms.get(node) ?? []) {
        const o = ways[k];
        if (
          k === r.way ||
          !workWay(r.model, o) ||
          (bike ? !o.bike : o.rank < 0 || o.pace > slow) ||
          (past() ? lost(o) : state.stalled.has(k)) ||
          (state.feast && closed(o))
        )
          continue;
        const out = o.ends[0] === node;
        if (!o.lanes[out ? 0 : 1]) continue;
        const m = o.at.length,
          ex = out ? o.at[2] - o.at[0] : o.at[m - 4] - o.at[m - 2],
          ey = out ? o.at[3] - o.at[1] : o.at[m - 3] - o.at[m - 1],
          straight = (hx * ex + hy * ey) / lh / (Math.hypot(ex, ey) || 1);
        if (straight < -0.75) continue;
        const turn = turning(straight, hx * ey - hy * ex);
        const worth =
          straight * 1.5 +
          chance() * 1.1 +
          (bike
            ? (o.bike === 2 ? 0.9 : -0.1 * o.rank) - (turn === "left" && w.lanes[r.forth ? 0 : 1] > 1 ? 2 : 0)
            : o.rank * 0.22) -
          (r.crew && o.rank < rules.ploughs.rank ? 2 : 0) -
          (bike || r.crew || plan[r.lane]?.includes(turn) ? 0 : 3) -
          (bike ? 0 : FULL * crammed(k, out) + (r.wide > o.wide - ROOM ? TIGHT : 0));
        if (worth > best) {
          best = worth;
          to = k;
          forth = out;
          on = turn;
        }
      }
    if (to < 0) return false;
    if (r.crew && !set) r.crew.route.push([to, forth]);
    if (r.crew || r.call) r.leg += 1;
    const name = () => `${r.way} ${r.forth} ${bike ? "b" : r.lane}`,
      was = name();
    r.way = to;
    r.forth = forth;
    r.lane = r.crew
      ? berth(ways[to].lanes[forth ? 0 : 1], r.file)
      : bike
        ? 0
        : exit(
            r.lane,
            plan,
            on,
            Math.max(1, ways[to].lanes[forth ? 0 : 1]),
            (n) => queued[(to * 2 + Number(forth)) * LANES + n] + chance(),
          );
    if (tracks) r.lane = tracks.lane;
    if (r.call && r.leg === r.call.route.length - 1) r.lane = Math.max(1, ways[to].lanes[forth ? 0 : 1]) - 1;
    let line = track(ways[to], forth, r.lane, bike, net.trim);
    if (!net.trim[node] && Math.hypot(line[0] - r.path.at[n * 2 - 2], line[1] - r.path.at[n * 2 - 1]) > 0.6) {
      shorten(r.path, r.s + r.front + 2);
      line = trimmed(line, TAPER, 0);
    }
    join(r.path, line, ways[to], rules[r.fleet]);
    r.legs.push({ key: to * 2 + Number(forth), lane: r.lane, end: r.path.far[r.path.far.length - 1] });
    if (!bike) count(to * 2 + Number(forth), r.lane, r.front - r.rear + 2);
    mark(
      r,
      crossings,
      { from: was, to: name(), rank: w.rank, turn: r.path.far[r.path.far.length - 1] - long(line) },
      back,
    );
    return true;
  };
  let counted = { x: 1e9, y: 1e9, long: 0 };
  const lanesHere = (): number => {
    if (Math.hypot(counted.x - me.x, counted.y - me.y) > 40)
      counted = {
        x: me.x,
        y: me.y,
        long: ways.reduce(
          (sum, { rank, lanes: [f, b], at, long }) =>
            sum +
            (rank >= 0 &&
            Math.hypot((at[0] + at[at.length - 2]) / 2 - me.x, (at[1] + at[at.length - 1]) / 2 - me.y) < REACH
              ? long * (f + b)
              : 0),
          0,
        ),
      };
    return counted.long;
  };
  const rejoin = (r: Ride, { to, forth, line, way }: Turning): void => {
    const path: Path = { at: [], up: [], far: [], pace: [] },
      end = way[way.length - 1],
      back = r.rear * 0.62;
    join(path, line, ways[to], rules[r.fleet]);
    let best = 1e9,
      s = 0;
    for (let d = 0; d < path.far[path.far.length - 1]; d += 0.5) {
      const q = spot(path, d),
        e = Math.hypot(q.x - end.x, q.y - end.y);
      if (e < best) {
        best = e;
        s = d;
      }
    }
    const q = spot(path, s);
    Object.assign(r, {
      path,
      s: s - back,
      way: to,
      forth,
      lane: 0,
      gates: [],
      seen: s - back,
      turn: null,
      over: 0,
      off: (end.y - q.y) * q.dx - (end.x - q.x) * q.dy,
      slide: 0,
      goal: 0,
      gap: 99,
      by: null,
      legs: [{ key: to * 2 + Number(forth), lane: 0, end: path.far[path.far.length - 1] }],
    });
  };
  return { extend, rejoin, lanesHere, count, crammed, clearLoads };
};
