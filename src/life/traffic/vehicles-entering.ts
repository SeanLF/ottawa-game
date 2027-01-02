import * as THREE from "three";
import { cityOf } from "../../base/city-styles/city.ts";
import { mixed } from "../../base/contracts/vehicle-mix.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { layers, world as settings } from "../../base/core/world-settings.ts";
import { footed, rules as teamRules } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import { pocket } from "../../place/ground/roads/junctions.ts";
import { cabs, day, much, buses as school } from "../../place/street/daily-schedule/index.ts";
import { calm as unshaken } from "../../place/street/street-life/driver-panic.ts";
import { manners } from "../../place/street/street-life/manners.ts";
import { HELD } from "../../place/street/street-life/parking.ts";
import { collectionHour, type WorkModel, workModel, works, workWay } from "../../place/street/street-life/works.ts";
import { start } from "../people/motion.ts";
import type { riders as crowd } from "./cyclists.ts";
import { admitted } from "./decorated-cars.ts";
import { roadWidth } from "./detailed-car-rules.ts";
import { join, type Path, spot, track } from "./lane-paths.ts";
import {
  type Crew,
  type Free,
  type Ground,
  heightOf,
  type Ride,
  type Roads,
  type Rule,
  unknown,
  type Way,
} from "./ride.ts";
import type { routePlanning } from "./route-planning.ts";
import { closed, lost } from "./route-planning.ts";
import { berth } from "./snow-plough.ts";
import type { streetQueries } from "./street-queries.ts";
import rules from "./traffic.json" with { type: "json" };
import { duty, GRID, peak, REACH } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Yard } from "./vehicle-renderer.ts";

const THICK = 0.3,
  BACK = 10,
  FORE = 80;
const onDuty = () => Object.fromEntries(Object.entries(rules.cars.duty).map(([id, { share }]) => [id, share]));
const chosen = <T extends string>(table: Record<T, number>, toss: number): T => {
  const all = Object.entries(table) as [T, number][];
  let left = toss * all.reduce((a, [, n]) => a + n, 0);
  for (const [k, n] of all) {
    left -= n;
    if (left <= 0) return k;
  }
  return all[0][0];
};

interface Needs {
  chance: () => number;
  roads: Roads;
  street: Yard;
  rides: Ride[];
  riders: Awaited<ReturnType<typeof crowd>>;
  routes: ReturnType<typeof routePlanning>;
  queries: ReturnType<typeof streetQueries>;
  world: Ground;
  patrols: (one: Ride, w: Way, forth: boolean, rule: Rule) => void;
  dressed: (coat: string) => void;
}

