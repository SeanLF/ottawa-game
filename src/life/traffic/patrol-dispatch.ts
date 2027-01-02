import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { pocket } from "../../place/ground/roads/junctions.ts";
import { calm as unshaken } from "../../place/street/street-life/driver-panic.ts";
import { manners } from "../../place/street/street-life/manners.ts";
import { HELD } from "../../place/street/street-life/parking.ts";
import { type Leg, leads, nearest, rescue } from "../../place/street/street-life/rescue.ts";
import { start } from "../people/motion.ts";
import { roadWidth } from "./detailed-car-rules.ts";
import { join, type Path, spot, track } from "./lane-paths.ts";
import { type Ground, heightOf, type Ride, type Roads, type Rule, unknown, type Way } from "./ride.ts";
import type { routePlanning } from "./route-planning.ts";
import type { streetQueries } from "./street-queries.ts";
import rules from "./traffic.json" with { type: "json" };
import { duty, GRID, REACH } from "./traffic-limits.ts";
import type { Yard } from "./vehicle-renderer.ts";

const TRIED = 8;

interface Needs {
  chance: () => number;
  roads: Roads;
  street: Yard;
  rides: Ride[];
  routes: ReturnType<typeof routePlanning>;
  queries: ReturnType<typeof streetQueries>;
  world: Ground;
  dressed: (coat: string) => void;
}

