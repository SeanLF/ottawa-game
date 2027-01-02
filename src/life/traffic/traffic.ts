import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { float } from "three/tsl";
import { flashOf } from "../../base/contracts/vehicles.ts";
import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { json, lots, me, uni } from "../../base/core/runtime-globals.ts";
import { cellOf, cells } from "../../base/core/spatial-hash-cells.ts";
import { now as skyNow } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import { footed } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import {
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
import { beat, lamp, side } from "../../place/street/furniture/traffic-light-phases.ts";
import type { Row } from "../../place/street/props/prop-rows.ts";
import { mood, nearDanger } from "../../place/street/street-life/danger-state.ts";
import { horns } from "../../place/street/street-life/horns.ts";
import { late, manners } from "../../place/street/street-life/manners.ts";
import { isStall, marketStreets } from "../../place/street/street-life/market.ts";
import { admired } from "../../place/street/street-life/onlookers.ts";
import { HELD, housed, stood as standsOn } from "../../place/street/street-life/parking.ts";
import { lampsOf, rescue } from "../../place/street/street-life/rescue.ts";
import { signals } from "../../place/street/street-life/vehicle-lights.ts";
import { WORKS_LIST, type WorkModel, workLights, workModel, works } from "../../place/street/street-life/works.ts";
import { young } from "../../play/character/current-character.ts";
import { parked as standing } from "../../play/player/move.ts";
import { coated, coatRow, dressed } from "../../play/police/livery.ts";
import { CUT } from "../people/aboard.ts";
import { pitch, sway, travel, steer as wheelTurn } from "../people/motion.ts";
import { type Passengers, passengers } from "../people/passengers.ts";
import { seatsFor } from "../people/riding.ts";
import type { Loose } from "../people/runaway-horses.ts";
import { rearOf } from "../public-transport/articulation.ts";
import type { Box } from "../public-transport/bus-sightlines.ts";
import { busModels } from "../public-transport/bus-takeover.ts";
import { unlit } from "./bike-geometry.ts";
import { bikeWeaving } from "./bike-weaving.ts";
import { contacts } from "./contact-shadows.ts";
import { riders as crowd, type Rider } from "./cyclists.ts";
import { decoratedGlow } from "./decorated-lights.ts";
import { trafficModels } from "./detailed-car-rules.ts";
import { fineCars } from "./detailed-cars.ts";
import { lampColour, lampFault, lampOfModel } from "./headlights.ts";
import { knockedVehicles } from "./knocked-vehicles.ts";
import { blank, spot } from "./lane-paths.ts";
import { parkedVehicles } from "./parked-vehicles.ts";
import { passing, quiet } from "./passing.ts";
import { patrolDispatch } from "./patrol-dispatch.ts";
import { patrolStops } from "./patrol-stops.ts";
import { type Counts, type Disc, type Ground, heightOf, type Parked, type Ride, type Taken, type Way } from "./ride.ts";
import { rightOfWay } from "./right-of-way.ts";
import { routePlanning } from "./route-planning.ts";
import { lever, tremble } from "./snow-blower.ts";
import { spray } from "./snow-spray.ts";
import { streetQueries } from "./street-queries.ts";
import rules from "./traffic.json" with { type: "json" };
import { trafficArrivals } from "./traffic-arrivals.ts";
import { trafficDemand } from "./traffic-demand.ts";
import { CELL, GRID, NEWS, ONE } from "./traffic-limits.ts";
import { trafficObstacles } from "./traffic-obstacles.ts";
import { startSeason, trafficSeason } from "./traffic-season.ts";
import { startState } from "./traffic-state.ts";
import { vehicleCourse } from "./vehicle-course.ts";
import { vehicleErrands } from "./vehicle-errands.ts";
import { poseOf, vehicleMotion } from "./vehicle-motion.ts";
import { vehicleNerves } from "./vehicle-nerves.ts";
import { garage, packed, type Vehicle } from "./vehicle-renderer.ts";
import { vehicleSpeed } from "./vehicle-speed.ts";
import { vehicleTurns } from "./vehicle-turn.ts";
import { vehiclesEntering } from "./vehicles-entering.ts";
import { stateOf } from "./wheel-parts.ts";

const NEAR = 55,
  MOST = 220,
  SPARE = 2.4,
  FALLS = 1.5,
  BLINKS = 0.9,
  JAM = 5;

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
  let jammed = -99;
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
  const { arrive, enters, returns, plough } = vehiclesEntering(state, {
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
    at = blank();
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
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
  const { weave } = bikeWeaving({ signs, net, lit, green, world, discs, at, nose, riders, noise });
  const { planUTurn, turned, passes, leaves, views } = passing({
    ways,
    net,
    discs,
    at,
    world,
  });
  const place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3(),
    ray = new THREE.Matrix4(),
    lean = new THREE.Euler(),
    seatPlace = new THREE.Matrix4(),
    seatLocal = new THREE.Matrix4();
  let frame = 0;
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
  const { lays, posts, stands, park, apronParks, lifts, unpark } = parkedVehicles({
    world,
    place,
    ray,
    stood,
    upright,
    axis,
    parked,
    state,
    rides,
    street,
  });
  const { slides, moves, shove, nudge, astray } = knockedVehicles(state, {
    standing,
    rides,
    parked,
    lays,
    unpark,
    place,
    world,
  });
  const season = startSeason();
  const { turnSeason, fetchPloughs, fetchHorses, dismissWorks } = trafficSeason(state, {
    scene,
    loader,
    ways,
    rides,
    parked,
    season,
    gone,
    emptyMarket,
    unpark,
  });
  const { measure, leaves: departs } = trafficDemand(state, { season, lanesHere, extend, gone });
  const { enterStreets } = trafficArrivals(state, { season, parked, world, free, park, apronParks, arrive });
  const turnOf = vehicleTurns();
  const { beside2, sweepLitter, reactsAndQuits, queuesImpatiently, takesNerve } = vehicleNerves({
    riders,
    world,
    parked,
    park,
    unpark,
    noise,
    planUTurn,
    views,
    gone,
  });
  const { strict } = patrolStops(state, { chance, rides, ways, noise, shove });
  const { released, runsErrands } = vehicleErrands(state, { yields, strict });
  const { followsCourse } = vehicleCourse(state, { leaves, turned, passes, rejoin, astray, see, weave });
  const { picksPull } = vehicleSpeed(state);
  const { moves: movesVehicle } = vehicleMotion(state, { world, ways, gone, plough });
  const { layObstacles } = trafficObstacles({ rides, parked, discs, world, lay, count, clearLoads });
  const step = (dt: number) => {
    fine.restore();
    state.clock += dt;
    beat.value = state.clock;
    frame += 1;
    turnSeason();
    const demand = measure();
    fetchPloughs(demand.want.ploughs);
    fetchHorses();
    const { serves, shift } = dismissWorks();
    const his = layObstacles(demand);
    enterStreets(demand, serves, shift);
    const { impatientHorns, notice } = mood();
    for (const r of rides) r.escape = notice > 0 && nearDanger(r, (at) => views(r, at));
    settle(rides, state.clock, may, back);
    const now = uni.uT.value,
      awake = quiet() < NEWS;
    const moment = { dt, tick: frame, now, awake, impatientHorns, serves: Boolean(his?.serves), demand };
    warns.begin();
    let jam = 0;
    sweepLitter(now);
    contact.begin();
    flashes.begin();
    glows.begin();
    throws.begin();
    riders.begin();
    folk?.begin();
    let beams = 0;
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const turn = turnOf(rides[k], k);
      if (departs(turn, demand)) continue;
      const { ride: r, bike, team, drawn, path: p, far } = turn;
      if (reactsAndQuits(turn, moment)) continue;
      jam += queuesImpatiently(turn, moment);
      takesNerve(turn);
      const { nerve } = turn;
      followsCourse(turn, moment);
      runsErrands(turn, moment);
      picksPull(turn);
      if (!movesVehicle(turn, moment)) continue;
      const { pull, b, lx, ly, za, zb } = turn,
        l = Math.hypot(lx, ly) || 1;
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