export const vehiclesEntering = (state: TrafficState, needs: Needs) => {
  const { chance, roads, street, rides, riders, routes, queries, world, patrols, dressed } = needs;
  const { ways, near, crossings, net } = roads;
  const { extend, crammed } = routes;
  const { free, lay } = queries;
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const plough = (r: Ride, x: number, y: number, dx: number, dy: number, ago: number) => {
    const { blade, reachOut } = rules.ploughs;
    world.swept?.(r, x + dx * reachOut, y + dy * reachOut, dx, dy, blade, uni.uT.value - ago);
  };
  const quieter = (w: Way, fleet: "cars" | "bikes"): boolean => {
    const k = Math.floor(w.at.length / 4) * 2;
    return chance() * 1.3 * much(fleet, me.x, me.y) > much(fleet, w.at[k], w.at[k + 1]);
  };
  const arrive = (fleet: "cars" | "bikes" | "ploughs" | "carts", early: boolean, requested?: WorkModel) => {
    const { works: serves } = cityOf(settings.get().style);
    if (requested && (!serves || requested === "farm-tractor" || !layers().cars)) return null;
    if (
      requested === "garbage-truck" &&
      (!collectionHour(day().weekday, settings.get().hour) ||
        rides.filter((r) => r.model === requested).length >= works.garbage.most)
    )
      return null;
    const bike = fleet === "bikes",
      rule = rules[fleet],
      cart = fleet === "carts",
      old = past(),
      yard = fleet === "ploughs" ? state.depot : cart ? (state.stable?.yard ?? null) : street,
      reach = bike ? 190 : REACH,
      crews = fleet === "ploughs" ? rules.ploughs : null,
      full = fleet === "cars" || cart ? peak(much("cars", me.x, me.y)) : 0;
    for (let tries = 0; tries < 10; tries += 1) {
      const a = chance() * Math.PI * 2,
        r = early ? 10 + chance() * (crews?.first ?? reach) : reach * (0.72 + chance() * 0.26),
        here = near.get(
          `${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`,
        );
      if (!here?.size) continue;
      const way = [...here][Math.floor(chance() * here.size)],
        w = ways[way],
        forth = w.lanes[1] ? chance() < 0.5 : true;
      if (
        (requested && !workWay(requested, w)) ||
        (bike
          ? !w.bike || (w.bike === 1 && chance() < 0.5)
          : crews
            ? w.rank < crews.rank
            : w.rank < 0 || chance() > 0.25 - 0.17 * full + w.rank * (0.2 + 0.06 * full)) ||
        w.long < 14 ||
        crossings.tight.has(way) ||
        (cart && w.pace > rules.carts.fast) ||
        (old ? lost(w) : !me.dream && state.stalled.has(way)) ||
        (state.feast && closed(w)) ||
        (!bike && crammed(way, forth) > THICK) ||
        (fleet !== "ploughs" && quieter(w, cart ? "cars" : fleet))
      )
        continue;
      const count = w.lanes[forth ? 0 : 1],
        size = crews ? Math.min(count, Number(chosen(crews.teams, chance()))) : 1,
        crew: Crew | null = crews && { route: [[way, forth]], gang: [] },
        along = chance() * 0.9,
        made: Ride[] = [];
      const service =
        fleet !== "cars" || !serves
          ? {}
          : {
              "dump-truck": works.models["dump-truck"].share,
              "tow-truck": works.models["tow-truck"].share,
              "timber-truck": workWay("timber-truck", w) ? works.models["timber-truck"].share : 0,
            };
      const id =
          requested ??
          chosen(
            (fleet === "cars"
              ? mixed(
                  {
                    ...rule.kinds,
                    ...onDuty(),
                    ...service,
                    schoolbus: school(),
                    taxi: rules.cars.kinds.taxi * cabs(),
                    decorated: admitted(rules.cars.duty.decorated.share, {
                      x: me.x,
                      y: me.y,
                      style: settings.get().style,
                      out: rides.filter((r) => r.model === "decorated").length,
                    }),
                  },
                  settings.get().style,
                  w.at,
                )
              : bike && old
                ? rules.bikes.old.kinds
                : rule.kinds) as Record<string, number>,
            chance(),
          ),
        found = yard?.list.findIndex((q) => q.id === id) ?? -1,
        kind = cart && found >= 0 ? footed(found, uni.uSeason.value.x) : found,
        car = yard?.list[kind],
        paint = new THREE.Color(
          duty[id]?.paint ??
            ("paints" in rule
              ? chosen((bike && old ? rules.bikes.old.paints : rule.paints) as Record<string, number>, chance())
              : "#ffffff"),
        );
      if (duty[id]) dressed(duty[id].paint);
      if (kind < 0 || (yard && yard.slots.length < size + HELD)) return;
      for (let q = 0; q < size; q += 1) {
        const file = size - 1 - q,
          n = crew
            ? berth(count, file)
            : id === "garbage-truck" || id === "timber-truck"
              ? count - 1
              : Math.floor(chance() * count),
          path: Path = { at: [], up: [], far: [], pace: [] };
        join(path, track(w, forth, n, bike, net.trim), w, rule);
        const s = path.far.length < 2 ? -1 : along * path.far[path.far.length - 1] - q * (crews?.stagger ?? 0);
        if (s < 0) break;
        const p = spot(path, s),
          far = Math.hypot(p.x - me.x, p.y - me.y),
          z = height(p.x, p.y, p.up);
        if (z === null || far > reach || (far < 14 && me.lift < 20) || !free(p.x, p.y, bike ? 3 : 8)) break;
        made.push({
          fleet,
          kind,
          path,
          s,
          v: Math.min(p.pace * 0.7, id === "garbage-truck" ? works.garbage.pace : Infinity),
          way,
          forth,
          lane: n,
          paint,
          front: car?.front ?? 1,
          rear: car?.rear ?? -1,
          wide: car ? roadWidth(car) : 0.6,
          tall: Math.max(car?.tall ?? 0, car?.drawn ? car.drawn.floor + teamRules.crown : 0),
          model: car?.id ?? "bike",
          ...(id === "garbage-truck" && { collection: { left: works.garbage.spacing } }),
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
          ...(cart && car?.drawn && state.stable && { team: state.stable.drives.harness(car.drawn, chance) }),
          draw: -1,
          look: Math.floor(chance() * 4),
          yard,
          crew,
          leg: 0,
          file,
          off: 0,
          slide: 0,
          goal: 0,
          calm: Infinity,
          peek: 0,
          turned: -9,
          rang: -9,
          gates: [],
          seen: s,
          by: null,
          own: Math.floor(chance() * 4096),
          nerve: unshaken(),
          turn: null,
          over: 0,
          left: false,
          open: 0,
          legs: [{ key: way * 2 + Number(forth), lane: n, end: path.far[path.far.length - 1] }],
        });
      }
      if (
        made.length < size ||
        made.some((one) => {
          while (extend(one) && unknown(one));
          const usable = (one.path.far.at(-1) ?? 0) - one.s;
          return (
            pocket(one, crossings) ||
            (one.collection !== undefined && usable < works.garbage.spacing + works.garbage.clearance)
          );
        })
      )
        continue;
      crew?.gang.push(...made);
      if (
        fleet === "cars" &&
        !me.dream &&
        !old &&
        id !== manners.patrol.model &&
        id !== "schoolbus" &&
        !workModel(id) &&
        chance() < manners.patrol.share
      )
        patrols(made[0], w, forth, rule);
      for (const one of made) {
        if (yard) one.draw = yard.slots.pop() ?? -1;
        if (bike) one.tall = Math.max(one.tall, riders.mount(one, rides, chance));
        rides.push(one);
        lay(one.x, one.y, one.z, 2, one);
        if (crew)
          for (let d = 0; d < one.s; d += 2) {
            const q = spot(one.path, d);
            plough(one, q.x, q.y, q.dx, q.dy, (one.s - d) / 6);
          }
      }
      return made[0];
    }
    return null;
  };
  const enters = (model: string, paint: string, at: Free): Ride | null => {
    const kind = street.list.findIndex((v) => v.id === model),
      car = street.list[kind],
      {
        x,
        y,
        m: { face },
      } = at,
      c = Math.cos(face),
      s = Math.sin(face),
      z = height(x, y, false);
    if (
      !car ||
      z === null ||
      street.slots.length < 1 + HELD ||
      ![0, 6, 12, 18].every((d) => free(x + c * d, y + s * d, d ? 2 : 5))
    )
      return null;
    dressed(paint);
    const r: Ride = {
      fleet: "cars",
      kind,
      path: {
        at: [x - c * BACK, y - s * BACK, x + c * FORE, y + s * FORE],
        up: [0, 0],
        far: [0, BACK + FORE],
        pace: [9, 9],
      },
      s: BACK,
      v: 0,
      way: 0,
      forth: true,
      lane: 0,
      paint: new THREE.Color(paint),
      front: car.front,
      rear: car.rear,
      wide: roadWidth(car),
      tall: car.tall,
      model,
      gap: 99,
      lead: 0,
      wait: 0,
      x,
      y,
      z,
      dx: c,
      dy: s,
      move: start(face, chance()),
      rider: null,
      draw: street.slots.pop() ?? -1,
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
      seen: BACK,
      by: null,
      own: Math.floor(chance() * 4096),
      nerve: unshaken(),
      turn: null,
      over: 0,
      left: false,
      open: 0,
      legs: [],
      free: at,
    };
    street.harm.clean(r.draw);
    rides.push(r);
    return r;
  };
  const returns = (r: Ride, { x, y, z, face }: { x: number; y: number; z: number; face: number }): boolean => {
    const draw = r.yard?.slots.pop(),
      dx = Math.cos(face),
      dy = Math.sin(face),
      deck = world.deck(x, y),
      up2 = Number(deck !== null && Math.abs(deck - z) < 1);
    if (draw === undefined || !r.team) return false;
    r.team.sits = [];
    Object.assign(r, {
      draw,
      x,
      y,
      z,
      dx,
      dy,
      path: {
        at: [x - dx * BACK, y - dy * BACK, x + dx * FORE, y + dy * FORE],
        up: [up2, up2],
        far: [0, BACK + FORE],
        pace: [2, 2],
      },
      s: BACK,
      seen: BACK,
      v: 0,
      gap: 99,
      lead: 0,
      wait: 0,
      by: null,
      gates: [],
      legs: [{ ...r.legs[0], end: BACK + FORE }],
      off: 0,
      over: 0,
      slide: 0,
      turn: null,
      hit: undefined,
      eyes: undefined,
      him: false,
      left: true,
      kept: true,
      nerve: { ...r.nerve, does: "left", since: uni.uT.value },
    });
    rides.push(r);
    return true;
  };
  return { arrive, enters, returns, plough };
};
