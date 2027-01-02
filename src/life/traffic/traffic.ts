import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { float } from "three/tsl";
import { cityOf } from "../../base/city-styles/city.ts";
import { flashOf } from "../../base/contracts/vehicles.ts";
import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { json, lots, me, uni } from "../../base/core/runtime-globals.ts";
import { cellOf, cells } from "../../base/core/spatial-hash-cells.ts";
import { layers, world as settings } from "../../base/core/world-settings.ts";
import { now as skyNow } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import { quality } from "../../base/quality/settings.ts";
import { teams } from "../../place/buildings/old-town/horse-teams.ts";
import { footed } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import {
  apart,
  boxes,
  type Gate,
  type Mover,
  nextGate,
  seek,
  settle,
  spotOn,
  traced,
} from "../../place/ground/roads/junctions.ts";
import { drives } from "../../place/ground/roads/road-network.ts";
import { beacons } from "../../place/nature/sky/beacons.ts";
import { day, much } from "../../place/street/daily-schedule/index.ts";
import { beat, lamp, side } from "../../place/street/furniture/traffic-light-phases.ts";
import type { Row } from "../../place/street/props/prop-rows.ts";
import { hailed, hails, NODS } from "../../place/street/sitting/greetings.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { mood, nearDanger } from "../../place/street/street-life/danger-state.ts";
import {
  type Can,
  next as feels,
  halts,
  type Fleet as Scared,
  drives as shaken,
} from "../../place/street/street-life/driver-panic.ts";
import { horns } from "../../place/street/street-life/horns.ts";
import { fault, hurry, late, manners } from "../../place/street/street-life/manners.ts";
import { isStall, marketStreets } from "../../place/street/street-life/market.ts";
import { admired } from "../../place/street/street-life/onlookers.ts";
import { HELD, housed, stood as standsOn } from "../../place/street/street-life/parking.ts";
import { lampsOf, rescue } from "../../place/street/street-life/rescue.ts";
import { queued as behind, frets } from "../../place/street/street-life/temper.ts";
import type { Pose } from "../../place/street/street-life/u-turn-path.ts";
import { signals } from "../../place/street/street-life/vehicle-lights.ts";
import { barred } from "../../place/street/street-life/vehicle-obstacles.ts";
import {
  collection,
  collectionHour,
  collectionPace,
  WORKS_LIST,
  type WorkModel,
  workLights,
  workModel,
  works,
} from "../../place/street/street-life/works.ts";
import { young } from "../../play/character/current-character.ts";
import { parked as standing } from "../../play/player/move.ts";
import { coated, coatRow, dressed } from "../../play/police/livery.ts";
import { ram } from "../../play/police/ram.ts";
import { jet } from "../aircraft/parked-aircraft.ts";
import crashes from "../crashes/car-collisions.json" with { type: "json" };
import type { Slides } from "../crashes/car-collisions.ts";
import { sitsFor } from "../crashes/rail-return.ts";
import { parkedSpan } from "../damage/parked-damage.ts";
import { crowdDay, shutToday } from "../events/crowd-days/crowd-areas.ts";
import { CUT } from "../people/aboard.ts";
import { pitch, sway, travel, steer as wheelTurn } from "../people/motion.ts";
import { type Passengers, passengers } from "../people/passengers.ts";
import { seatsFor } from "../people/riding.ts";
import type { Loose } from "../people/runaway-horses.ts";
import { rearOf } from "../public-transport/articulation.ts";
import type { Box } from "../public-transport/bus-sightlines.ts";
import { busModels } from "../public-transport/bus-takeover.ts";
import { alarm } from "./alarm.ts";
import { unlit } from "./bike-geometry.ts";
import { contacts } from "./contact-shadows.ts";
import { riders as crowd, type Rider } from "./cyclists.ts";
import { slowest } from "./decorated-cars.ts";
import { decoratedGlow } from "./decorated-lights.ts";
import { trafficModels } from "./detailed-car-rules.ts";
import { fineCars } from "./detailed-cars.ts";
import { lampColour, lampFault, lampOfModel } from "./headlights.ts";
import { blank, spot } from "./lane-paths.ts";
import * as steer from "./lane-steering.ts";
import { parkedRounds, parkedVehicles, rowOf } from "./parked-vehicles.ts";
import { bikeOf, passing, quiet } from "./passing.ts";
import { patrolDispatch } from "./patrol-dispatch.ts";
import {
  type Counts,
  type Disc,
  type Ground,
  heightOf,
  type Parked,
  type Ride,
  type Rule,
  type Sunk,
  type Taken,
  type Turning,
  unknown,
  type Walker,
  type Way,
} from "./ride.ts";
import { rightOfWay } from "./right-of-way.ts";
import { closed, routePlanning } from "./route-planning.ts";
import { geared, lever, still, tremble } from "./snow-blower.ts";
import { due, hold } from "./snow-plough.ts";
import { spray } from "./snow-spray.ts";
import { streetQueries } from "./street-queries.ts";
import rules from "./traffic.json" with { type: "json" };
import { CELL, GRID, NEWS, peak, REACH } from "./traffic-limits.ts";
import { startState } from "./traffic-state.ts";
import { garage, packed, type Vehicle } from "./vehicle-renderer.ts";
import { heft } from "./vehicle-weight.ts";
import { vehiclesEntering } from "./vehicles-entering.ts";
import { stateOf } from "./wheel-parts.ts";

const GIVES = 1.2;
const WAITED = 6,
  SEES = 0.9,
  KERB = 9,
  FORGETS = 32,
  EASY = 1.3,
  HALTS = 0.5;
const RAMP_PAINT = "#e8e9e4";
const STAYS = 90,
  NEAR = 55,
  MOST = 220,
  SPARE = 2.4,
  WEARY = 60,
  CREEPS = 1.8,
  NOSES = 0.7,
  EDGES = 0.9,
  SHY = 2.2,
  SLAMS = 7.5,
  LITTER = 60,
  FALLS = 1.5,
  BLINKS = 0.9,
  JAM = 5,
  SLOWS = 48;
const ONE = new THREE.Vector3(1, 1, 1),
  ALONG = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