export const patrolDispatch = ({ chance, roads, street, rides, routes, queries, world, dressed }: Needs) => {
  const { ways, near, crossings, net, arms } = roads;
  const { extend } = routes;
  const { free, lay } = queries;
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const patrols = (one: Ride, w: Way, forth: boolean, rule: Rule): void => {
    const kind = street.list.findIndex((v) => v.id === manners.patrol.model),
      car = street.list[kind],
      paint = duty[manners.patrol.model]?.paint,
      s = one.s - manners.patrol.behind,
      path: Path = { at: [], up: [], far: [], pace: [] };
    if (kind < 0 || !paint || s < 1 || street.slots.length < 3 + HELD) return;
    join(path, track(w, forth, one.lane, false, net.trim), w, rule);
    const p = spot(path, s),
      z = height(p.x, p.y, p.up);
    if (z === null || !free(p.x, p.y, 4)) return;
    dressed(paint);
    const r: Ride = {
      ...one,
      kind,
      path,
      s,
      seen: s,
      front: car.front,
      rear: car.rear,
      wide: roadWidth(car),
      tall: car.tall,
      model: car.id,
      paint: new THREE.Color(paint),
      x: p.x,
      y: p.y,
      z,
      dx: p.dx,
      dy: p.dy,
      move: start(Math.atan2(p.dy, p.dx), chance()),
      gates: [],
      nerve: unshaken(),
      own: Math.floor(chance() * 4096),
      after: one,
      way: one.legs[0].key >> 1,
      forth: (one.legs[0].key & 1) === 1,
      lane: one.legs[0].lane,
      legs: [{ ...one.legs[0], end: path.far[path.far.length - 1] }],
    };
    while (extend(r) && unknown(r));
    if (pocket(r, crossings)) return;
    r.draw = street.slots.pop() ?? -1;
    rides.push(r);
    lay(r.x, r.y, r.z, 2, r);
  };
  const send = (
    model: string,
    to: { x: number; y: number },
    homes: readonly { x: number; y: number }[] = [],
    tried: readonly string[] = [],
  ): Ride | null => {
    const kind = street.list.findIndex((v) => v.id === model),
      car = street.list[kind],
      paint = duty[model]?.paint,
      row = rescue.kinds[model as keyof typeof rescue.kinds],
      around = new Set<number>();
    if (kind < 0 || !paint || !row || street.slots.length < 1 + HELD) return null;
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (const k of near.get(`${Math.floor(to.x / GRID) + i},${Math.floor(to.y / GRID) + j}`) ?? []) around.add(k);
    const goal = nearest(ways, around, to, rescue.near),
      path: Path = { at: [], up: [], far: [], pace: [] };
    const begins = ([way, forth]: Leg): number => Math.max(1, ways[way].lanes[forth ? 0 : 1]) - 1,
      laid = ([way, forth]: Leg): Path => {
        const line: Path = { at: [], up: [], far: [], pace: [] };
        join(line, track(ways[way], forth, begins([way, forth]), false, net.trim), ways[way], rules.cars);
        return line;
      };
    const starts =
      (far: number) =>
      (leg: Leg, along: number): boolean => {
        if (tried.includes(`${leg} ${along}`)) return false;
        const line = laid(leg),
          end = line.far[line.far.length - 1];
        if (!(end > along + 4) || crossings.tight.has(leg[0])) return false;
        const p = spot(line, along),
          off = Math.hypot(p.x - me.x, p.y - me.y),
          ahead2 = (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look);
        return (
          off > rescue.close &&
          off < REACH &&
          (off > far || ahead2 < off * 0.3 || !clearSight(p)) &&
          height(p.x, p.y, p.up) !== null &&
          free(p.x, p.y, 6)
        );
      };
    const home = homes.find((h) => Math.hypot(h.x - me.x, h.y - me.y) < REACH),
      doors = new Set(home && near.get(`${Math.floor(home.x / GRID)},${Math.floor(home.y / GRID)}`)),
      leaves = starts(rescue.from),
      out = (leg: Leg, along: number): boolean => {
        if (!home || !doors.has(leg[0])) return false;
        const p = spot(laid(leg), along);
        return Math.hypot(p.x - home.x, p.y - home.y) < rescue.yard && leaves(leg, along);
      };
    const way =
      goal &&
      ((home && leads(ways, arms, goal, { from: rescue.from / 2, to: rescue.home }, out)) ??
        leads(ways, arms, goal, rescue, starts(150)) ??
        leads(ways, arms, goal, { from: rescue.from / 2, to: rescue.to * 1.5 }, starts(rescue.from)));
    if (!way) return null;
    const [first] = way.route;
    Object.assign(path, laid(first));
    const p = spot(path, way.along),
      z = height(p.x, p.y, p.up) ?? 0;
    const r: Ride = {
      fleet: "cars",
      kind,
      path,
      s: way.along,
      v: p.pace * 0.7,
      way: first[0],
      forth: first[1],
      lane: begins(first),
      paint: new THREE.Color(paint),
      front: car.front,
      rear: car.rear,
      wide: roadWidth(car),
      tall: car.tall,
      model,
      gap: 99,
      lead: 0,
      wait: 0,
      x: p.x,
      y: p.y,
      z,
      dx: p.dx,
      dy: p.dy,
      move: start(Math.atan2(p.dy, p.dx), chance()),
      rider: null,
      draw: -1,
      look: Math.floor(chance() * 4),
      yard: street,
      crew: null,
      leg: 0,
      file: 0,
      off: 0,
      slide: 0,
      goal: 0,
      calm: Infinity,
      peek: 0,
      turned: -9,
      rang: -9,
      gates: [],
      seen: way.along,
      by: null,
      own: Math.floor(chance() * 4096),
      nerve: unshaken(),
      turn: null,
      over: 0,
      left: false,
      open: 0,
      legs: [{ key: first[0] * 2 + Number(first[1]), lane: begins(first), end: path.far[path.far.length - 1] }],
      call: { route: way.route, ...to, stops: row.stops, rest: null, held: 0, there: false },
    };
    while (extend(r) && unknown(r));
    if (pocket(r, crossings))
      return tried.length < TRIED ? send(model, to, homes, [...tried, `${first} ${way.along}`]) : null;
    r.draw = street.slots.pop() ?? -1;
    rides.push(r);
    lay(r.x, r.y, r.z, 2, r);
    return r;
  };
  const clearSight = ({ x, y }: { x: number; y: number }): boolean => {
    const ex = x - me.x,
      ey = y - me.y,
      far = Math.hypot(ex, ey);
    for (let d = 2; d < far - 1; d += 2) if (world.solid(me.x + (ex * d) / far, me.y + (ey * d) / far)) return false;
    return true;
  };
  return { patrols, send };
};