const spread = async <T>(work: Generator<void, T>): Promise<T> => {
  for (let t = performance.now(); ; ) {
    const step = work.next();
    if (step.done) return step.value;
    if (performance.now() - t > 5) {
      await new Promise((go) => {
        setTimeout(go);
      });
      t = performance.now();
    }
  }
};
export const traffic = async (scene: THREE.Scene, world: Ground) => {
  const state = startState();
  const [net, riders, ...lists] = await Promise.all([
      drives(),
      crowd(scene),
      ...[
        "index",
        "school-1",
        "police-1",
        "rescue-1",
        "decorated-1",
        WORKS_LIST,
        "apron-2",
        "bikes-2",
        "helmets",
        "motorcycle-1",
      ].map((name) => json<Vehicle[]>(`/models/rides/${name}.json?3`)),
    ]),
    list = trafficModels([...lists.flat(), ...busModels]);
  const chance = lots(Math.floor(Math.random() * 1e9) + 3),
    arms = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    signs = new Map<number, number[]>();
  const ways: Way[] = net.ways.map(([a, b, f, back, wide, kmh, rank, up, bike, ...at], me2) => {
    const far = [0];
    for (let k = 2; k < at.length; k += 2)
      far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]));
    for (const e of [a, b]) arms.set(e, [...(arms.get(e) ?? []), me2]);
    for (let k = 1; k < far.length; k += 1)
      for (let s = far[k - 1]; s <= far[k]; s += 24) {
        const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1),
          cell = `${Math.floor((at[k * 2 - 2] + (at[k * 2] - at[k * 2 - 2]) * t) / GRID)},${Math.floor((at[k * 2 - 1] + (at[k * 2 + 1] - at[k * 2 - 1]) * t) / GRID)}`;
        near.set(cell, (near.get(cell) ?? new Set()).add(me2));
      }
    return {
      ends: [a, b],
      lanes: [f, back],
      wide,
      pace: kmh / 3.6,
      rank,
      up: up === 1,
      bike,
      at,
      far,
      long: far[far.length - 1],
      unbuilt: null,
      later: null,
    };
  });
  net.lights.forEach(([x, y, r], k) => {
    for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i += 1)
      for (let j = Math.floor((y - r) / GRID); j <= Math.floor((y + r) / GRID); j += 1)
        signs.set(cellOf(i, j), [...(signs.get(cellOf(i, j)) ?? []), k]);
  });
  const crossings = boxes(ways, net.trim, net.lights, await spread(seek(ways, net.trim)));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const street = await garage(scene, loader, list, MOST, false),
    fine = fineCars(scene, street, (code, plain, p, n, tone) =>
      coated(plain, coatRow(code, packed), p, n, tone, float(1)),
    ),
    contact = contacts(scene, MOST * 2 + rules.ploughs.gangs * 6 + rules.carts.most + 4 + 2 * HELD),
    warns = signals(scene),
    noise = horns(),
    flashes = beacons(scene),
    glows = decoratedGlow(scene),
    throws = spray(scene, 24);
  let folk: Passengers | null = null;
  passengers(scene, true)
    .then((made) => {
      folk = made;
    })
    .catch((e: unknown) => {
      console.warn("no car passengers", String(e));
    });
  let jammed = -99,
    asked = false,
    fresh = 160,
    harnessed = false;
  const beam = headbeams(scene, MOST),
    beamTint = new THREE.Color();
  const rides: Ride[] = [],
    parked: Parked[] = [],
    discs = cells(CELL, (): Disc => ({ x: 0, y: 0, z: 0, r: 0, who: null, walks: null, him: false, stuck: false }));
  const queries = streetQueries({ ways, near, discs, net });
  const { limit, streets, kerb, taken, free, lay } = queries;
  const stops = (who: Ride): boolean => {
    const g = nextGate(who);
    return g !== undefined && g.a - who.s - who.front < 5;
  };
  const emptyMarket = (): void => {
    if (!past() && !me.dream)
      for (let k = rides.length - 1; k >= 0; k -= 1) if (state.stalled.has(rides[k].way) && !rides[k].call) gone(k);
  };
  Promise.all([
    import("../../place/street/props/prop-rows.json"),
    import("../../place/street/props/feet-1.json"),
    import("../../place/street/props/prop-rows.ts"),
  ])
    .then(([rows, feet, { postsOf }]) => {
      state.stalled = marketStreets(
        ways,
        (rows.default as Row[])
          .filter(isStall)
          .map((r) => postsOf(r, (feet.default as Record<string, number[][]>)[r.model])),
      );
      emptyMarket();
    })
    .catch((e) => {
      console.warn("no market streets", String(e));
    });
  const back = new Map<string, number>();
  const routes = routePlanning({
    ways,
    arms,
    net,
    crossings,
    back,
    chance,
    state,
  });
  const { extend, rejoin, lanesHere, count, clearLoads } = routes;
  const roads = { ways, near, crossings, net, arms };
  const { patrols, send } = patrolDispatch({
    chance,
    roads,
    street,
    rides,
    routes,
    queries,
    world,
    dressed,
  });
  const { arrive, enters, returns, clear2 } = vehiclesEntering(state, {
    chance,
    roads,
    street,
    rides,
    riders,
    routes,
    queries,
    world,
    patrols,
    dressed,
  });
  const nose = blank(),
    at = blank(),
    mid = blank(),
    soon = blank(),
    tail = blank(),
    head = blank();
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const rushed = (level: number): number => level * (1 + (rules.cars.rush - 1) * peak(level));
  const strict = (r: Ride, far: number): void => {
    const { patrol, bump } = manners,
      o = r.after,
      calm = (q: Ride): boolean => q.nerve.does === "rides" && !q.turn && !q.over && !q.left,
      some = ([a, b]: number[]): number => a + chance() * (b - a);
    if (r.halt && state.clock > r.halt.until) {
      r.meek ||= r.halt.as !== "aside";
      r.halt = undefined;
      r.over = 0;
      r.after = undefined;
    }
    if (r.halt) {
      r.over = r.v > 0.1 && r.halt.as !== "bumped" ? -patrol.aside : r.over;
      return;
    }
    if (o && !rides.includes(o)) r.after = undefined;
    else if (
      o &&
      !o.halt &&
      far < patrol.sees &&
      o.v > 3 &&
      calm(r) &&
      calm(o) &&
      Math.hypot(o.x - r.x, o.y - r.y) < patrol.near &&
      r.legs[0].key === o.legs[0].key &&
      ways[o.legs[0].key >> 1].pace < 20 &&
      o.gates.every((g) => g.b < o.s + o.rear || g.a - o.s > patrol.free) &&
      r.gates.every((g) => g.b < r.s + r.rear || g.a - r.s > patrol.free)
    ) {
      const until = state.clock + some(patrol.lasts);
      o.halt = { until, as: "stopped" };
      r.halt = { until: until + 2.5, as: "patrol" };
      noise.horn(r, uni.uT.value, 0.9, false);
    }
    const by = r.by as Ride | null;
    if ((r.blind ?? 0) > state.clock) {
      if (r.gap > 0.3 || !by?.yard) {
        if (!by) r.blind = undefined;
        return;
      }
      const until = state.clock + some(bump.lasts);
      r.blind = undefined;
      shove(by, r.dx * bump.push, r.dy * bump.push, 0.6);
      r.v = 0;
      by.halt = { until, as: "bumped" };
      r.halt = { until: until + 3, as: "bumped" };
      noise.bump(r);
    } else if (
      state.clock - state.bumped > bump.again &&
      fault(r.own) === "dreams" &&
      by?.yard &&
      by.fleet === "cars" &&
      !by.halt &&
      !r.meek &&
      far < bump.sees &&
      r.v > 2 &&
      by.v < 1 &&
      r.gap < bump.from &&
      r.gap > 2 &&
      calm(r) &&
      calm(by)
    ) {
      state.bumped = state.clock;
      r.blind = state.clock + 6;
    }
  };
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
  const { yields, see } = rightOfWay({
    rides,
    ways,
    state,
    chance,
    at,
    discs,
    nose,
    young,
  });
  const lit = (): boolean => !me.dream && !past();
  let dark: ReadonlySet<number> = new Set();
  const green = (k: number, dx: number, dy: number, t: number) =>
    dark.has(k) || lamp(k, side(net.lights[k][3], dx, dy), t) === "green";
  const holds = (who: Ride | Box, knot: number, exit?: string): boolean => {
    if ("gates" in who)
      for (const g of who.gates) if (g.held && g.knot === knot && (!exit || g.exit === exit)) return true;
    return false;
  };
  const stays: Counts = (who, g, left) => !holds(who, g.knot, g.exit) && (who.v * who.v) / 5 < left,
    bars: Counts = (who, g) => !("gates" in who) || stops(who) || (who.v < 0.25 && !holds(who, g.knot)),
    point: [number, number] = [0, 0];
  const may = {
    green: (m: Mover, g: Gate) => {
      if (g.light < 0 || !lit() || (m as Ride).escape || (m as Ride).nerve.does === "flees") return true;
      const [x, y] = spotOn(m.path, g.a - 1),
        [u, v] = spotOn(m.path, g.a),
        slack = (m as Ride).fleet === "cars" ? late((m as Ride).own) : 0;
      return (
        green(g.light, u - x, v - y, state.clock) ||
        ((m as Ride).call !== undefined && m.v < rescue.red) ||
        (slack > 0 && green(g.light, u - x, v - y, state.clock - slack))
      );
    },
    room: (m: Mover, g: Gate) => {
      if (((m as Ride).call?.held ?? 0) > rescue.stuck / 2) return true;
      const own = m.front - m.rear + SPARE,
        next = m.gates[m.gates.indexOf(g) + 1],
        end = next && !next.held ? next.a : Infinity;
      let need = own;
      for (const o of rides) if (o !== m && holds(o, g.knot, g.exit)) need += o.front - o.rear + SPARE;
      if (need > own && g.b + need > end) return false;
      for (let d = 0.5; d < need; d += 1.5) {
        if (g.b + d > m.path.far[m.path.far.length - 1]) break;
        const [x, y] = spotOn(m.path, g.b + d, point);
        if (taken(m, g, x, y, g.b + d, 0.2, stays, need - d)) return false;
      }
      return true;
    },
    clear: (m: Mover, g: Gate) => {
      const t = traced(m, g);
      for (let k = 0; k < t.length; k += 3) if (taken(m, g, t[k + 1], t[k + 2], t[k], 0.1, bars, 0)) return false;
      return true;
    },
  };
  const seen: (steer.Seen & { lead: number; who: unknown })[] = [],
    met: unknown[] = [],
    afoot: (steer.Near & { walks: Walker })[] = [],
    flank: steer.Seen[] = [];
  const meet = (d: number, who: unknown, x: number, y: number, need: number, gain = 0, lead = 0): void => {
    const ex = x - at.x,
      ey = y - at.y,
      along = ex * at.dx + ey * at.dy;
    if (Math.abs(along) > 0.9 || met.includes(who)) return;
    met.push(who);
    seen.push({
      lateral: ey * at.dx - ex * at.dy,
      need,
      gap: Math.max(0.05, d + along - need * 0.6 + gain),
      lead,
      who,
    });
  };
  const weave = (r: Ride, t: number) => {
    const p = r.path,
      from = r.s + r.front;
    seen.length = met.length = afoot.length = flank.length = 0;
    spot(p, from, 1, nose);
    const gate = nextGate(r),
      line = gate ? gate.a - from : Infinity;
    let halt = line < 14 ? Math.max(0.1, line) : 99;
    for (let d = 0.6, k = nose.k; d <= Math.min(12, 6 + r.v * 1.6); d += 1.2) {
      k = spot(p, from + d, k, at).k;
      if (halt === 99 && lit())
        for (const l of signs.get(cellOf(Math.floor(at.x / GRID), Math.floor(at.y / GRID))) ?? []) {
          const [x, y, q] = net.lights[l];
          if (
            !r.gates.some((g) => g.light === l) &&
            Math.hypot(nose.x - x, nose.y - y) >= q &&
            Math.hypot(at.x - x, at.y - y) < q &&
            !green(l, nose.dx, nose.dy, t) &&
            d > (r.v * r.v) / 9
          )
            halt = Math.max(0.1, d - 0.8);
        }
      for (const off of steer.LINES)
        if (off && world.solid(at.x - at.dy * off, at.y + at.dx * off))
          seen.push({ lateral: off, need: 0.3, gap: d, lead: 0, who: null });
      for (const q of world.posts(at.x, at.y, 3)) meet(d, q, q.x, q.y, q.r + 0.5);
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q],
              same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
            if (o.walks && !met.includes(o) && !apart(o.z - r.z, d)) {
              const ex = o.x - at.x,
                ey = o.y - at.y;
              if (Math.abs(ex * at.dx + ey * at.dy) <= 0.9)
                afoot.push({
                  lateral: ey * at.dx - ex * at.dy,
                  ahead: d,
                  child: (o.walks.kind ?? 0) >= riders.grown,
                  walks: o.walks,
                });
            }
            if (o.who !== r && !apart(o.z - r.z, d))
              meet(
                d,
                o,
                o.x,
                o.y,
                o.r + 0.3 + (o.who ? 0.2 : 0.3),
                Math.max(0, (o.who?.v ?? 0) * same) * 1.4,
                o.who && same > 0.3 ? o.who.v * same : 0,
              );
          }
    }
    for (let d = -5; d < 0.6; d += 1.4) {
      spot(p, Math.max(0, from + d), 1, at);
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q],
              ex = o.x - at.x,
              ey = o.y - at.y;
            if (o.who && o.who !== r && o.r > 0.5 && Math.abs(ex * at.dx + ey * at.dy) < 1 && !apart(o.z - r.z, d))
              flank.push({ lateral: ey * at.dx - ex * at.dy, need: o.r + 0.6, gap: 0 });
          }
    }
    const gaps = steer.flanked(steer.free(seen), flank, r.off);
    const goal = halt < 99 ? steer.nearest(r.off) : steer.line(gaps, r.off),
      look = steer.peeks(r.off, steer.LINES[goal], gaps[steer.nearest(r.off)], t - r.turned);
    if (look && goal !== r.goal) {
      r.peek = look;
      r.turned = t;
    }
    r.goal = goal;
    r.calm = steer.calm(afoot, r.off);
    r.gap = Math.min(halt, steer.room(gaps, r.off, r.goal));
    const next = seen.find((o) => o.gap === r.gap);
    r.lead = next?.lead ?? 0;
    r.by = (next?.who as { who?: unknown } | null)?.who ?? null;
    if (steer.rings(gaps[0], r.v, r.lead, t - r.rang)) {
      const heard = afoot.filter((o) => Math.abs(o.lateral) < 1.3);
      if (heard.length) {
        r.rang = t;
        noise.bell(r);
        for (const { walks } of heard) walks.shy = { x: r.x, y: r.y, dx: r.dx, dy: r.dy, left: 2.5 };
      }
    }
  };
  const { planUTurn, turned, passes, leaves, views } = passing({
    ways,
    net,
    discs,
    at,
    world,
  });
  const poseOf = ({ way, k }: Turning): Pose => {
    const i = Math.min(way.length - 2, Math.floor(k)),
      f = Math.min(1, k - i),
      a = way[i],
      b = way[i + 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, face: a.face + (b.face - a.face) * f, way: b.way };
  };
  const litter: { one: Parked; t: number }[] = [];
  const beside2 = (r: Ride, far: number): { x: number; y: number } => {
    const [x, y] = [r.x - r.dy * far, r.y + r.dx * far];
    return world.solid(x, y) ? { x: r.x + r.dy * far, y: r.y - r.dx * far } : { x, y };
  };
  const quits = (r: Ride, k: number): void => {
    const { nerve, model, paint, x, y, z, dx, dy } = r,
      bike = bikeOf(r),
      spot2 = beside2(r, bike ? 0.7 : r.wide / 2 + 0.55),
      id = r.rider
        ? riders.nameOf(r.rider)
        : (world.drives?.(r) ?? riders.nameOf({ who: r.own % riders.grown } as Rider));
    r.left = true;
    r.gates = [];
    if (bike) {
      const at2 = { model, paint: `#${paint.getHexString()}`, x, y, z, face: Math.atan2(dy, dx), lies: true };
      gone(k);
      const one = park(at2);
      if (one) litter.push({ one, t: uni.uT.value });
    }
    world.alight?.(
      id,
      { ...spot2, z, face: Math.atan2(spot2.y - nerve.y, spot2.x - nerve.x) },
      { x: nerve.x, y: nerve.y },
      model,
    );
  };
  const place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3(),
    ray = new THREE.Matrix4(),
    lean = new THREE.Euler(),
    seatPlace = new THREE.Matrix4(),
    seatLocal = new THREE.Matrix4();
  let frame = 0,
    dream = me.dream,
    era = past(),
    eager = 160,
    ramped = new Map<string, Parked>(),
    worksAgain = 0;
  const gone = (k: number) => {
    const r = rides[k];
    riders.part(r);
    if (r.yard && r.draw >= 0) {
      r.yard.harm.clean(r.draw);
      r.yard.cars.setVisibleAt(r.draw, false);
      r.yard.slots.push(r.draw);
    }
    r.crew?.gang.splice(r.crew.gang.indexOf(r), 1);
    rides.splice(k, 1);
  };
  const unseen = (r: Ride, far: number): boolean =>
    far > 60 && me.lift < 20 && (r.x - me.x) * Math.cos(me.look) + (r.y - me.y) * Math.sin(me.look) < far * 0.3;
  const one = (r: Ride) => (r.crew && r.crew.gang[0] !== r ? 0 : 1);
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
  const step = (dt: number) => {
    fine.restore();
    state.clock += dt;
    beat.value = state.clock;
    frame += 1;
    if (dream !== me.dream) {
      dream = me.dream;
      eager = fresh = 160;
    }
    if (era !== past()) {
      era = past();
      eager = 160;
      for (let k = rides.length - 1; k >= 0; k -= 1) if (rides[k].fleet === "bikes") gone(k);
      emptyMarket();
    }
    if (state.feast !== crowdDay()) {
      state.feast = !state.feast;
      eager = 160;
      if (state.feast) {
        for (let k = rides.length - 1; k >= 0; k -= 1) if (closed(ways[rides[k].way])) gone(k);
        for (const p of parked.slice()) if (p !== state.tractor && shutToday(p.x, p.y)) unpark(p);
      }
    }
    const on = layers(),
      high = me.lift > 150,
      full = on.cars && !high,
      want = {
        carts:
          era && state.stable && full
            ? Math.round(
                Math.min(rules.carts.most, (lanesHere() / rules.carts.room) * (0.3 + rushed(much("cars", me.x, me.y)))),
              )
            : 0,
        cars:
          full && !era
            ? Math.round(Math.min(rules.cars.most, (lanesHere() / rules.cars.room) * rushed(much("cars", me.x, me.y))))
            : 0,
        bikes:
          on.bikes && me.lift < 90
            ? Math.round(
                rules.bikes.most * much("bikes", me.x, me.y) * (me.dream ? 1.6 : era ? rules.bikes.old.share : 1),
              )
            : 0,
        buses: 0,
        ploughs: due(rules.ploughs, uni.uSeason.value.x, full && !era && !me.dream),
      },
      have = { carts: 0, cars: 0, bikes: 0, buses: 0, ploughs: 0 };
    if ((want.ploughs || state.wished) && !asked) {
      asked = true;
      json<Vehicle[]>("/models/rides/machines-4.json")
        .then((l) => garage(scene, loader, l, rules.ploughs.gangs * 6 + HELD, true))
        .then((y) => {
          state.depot = y;
        })
        .catch((e) => {
          console.warn("no ploughs", String(e));
        });
    }
    if (era && !harnessed) {
      harnessed = true;
      Promise.all([
        json<Vehicle[]>("/models/rides/drawn-1.json").then((l) =>
          garage(scene, loader, l, rules.carts.most + 4 + HELD, false),
        ),
        teams(scene),
      ])
        .then(([yard, drives]) => {
          state.stable = { yard, drives };
          eager = 160;
        })
        .catch((e) => {
          harnessed = false;
          console.warn("no horses in the street", String(e));
        });
    }
    if (state.stable) state.stable.yard.cars.visible = era;
    const { works: serves } = cityOf(settings.get().style),
      d = day(),
      shift = serves && collectionHour(d.weekday, settings.get().hour);
    if (!serves) {
      state.tractor = null;
      for (const p of parked.slice()) if (workModel(p.model)) unpark(p);
    }
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const { model } = rides[k];
      if (workModel(model) && (!serves || (model === "garbage-truck" && !shift))) gone(k);
    }
    discs.clear();
    clearLoads();
    for (const r of rides) {
      while (r.legs.length > 1 && r.legs[0].end < r.s + r.rear) r.legs.shift();
      if (r.fleet !== "bikes") for (const { key: k, lane: n } of r.legs) count(k, n, r.front - r.rear + 2);
    }
    for (const r of rides) {
      if (!r.kept && !r.call && !r.free) have[r.fleet] += one(r);
      for (let d = r.rear + 1; d <= r.front - 0.6; d += 1.9) lay(r.x + r.dx * d, r.y + r.dy * d, r.z, r.wide / 2, r);
      if (r.fleet === "bikes") lay(r.x, r.y, r.z, 0.45, r);
    }
    for (const b of world.buses?.() ?? [])
      for (let d = b.rear + 1.1; d < b.front - 0.6; d += 1.9) lay(b.x + b.dx * d, b.y + b.dy * d, b.z, b.wide / 2, b);
    for (const p of world.people()) lay(p.x, p.y, p.z, 0.35, null, p);
    for (const l of world.loose?.() ?? []) lay(l.x, l.y, l.z, l.r, null, null, false, l.stuck);
    const his = world.his?.() ?? null;
    if (me.lift < 2.5 && !offered.carried) {
      if (his) {
        const front = rowOf(me.x, me.y, his.face, his),
          back = his.joint === undefined ? null : rearOf({ x: me.x, y: me.y, face: his.face }, his.joint);
        for (const { x, y, r } of front) lay(x, y, NaN, r, null, null, true);
        if (back) for (const { x, y, r } of rowOf(back.x, back.y, back.face, back)) lay(x, y, NaN, r, null, null, true);
        if (his.halts)
          for (const { x, y, r } of barred(me, { ...his, halts: his.halts })) lay(x, y, NaN, r, null, null, true);
      } else lay(me.x, me.y, NaN, 0.8, null, null, true);
    }
    for (const p of parked) {
      const { x, y, z, kind, draw, yard } = p,
        far = Math.hypot(x - me.x, y - me.y);
      for (const c of parkedRounds(p)) lay(c.x, c.y, z, c.r + 0.1, null, null, false, true);
      yard.cars
        .setGeometryIdAt(draw, yard.shapeAt[kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1)])
        .setVisibleAt(draw, far < 220);
    }
    if (serves && full && !state.tractor && !state.tractorTaken) {
      const { x, y, face, paint } = works.tractor,
        z = world.height(x, y);
      if (z !== null && Math.hypot(x - me.x, y - me.y) < REACH && !world.solid(x, y) && free(x, y, 3))
        state.tractor = park({ model: "farm-tractor", x, y, z, paint, face, driver: 0 });
    }
    apronParks();
    if (shift && want.cars && state.clock >= worksAgain) {
      worksAgain = state.clock + works.garbage.retry;
      if (arrive("cars", true, "garbage-truck")) have.cars += 1;
    }
    for (const f of ["cars", "bikes", "carts"] as const) want[f] = Math.round(want[f] * quality().traffic);
    for (const f of ["cars", "bikes", "carts"] as const)
      for (let k = 0; k < (eager > 0 ? 5 : 1) && have[f] + k < want[f]; k += 1) arrive(f, eager > 0);
    if (eager > 0) eager -= 1;
    if (state.depot) {
      state.depot.cars.visible = have.ploughs > 0 || parked.some((p) => p.yard === state.depot);
      if (have.ploughs < want.ploughs) arrive("ploughs", fresh > 0 && !have.ploughs);
      if (fresh > 0) fresh -= 1;
    }
    const { impatientHorns, notice } = mood();
    for (const r of rides) r.escape = notice > 0 && nearDanger(r, (at) => views(r, at));
    settle(rides, state.clock, may, back);
    const now = uni.uT.value,
      awake = quiet() < NEWS;
    warns.begin();
    let jam = 0;
    for (let k = litter.length - 1; k >= 0; k -= 1) {
      const { one, t } = litter[k],
        far = Math.hypot(one.x - me.x, one.y - me.y);
      if (!parked.includes(one)) litter.splice(k, 1);
      else if (
        now - t > LITTER &&
        quiet() > LITTER &&
        (far > 200 ||
          (far > 60 && me.lift < 20 && (one.x - me.x) * Math.cos(me.look) + (one.y - me.y) * Math.sin(me.look) < 0))
      ) {
        unpark(one);
        litter.splice(k, 1);
      }
    }
    contact.begin();
    flashes.begin();
    glows.begin();
    throws.begin();
    riders.begin();
    folk?.begin();
    let beams = 0;
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const r = rides[k],
        bike = r.fleet === "bikes",
        rule: Rule = rules[r.fleet],
        p = r.path,
        far = Math.hypot(r.x - me.x, r.y - me.y);
      let open = !r.turn && !r.free;
      while (open && unknown(r)) open = extend(r);
      const left2 = p.far[p.far.length - 1] - r.s;
      if (
        r.sunk
          ? r.sunk.gone
          : r.lost
            ? unseen(r, far) && far > STAYS
            : r.free
              ? false
              : r.call
                ? era || !on.cars || (!r.turn && left2 < r.front + 0.5)
                : !r.kept &&
                  (far > (bike ? 220 : REACH * 1.12) ||
                    (!r.turn && left2 < r.front + 0.5) ||
                    (r.left && quiet() > LITTER && unseen(r, far)) ||
                    !want[r.fleet] ||
                    (have[r.fleet] > want[r.fleet] * 1.2 && far > 90) ||
                    (r.wait > WEARY && !r.crew && unseen(r, far)))
      ) {
        if (!r.call) have[r.fleet] -= one(r);
        gone(k);
        continue;
      }
      const fleet: Scared | null = bike ? "bikes" : r.fleet === "cars" || r.fleet === "carts" ? r.fleet : null,
        team = r.team ?? null,
        drawn = team ? (r.yard?.list[r.kind].drawn ?? null) : null;
      if (fleet && !r.call && !r.free && (awake || r.escape || r.nerve.does !== "rides")) {
        const was = r.nerve.does,
          plan: { now: Turning | null } = { now: null },
          can = (): Can => {
            plan.now = planUTurn(r);
            const amid = !bike && r.gates.some((g) => g.held);
            return {
              turns: plan.now !== null,
              leaves: !amid && (bike ? !!r.rider && !r.rider.child : r.model !== "schoolbus" && !team),
              stands: !amid,
            };
          };
        const done =
          was === "leaves"
            ? r.v < 0.3 && now - r.nerve.since > (bike ? 0.35 : 0.9) && (bike || r.open >= 1)
            : was === "turns" && r.turn === null;
        r.nerve = feels(r.nerve, fleet, {
          t: now,
          dt,
          own: r.own,
          news: alarm.heard(r, r.nerve.heard, now, (a) => views(r, a)),
          x: r.x,
          y: r.y,
          dx: r.dx,
          dy: r.dy,
          v: r.v,
          can,
          done,
          escape: r.escape,
        });
        const { does } = r.nerve,
          luck = (r.own * 0.381966) % 1;
        if (does !== was) {
          if (does === "turns") {
            r.turn = plan.now;
            r.over = 0;
          }
          if (does === "starts" && far < 90 && !team) {
            if (r.v > 2) noise.brakes(r, bike);
            if (!bike && luck < 0.3) noise.horn(r, now, luck, true);
          }
          if (does === "left") {
            quits(r, k);
            if (bike) {
              have.bikes -= 1;
              continue;
            }
          }
        }
        if (
          !bike &&
          !team &&
          !r.left &&
          r.wait > 1.2 &&
          far < 110 &&
          now - r.rang > 3 + luck * 5 &&
          r.by &&
          quiet() < 45 &&
          impatientHorns &&
          noise.horn(r, now, luck, luck > 0.5)
        )
          r.rang = now;
        if (does === "leaves" && !bike && r.v < 0.05) r.open = Math.min(1, r.open + dt * 3);
      }
      const place3 = !bike && !team && !r.left && !r.turn && !r.free && r.wait > 1 && far < 110 ? behind(r) : 0;
      if (place3 && !his?.serves) {
        jam += 1;
        const does = frets(r.wait, now - r.rang, r.own, place3 > 1);
        if (does === "flash") {
          r.rang = now;
          r.blinks = now;
        } else if (impatientHorns && does && noise.horn(r, now, (r.own * 0.381966) % 1, does === "long")) {
          r.rang = now;
          if (place3 === 1) r.blinks = now;
        }
      }
      const nerve = fleet && r.nerve.does !== "rides" ? r.nerve : null,
        wild = nerve && fleet ? shaken(nerve, fleet) : null;
      if (r.lost && state.clock > (r.halt?.until ?? 0) && (frame + r.look) % 60 === 0) leaves(r);
      if (r.turn && turned(r, r.turn, dt)) {
        if (r.turn.home === undefined) rejoin(r, r.turn);
        else {
          Object.assign(r, { s: r.turn.home, turn: null, off: 0, over: 0, slide: 0 });
        }
      } else if (r.turn?.home !== undefined && r.wait > crashes.returns.again) astray(r);
      if (r.s > 160 && !r.turn) {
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
      }
      spot(p, r.s + r.front * 0.5, 1, mid);
      if (!r.turn && !r.free && (frame + r.look) % (bike ? 6 : 3) === 0) {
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
      const leg = r.legs[0],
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
      const workPace = r.collection ? collectionPace(r.collection, clear) : Infinity;
      const rest = r.call && !r.call.there ? until(r) : Infinity;
      if (r.call && !r.call.there) {
        r.call.held = r.v < 0.3 ? r.call.held + dt : 0;
        if ((frame + r.look) % 12 === 0) yields(r, r.call.held);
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
      const asks = uni.uT.value - (r.calls ?? -9) < 0.3,
        left3 =
          team && !r.left && !asks && far < 60 && (r.waited ?? 0) < WAITED
            ? hailed(hails.him, r, HALTS, KERB, undefined, r.nods ? NODS : SEES)
            : rest < SLOWS
              ? Math.max(0, rest)
              : null,
        stops = asks || left3 !== null || r.halt !== undefined || r.collection?.until !== undefined,
        eased = Math.sqrt(2 * EASY * Math.max(0, left3 ?? 0));
      r.nods = left3 !== null;
      if (team) r.waited = far > FORGETS ? 0 : (r.waited ?? 0) + (left3 !== null && r.v < 0.3 ? dt : 0);
      if (!r.escape && r.fleet === "cars" && !team && !r.free && !past()) strict(r, far);
      const wish = Math.max(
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
        ),
        dv = r.v - r.lead,
        brake =
          rule.gap +
          Math.max(
            0,
            r.v * rule.headway * (wild?.close ?? 1) + (r.v * dv) / (2 * Math.sqrt(rule.accelerate * rule.brake)),
          ),
        slam = nerve !== null && halts(nerve) && !(bike && nerve.does === "starts" && r.v < SHY),
        pull = r.turn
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
      const { hit } = r;
      if (r.free) r.v = Math.max(0, r.free.m.vx * Math.cos(r.free.m.face) + r.free.m.vy * Math.sin(r.free.m.face));
      else if (!r.turn) {
        r.v = Math.max(0, r.v + (stops ? Math.min(pull, r.v > eased ? -EASY * 1.25 : pull) : pull) * dt);
        if (stops && eased < 1 && r.v < 0.3) r.v = 0;
        if (
          r.gap < rule.gap * 0.8 &&
          r.lead < 0.3 &&
          !((r.blind ?? 0) > state.clock) &&
          (!r.him || young() || r.v < ram.struck.least)
        )
          r.v = Math.min(r.v, r.gap * 0.5);
        r.gap -= Math.max(0, r.v - r.lead) * dt;
        r.wait = r.v < 0.25 && !stops ? r.wait + dt : 0;
        if (hit) {
          const stops = Math.exp(-3.2 * dt);
          hit.x += hit.vx * dt;
          hit.y += hit.vy * dt;
          hit.vx *= stops;
          hit.vy *= stops;
          if (state.clock < hit.until) {
            r.v = 0;
            r.wait = 0;
          } else {
            const eases = Math.exp(-0.9 * dt);
            hit.x *= eases;
            hit.y *= eases;
            if (Math.hypot(hit.x, hit.y) < 0.03) r.hit = undefined;
          }
        }
        const travel = r.collection?.left !== undefined && clear ? Math.min(r.v * dt, r.collection.left) : r.v * dt;
        r.s += travel;
        if (r.collection?.left !== undefined) {
          r.collection.left = Math.max(0, r.collection.left - travel);
          if (clear && r.collection.left === 0) r.v = 0;
        }
      }
      const a = spot(p, Math.max(0, r.s + (drawn ? 0 : r.rear * 0.62)), 1, tail),
        b = spot(p, r.s + (drawn ? (drawn.pin ?? drawn.horse) : r.front * 0.62), 1, head);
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
      if (r.turn) {
        const { x, y, face } = poseOf(r.turn),
          up2 = ways[r.turn.to].up,
          long = (r.front - r.rear) * 0.62;
        Object.assign(a, { x, y, up: up2 });
        Object.assign(b, { x: x + Math.cos(face) * long, y: y + Math.sin(face) * long, up: up2 });
      }
      if (r.free) {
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
      }
      const lx = b.x - a.x,
        ly = b.y - a.y,
        l = Math.hypot(lx, ly) || 1,
        za = r.sunk ? r.sunk.at.y : height(a.x, a.y, a.up),
        zb = r.sunk ? r.sunk.at.y : height(b.x, b.y, b.up),
        t = drawn ? 0 : -r.rear / (r.front - r.rear);
      if (za === null || zb === null) {
        gone(k);
        continue;
      }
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
      if (r.crew) {
        const works = r.wait < 1.5;
        r.gear = geared(r.gear ?? { ...still(), lift: 0 }, { ahead: r.v * dt, turn: 0, gauge: 0, works, dt });
        if (works) clear2(r, r.x, r.y, r.dx, r.dy, 0);
      }
      if (!r.yard) continue;
      const make = r.yard.list[r.kind],
        face = Math.atan2(r.dy, r.dx) + (bike ? Math.atan2(r.slide, Math.max(1.2, r.v)) : 0);
      r.move = travel(r.move, face, r.v * (r.turn ? poseOf(r.turn).way : 1), pull, dt);
      if (bike) riders.step(r, pull, dt);
      ahead.set(lx, zb - za, -ly).normalize();
      left.set(-ly / l, 0, -lx / l);
      up.crossVectors(ahead, left).normalize();
      if (up.y < 0) up.negate();
      left.crossVectors(up, ahead);
      place.makeBasis(left, up, ahead).setPosition(r.x, r.z + 0.02, -r.y);
      if (!r.sunk && r.yard.cars.visible) contact.put(place, make);
      if (bike && nerve?.does === "starts")
        place.multiply(
          ray.makeRotationZ(Math.sin((now - nerve.since) * 21) * 0.13 * Math.max(0, 1 - (now - nerve.since) * 1.8)),
        );
      if (bike) riders.tip(r, place);
      else if (r.sunk) place.compose(r.sunk.at, r.sunk.turn, ONE);
      else place.multiply(ray.makeRotationZ(-sway(r.move, r.v))).multiply(ray.makeRotationX(-pitch(r.move)));
      if (team && drawn && state.stable) {
        r.kind = footed(r.kind, uni.uSeason.value.x);
        r.model = r.yard.list[r.kind].id;
        if (team.gone) {
          team.fell = Math.min(1, team.fell + dt * FALLS);
          if (drawn.tips)
            place
              .multiply(ray.makeTranslation(0, drawn.axle ?? 0, 0))
              .multiply(ray.makeRotationX(drawn.tips * team.fell * team.fell))
              .multiply(ray.makeTranslation(0, -(drawn.axle ?? 0), 0));
        }
        const ox = b.x,
          oy = b.y,
          h = spot(p, r.s + drawn.horse, 1, at);
        state.stable.drives.show(
          team,
          drawn,
          place,
          r.v,
          face,
          h.x - h.dy * r.off - ox,
          h.y + h.dx * r.off - oy,
          height(h.x, h.y, h.up) ?? r.z,
          dt,
        );
      }
      const { cars, shapeAt, list: kinds } = r.yard,
        lamps = flashOf(r.model) ? undefined : kinds[r.kind].lamps;
      r.braking = pull < -0.9 || r.v < 0.2;
      if (r.gear && far < 130) {
        const load = Math.min(1, r.v / rules.ploughs.pace);
        place.multiply(ray.makeRotationFromEuler(lean.set(...tremble(uni.uT.value + r.draw, load))));
        throws.put(place, make.id, { flow: r.gear.flow, load, floor: r.z, vx: r.dx * r.v, vy: r.dy * r.v });
      }
      if (lamps && far < 260 && !r.sunk) flashes.put(place, lamps);
      if (r.model === "decorated" && far < 260 && !r.sunk) {
        glows.put(place);
        admired.seen(r.x, r.y);
      }
      const workLamps =
        !r.left && far < works.flash.reach
          ? workLights(r.model, state.clock, r.collection?.until !== undefined)
          : undefined;
      if (workLamps) flashes.put(place, workLamps);
      if (!bike && !team && !r.sunk && far < 160) {
        if (nerve?.does === "stands" || (r.halt && r.halt.as !== "patrol" && r.halt.as !== "called"))
          warns.hazard(place, r, (r.own * 0.6180339887) % 1);
        if (r.blinks !== undefined && now - r.blinks < BLINKS) warns.flash(place, r, now - r.blinks);
        if (r.open) warns.door(place, r.open, r.paint, { wide: make.wide, tall: r.tall });
      }
      const slot = r.draw,
        shape = r.kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
      const shell = shapeAt[shape],
        paint = r.yard.harm.stain(slot, r.kind, packed(r.paint), r.harm, place);
      if (!bike && !team && !r.sunk && far < 160 && (r.halt?.as === "patrol" || (r.wails ?? 0) > state.clock || r.call))
        warns.siren(place, (r.yard === street ? fine.beacons(shell, paint) : undefined) ?? lampsOf(r.model));
      cars.setGeometryIdAt(slot, shell).setMatrixAt(slot, place);
      cars.setVisibleAt(slot, true);
      cars.setColorAt(
        slot,
        stateOf(
          paint,
          r.move.roll,
          team ? team.turn : wheelTurn(r.move, make.base ?? (r.front - r.rear) * 0.6),
          team
            ? team.fell
            : bike
              ? unlit(riders.wind(r), lampFault("bikes", r.own) > 0)
              : r.gear
                ? lever(pull < -0.9 || r.v < 0.2, r.gear.lift)
                : (pull < -0.9 || r.v < 0.2 ? 1 : 0) + (r.fleet === "cars" ? lampFault("cars", r.own) * 0.1 : 0),
        ) as unknown as THREE.Color,
      );
      if (folk && !bike && !team && !r.sunk && far < CUT && fine.smooth(r.kind)) {
        const seats = seatsFor(make.id, r.own);
        if (seats.length) {
          for (const s of seats) {
            seatLocal.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z);
            folk.put(seatPlace.multiplyMatrices(place, seatLocal), s.pose, s.seed, false, s.feet);
          }
          fine.clear(slot);
        }
      }
      if (bike) {
        riders.show(r, place, state.clock - r.turned < 0.9 ? r.peek * 1.2 : 0, dt);
        continue;
      }
      if (!team && skyNow.night.value > 0.05 && far < 200) {
        ray
          .makeBasis(left.multiplyScalar(5.5), up, ahead.multiplyScalar(17))
          .setPosition(
            r.x + r.dx * (r.front + 8.4),
            r.z + ((zb - za) / l) * (r.front + 8.4) + 0.12,
            -(r.y + r.dy * (r.front + 8.4)),
          );
        beam.setMatrixAt(beams, ray);
        beam.setColorAt(
          beams,
          beamTint.set(lampColour({ model: r.model, lamp: lampOfModel(r.model) ?? r.fleet, own: r.own })),
        );
        beams += 1;
      }
    }
    for (const { yard, kind, draw, joint, x, y, z, face } of parked) {
      if (!yard.cars.visible || !yard.cars.getVisibleAt(draw)) continue;
      contact.put(yard.cars.getMatrixAt(draw, place), yard.list[kind]);
      if (joint !== undefined) {
        const tail = rearOf({ x, y, face }, joint),
          on = standsOn(world.height, { ...tail, z }, tail);
        place.makeBasis(stood.set(...on.left), upright.set(...on.up), axis.set(...on.ahead));
        contact.put(place.setPosition(tail.x, on.z + 0.02, -tail.y), tail);
      }
    }
    folk?.end();
    contact.end();
    fine.place();
    flashes.end();
    warns.end();
    if (jam >= JAM && now - jammed > 20) {
      jammed = now;
      happen("jammed", undefined, jam);
    }
    throws.end();
    beam.count = beams;
    beam.visible = beams > 0;
    if (beams) {
      beam.instanceMatrix.needsUpdate = true;
      if (beam.instanceColor) beam.instanceColor.needsUpdate = true;
    }
  };
  const stood = new THREE.Vector3(),
    upright = new THREE.Vector3(),
    axis = new THREE.Vector3();
  const take = (r: Ride): Taken | null => {
    const k = rides.indexOf(r);
    if (k < 0 || !r.yard) return null;
    const { model, harm, x, y, z, dx, dy } = r,
      out = {
        own: r.own,
        model,
        harm,
        paint: `#${r.paint.getHexString()}`,
        x,
        y,
        z,
        face: Math.atan2(dy, dx),
        rider: r.rider ? riders.nameOf(r.rider) : "",
        people: (r.team?.sits ?? []).map(({ who }) => riders.nameOf({ who } as Rider)),
        ...(r.team && { wagon: r }),
      };
    if (r.team) r.team.sits = [];
    r.kept = false;
    gone(k);
    return out;
  };
  const clears = (r: Ride): void => {
    const k = rides.indexOf(r);
    if (k >= 0) gone(k);
  };
  const shove = (r: Ride, vx: number, vy: number, stands: number): void => {
    if (!r.free) r.hit = { x: r.hit?.x ?? 0, y: r.hit?.y ?? 0, vx, vy, until: state.clock + stands };
  };
  const nudge = (r: Ride, dx: number, dy: number): void => {
    if (r.free) {
      r.free.x += dx;
      r.free.y += dy;
      r.x += dx;
      r.y += dy;
      return;
    }
    const back = Math.min(0, dx * r.dx + dy * r.dy),
      gives = Math.min(-back, Math.max(0, r.s + r.rear));
    r.s -= gives;
    dx += r.dx * gives;
    dy += r.dy * gives;
    r.hit = {
      x: (r.hit?.x ?? 0) + dx,
      y: (r.hit?.y ?? 0) + dy,
      vx: 0,
      vy: 0,
      until: Math.max(r.hit?.until ?? 0, state.clock + GIVES),
    };
    r.x += dx - r.dx * gives;
    r.y += dy - r.dy * gives;
  };
  const { lays, sets, posts, stand, stands } = parkedVehicles({
    world,
    place,
    ray,
    stood,
    upright,
    axis,
    parked,
    state,
    rides,
  });
  const park = (at: Omit<Parked, "kind" | "draw" | "yard">, his = false): Parked | null => {
    const home = housed([street, state.depot, state.stable?.yard], at.model),
      draw = home && (his || home.yard.slots.length > HELD) ? home.yard.slots.pop() : undefined;
    if (!home || draw === undefined) return null;
    const one: Parked = { ...at, kind: home.kind, draw, yard: home.yard };
    sets(one);
    return one;
  };
  const apronParks = (): void => {
    if (past()) {
      for (const p of ramped.values()) unpark(p);
      ramped.clear();
      return;
    }
    for (const { model, x, y, face } of jet.spots) {
      const key = `${x},${y}`;
      if (ramped.has(key) || Math.hypot(x - me.x, y - me.y) > REACH) continue;
      const z = world.height(x, y);
      if (z === null) continue;
      const one = park({ model, x, y, z, paint: RAMP_PAINT, face, driver: 0 });
      if (one) ramped.set(key, one);
    }
  };
  const lifts = (
    one: Parked,
  ): {
    at: (m: THREE.Matrix4) => void;
    down: (to: { x: number; y: number; z: number; face: number }) => void;
  } | null => {
    const k = parked.indexOf(one),
      { yard, draw, kind } = one;
    if (k < 0) return null;
    if (one === state.tractor) {
      state.tractorTaken = true;
      state.tractor = null;
    }
    parked.splice(k, 1);
    stand();
    yard.cars.setGeometryIdAt(draw, yard.shapeAt[kind * 2]).setVisibleAt(draw, true);
    return {
      at: (m) => {
        yard.cars.setMatrixAt(draw, m);
      },
      down: (to) => {
        sets(Object.assign(one, to, { harm: one.car?.harm ?? one.harm }));
      },
    };
  };
  const settles = (r: Ride): void => {
    if (!r.free) return;
    const until = state.clock + sitsFor(r.own);
    Object.assign(r, {
      v: 0,
      wait: 0,
      over: 0,
      off: 0,
      lost: true,
      free: { ...r.free, m: standing(r.free.m.face) },
      halt: r.halt?.as === "bumped" && r.halt.until > until ? r.halt : { until, as: "bumped" },
    });
  };
  const astray = (r: Ride): void => {
    Object.assign(r, {
      free: { x: r.x, y: r.y, m: standing(Math.atan2(r.dy, r.dx)) },
      turn: null,
      lost: true,
      v: 0,
      wait: 0,
    });
  };
  const sinking: Sunk = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false },
    tilted = (
      one: Sunk,
      at: readonly [number, number, number],
      turn: readonly [number, number, number, number],
    ): void => {
      one.at.set(...at);
      one.turn.set(...turn).multiply(ALONG);
    };
  const slides = (box: object): Slides | null => {
    const r = rides.find((one) => one === box);
    if (r) {
      if (r.fleet !== "cars" || r.team || r.crew || (r.free && !r.lost)) return null;
      const { model, front, rear, wide, x, y, z } = r,
        face = Math.atan2(r.dy, r.dx);
      return {
        model,
        heavy: heft(r),
        front,
        rear,
        wide,
        x,
        y,
        z,
        face,
        vx: r.dx * r.v,
        vy: r.dy * r.v,
        begins: () => {
          r.free = { x, y, m: standing(face) };
          r.hit = undefined;
          r.lost = undefined;
          r.turn = null;
          r.over = 0;
        },
        moves: (nx, ny, turn, vx, vy) => {
          if (r.free) {
            Object.assign(r.free, { x: nx, y: ny });
            Object.assign(r.free.m, { face: turn, vx, vy });
          }
        },
        rests: () => {
          r.sunk = undefined;
          settles(r);
        },
        sinks: (at, turn) => {
          r.sunk ??= { at: new THREE.Vector3(), turn: new THREE.Quaternion(), gone: false };
          tilted(r.sunk, at, turn);
          if (r.free) Object.assign(r.free, { x: at[0], y: -at[2] });
        },
        drowns: () => {
          if (r.sunk) r.sunk.gone = true;
        },
      };
    }
    const p = parked.find((one) => one.car === box || one.tail === box),
      car = p?.car;
    if (!p || !car) return null;
    const { model, front, rear, wide, x, y, z } = car,
      { face } = p;
    return {
      model,
      heavy: heft({ fleet: "cars", model }),
      front,
      rear,
      wide,
      x,
      y,
      z,
      face,
      vx: 0,
      vy: 0,
      begins: () => {
        if (p === state.tractor) {
          state.tractorTaken = true;
          state.tractor = null;
        }
      },
      moves: (nx, ny, turn) => {
        const up = height(nx, ny, (world.deck(nx, ny) ?? -99) > p.z - 1);
        Object.assign(p, { x: nx, y: ny, face: turn, z: up ?? p.z });
        Object.assign(car, { x: nx, y: ny, z: p.z, face: turn, dx: Math.cos(turn), dy: Math.sin(turn) });
        if (p.tail && p.joint !== undefined) Object.assign(p.tail, rearOf(p, p.joint), { z: p.z });
        lays(p);
      },
      rests: () => {
        lays(p);
      },
      sinks: (at, turn) => {
        tilted(sinking, at, turn);
        Object.assign(p, { x: at[0], y: -at[2], z: at[1] });
        Object.assign(car, { x: p.x, y: p.y, z: p.z });
        p.yard.cars.setMatrixAt(p.draw, place.compose(sinking.at, sinking.turn, ONE));
        if (p.joint === undefined) car.span = parkedSpan(car, place);
      },
      drowns: () => {
        unpark(p);
      },
    };
  };
  const moves = (one: Parked, nx: number, ny: number, face: number): void => {
    const z = height(nx, ny, (world.deck(nx, ny) ?? -99) > one.z - 1) ?? one.z;
    Object.assign(one, { x: nx, y: ny, face, z });
    if (one.car) Object.assign(one.car, { x: nx, y: ny, z, face, dx: Math.cos(face), dy: Math.sin(face) });
    lays(one);
  };
  const unpark = (one: Parked): void => {
    const k = parked.indexOf(one);
    if (k < 0) return;
    if (one === state.tractor) {
      state.tractorTaken = true;
      state.tractor = null;
    }
    parked.splice(k, 1);
    const { yard, draw } = one;
    yard.harm.clean(draw);
    yard.cars.setVisibleAt(draw, false);
    yard.slots.push(draw);
    stand();
  };
  const lights = {
    at: (x: number, y: number) =>
      (past() ? [] : (signs.get(cellOf(Math.floor(x / GRID), Math.floor(y / GRID))) ?? [])).filter(
        (k) => Math.hypot(x - net.lights[k][0], y - net.lights[k][1]) < net.lights[k][2],
      ),
    green: (k: number, dx: number, dy: number) => green(k, dx, dy, state.clock),
    red: (k: number, dx: number, dy: number) =>
      lit() && !dark.has(k) && lamp(k, side(net.lights[k][3], dx, dy), state.clock) === "red",
  };
  const ready = (model: string): boolean => {
    const home = housed([street, state.depot, state.stable?.yard], model);
    if (!home && !past()) state.wished = true;
    return Boolean(home);
  };
  const patrol = (at: { x: number; y: number }, reach: number): Ride | null => {
    const one =
      rides
        .filter((r) => r.model === manners.patrol.model && Math.hypot(r.x - at.x, r.y - at.y) < reach && views(r, at))
        .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0] ?? null;
    if (one) one.wails = state.clock + 9;
    return one;
  };
  const unhitch = (r: Ride, way: number): Loose | null => {
    if (!r.team || r.team.gone || !state.stable) return null;
    const { horse, people } = state.stable.drives.loosen(r.team, way);
    people.forEach((id, k) => {
      const at2 = beside2(r, (r.wide / 2 + 0.7) * (k ? -1 : 1));
      world.alight?.(
        id,
        { ...at2, z: r.z, face: Math.atan2(at2.y - r.y, at2.x - r.x) },
        { x: r.x - Math.cos(way) * 9, y: r.y - Math.sin(way) * 9 },
        r.model,
      );
    });
    Object.assign(r, { left: true, gates: [], nerve: { ...r.nerve, does: "left", since: uni.uT.value } });
    return horse;
  };
  const named = (box: object): string | null => {
    const r = rides.find((one) => one === box);
    return !r
      ? parked.some((p) => p.car === box)
        ? past()
          ? "parked cart"
          : "parked car"
        : null
      : r.rider?.child
        ? ""
        : r.fleet === "bikes" && !r.model.startsWith("motorcycle")
          ? "bike"
          : r.fleet === "carts"
            ? "cart"
            : r.fleet === "buses"
              ? "bus"
              : "car";
  };
  const who = (r: Ride): string => (r.rider ? riders.nameOf(r.rider) : "");
  const make = (model: string): Vehicle | undefined => {
    const home = housed([street, state.depot, state.stable?.yard], model);
    return home?.yard.list[home.kind];
  };
  return {
    step,
    rides,
    slides,
    send,
    workTruck: (model: WorkModel) => (workModel(model) ? arrive("cars", true, model) : null),
    released,
    yields,
    unhitch,
    make,
    net,
    dims: (spots: readonly { x: number; y: number }[]): void => {
      dark = new Set(spots.flatMap(({ x, y }) => lights.at(x, y)));
    },
    lights,
    limit,
    streets,
    crossing: (x: number, y: number): boolean => crossings.at(x, y) !== null,
    hoots: (x: number, y: number): void => {
      const r = rides
        .filter((o) => o.rider === null && !o.left && Math.hypot(o.x - x, o.y - y) < 35)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (r) noise.horn(r, uni.uT.value, 0.5, true);
    },
    kerb,
    ready,
    patrol,
    may,
    who,
    take,
    enters,
    returns,
    clears,
    shove,
    nudge,
    named,
    stands,
    parked,
    posts,
    park,
    unpark,
    moves,
    lifts,
    drawn: street.cars,
  };
};
export type Traffic = Awaited<ReturnType<typeof traffic>>;
