import * as THREE from "three";
import { json } from "../../base/core/fetch.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, still, uni } from "../../base/core/runtime-globals.ts";
import { flow, layers, world } from "../../base/core/world-settings.ts";
import { now as skyNow } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import { apart } from "../../place/ground/roads/junctions.ts";
import { eases, hailed, hails, NODS } from "../../place/street/sitting/greetings.ts";
import { banks, offered } from "../../place/street/sitting/seat-registry.ts";
import type { Car } from "../../place/street/sitting/vehicle-seating.ts";
import { mood } from "../../place/street/street-life/danger-state.ts";
import { young } from "../../play/character/current-character.ts";
import { balks } from "../../play/police/officer-costume.ts";
import { shutToday } from "../events/crowd-days/crowd-areas.ts";
import { alarm } from "../traffic/alarm.ts";
import { jointLimit } from "./articulation.ts";
import { besides, type Carrier, HEARD, his, OFFERS, said, seatOn, settled } from "./boarding.ts";
import { type Box, clash, type Lights, type Solid, sight } from "./bus-sightlines.ts";
import { type BusOffer, busCentre, busTake, cabSide } from "./bus-takeover.ts";
import { cabins } from "./cabin.ts";
import { type Coach, coach, type Look, type Section } from "./coach.ts";
import { coachBox } from "./coach-collider.ts";
import type { Ends } from "./coach-interior.ts";
import { blinds, lines } from "./destination-signs.ts";
import { braking } from "./emergency-braking.ts";
import { addBeam } from "./headlight-beam.ts";
import { high } from "./high-track.ts";
import kinds from "./kinds.json" with { type: "json" };
import { clockOf, lateness, type Report, reports } from "./live-positions.ts";
import { type Person, queue } from "./passenger-queue.ts";
import rules from "./rules.json" with { type: "json" };
import { keep, type Pace, resumes, swaps } from "./schedule-keeping.ts";
import {
  at,
  type Moment,
  open,
  type Path,
  type Raw,
  running,
  type Spot,
  spot,
  stay,
  type Trip,
  TUNNEL,
  when,
} from "./timetable.ts";
import { timetable } from "./timetable-file.ts";
import { type Rails, trains } from "./trains.ts";

interface Kind {
  sections: string[];
  pivots: number[][];
  front: number;
  long: number;
  wide: number;
  seats: number;
}
interface Ground {
  height: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  crowd: () => Person[] | null;
  cars: () => Box[];
  lights: () => Lights | null;
}
interface Frame {
  x: number;
  y: number;
  z: number | null;
  dx: number;
  dy: number;
  rise: number;
  bend: number;
  steer: number;
}
export interface Bus {
  emergency?: { edge: number; reached?: number };
  seized?: boolean;
  trip: Trip;
  path: Path;
  kind: Kind;
  pace: Pace;
  goal: number;
  now: Moment;
  gap: number;
  held: number;
  bold: number;
  sees?: number;
  seed: number;
  load: number;
  roll: number;
  brake: number;
  turn: number;
  seen: number;
  swap: boolean;
  stood: boolean;
  boxes: Solid[];
  look: number;
  shot: number;
  open: number;
  halt: number;
  since: number;
  called: number;
  told: number;
  nods: boolean;
  stays: boolean;
  moved: boolean;
}
const NOTICES = 0.9,
  BRAKES = 45;
const WAITS = [18, 22] as const;
const DWELL = 9,
  AT = 0.6,
  JUMPS = 5,
  CREEPS = 0.6,
  KERB = 8,
  NIGH = 6.5,
  HOPS = 5.7,
  FORGETS = 32;
const endsOf = (parts: number, k: number): Ends => ({ nose: k === 0, last: k === parts - 1, both: false, wheels: 1 });
const NOSE = 1,
  ALTER = 4,
  TYRE = 0.485,
  { ride } = rules,
  fleetKinds = kinds as unknown as { bus: Kind; bendy: Kind; routes: { bendy: string[] } };
const angle = (ax: number, ay: number, bx: number, by: number) => Math.atan2(ax * by - ay * bx, ax * bx + ay * by);

export const transit = async (scene: THREE.Scene, land: Ground) => {
  const [raw, sections] = await Promise.all([
      timetable().then((url) => json<Raw & { trains?: Rails }>(url)),
      json<Section[]>("/models/rides/transit.json"),
    ]),
    book = open(raw),
    long = new Set(fleetKinds.routes.bendy);
  if (raw.note) console.info(raw.note);
  const texts: string[] = [],
    cells = new Map<string, number[]>();
  for (const t of book.trips) {
    const key = `${t.route} ${t.sign}`;
    if (!cells.has(key))
      cells.set(
        key,
        lines(book.routes[t.route], book.signs[t.sign]).map((l) => texts.push(l) - 1),
      );
  }
  for (const sign of raw.trains?.signs ?? [])
    cells.set(
      `${raw.trains?.routes[0]} ${sign}`,
      lines(raw.trains?.routes[0] ?? "", sign).map((l) => texts.push(l) - 1),
    );
  await document.fonts?.ready;
  const blind = blinds(texts),
    coaches = new Map<string, Coach>();
  await Promise.all(
    (["bus", "bendy"] as const).flatMap((name) =>
      fleetKinds[name].sections.map(async (id, k) => {
        const section = sections.find((s) => s.id === id),
          kind = fleetKinds[name];
        if (!section) throw new Error(`no model ${id}`);
        coaches.set(id, await coach(scene, section, blind, [kind.front + kind.pivots[k][0], kind.long], rules.most));
      }),
    ),
  );
  let clock = world.get().hour * 3600;
  const clockIn = (dt: number): number => (live() ? clockOf(Date.now() / 1000) : clock + dt);
  const live = () => world.get().now,
    cabin = cabins(scene),
    line1 = raw.trains ? await trains(scene, raw.trains, sections, blind, cells, land, { clockIn, cabin }) : null;
  const all = [...coaches.values(), ...(line1?.models ?? [])];
  const beam = headbeams(scene, rules.most),
    beamTint = new THREE.Color();

  const taken = new Set<Trip>(),
    fleet = new Map<Trip, Bus>(),
    rides: Solid[] = [],
    started = performance.now();
  let near: Box[] = [],
    lights: Lights | null = null;
  let heard = new Map<number, Report>(),
    hour = world.get().hour,
    listed = -1e9,
    frame = 0,
    was = "";
  const line = await queue(book, fleet, land),
    ask = reports((r) => {
      heard = r;
      listed = -1e9;
    });
  clock = hour * 3600;
  const place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3();
  const probe: Spot = { x: 0, y: 0, dx: 0, dy: 0, kind: 0 };
  const upon = (path: Path, s: number): boolean =>
    high(
      {
        kind: (at) => spot(path, at, probe).kind,
        over: (at) => {
          const { x, y } = spot(path, at, probe),
            deck = land.deck(x, y),
            ground = land.height(x, y);
          return deck === null || ground === null ? null : deck - ground;
        },
      },
      s,
    );
  const height = (x: number, y: number, above: boolean) => (above ? land.deck(x, y) : null) ?? land.height(x, y);
  const tail: Spot = { x: 0, y: 0, dx: 0, dy: 0, kind: 0 },
    head = { ...tail },
    under = { ...tail },
    soon = { ...tail };
  const FRAMES: Frame[] = [],
    frames = (b: Pick<Bus, "kind" | "path">, s: number): Frame[] => {
      const axle = s + NOSE - b.kind.front,
        { pivots } = b.kind;
      FRAMES.length = pivots.length;
      for (let k = 0; k < pivots.length; k += 1) {
        spot(b.path, axle - pivots[k][1], tail);
        spot(b.path, axle, head);
        const last = k ? FRAMES[k - 1] : null,
          x = last ? last.x - last.dx * pivots[k][0] : head.x,
          y = last ? last.y - last.dy * pivots[k][0] : head.y,
          l = Math.hypot(x - tail.x, y - tail.y) || 1,
          dx = (x - tail.x) / l,
          dy = (y - tail.y) / l,
          za = height(x, y, upon(b.path, axle - (k ? pivots[k - 1][1] : 0))),
          zb = height(tail.x, tail.y, upon(b.path, axle - pivots[k][1])),
          one = (FRAMES[k] ??= { x, y, z: za, dx, dy, rise: 0, bend: 0, steer: 0 });
        one.x = x;
        one.y = y;
        one.z = za;
        one.dx = dx;
        one.dy = dy;
        one.rise = za === null || zb === null ? 0 : (za - zb) / l;
        one.bend = last ? angle(dx, dy, last.dx, last.dy) : 0;
        one.steer = k ? 0 : angle(dx, dy, head.dx, head.dy);
      }
      return FRAMES;
    };
  const boxes = (b: Pick<Bus, "kind" | "path">, s: number, v: number): Solid[] =>
    frames(b, s).map((f, k) => {
      const c = coaches.get(b.kind.sections[k]),
        { front, rear } = c?.section ?? { front: 0, rear: 0 },
        tall = c?.top ?? 0;
      return coachBox(undefined, "bus", {
        x: f.x,
        y: f.y,
        z: f.z ?? 0,
        dx: f.dx,
        dy: f.dy,
        front,
        rear,
        wide: b.kind.wide,
        tall,
        v,
      });
    });
  const goalOf = (trip: Trip): number | null => {
    const r = live() ? heard.get(trip.id) : undefined;
    return r ? lateness(trip, book.path(trip.path), r, Date.now() / 1000, clock) : null;
  };
  const berth = (trip: Trip, own: Pick<Bus, "kind" | "path">, goal: number): number => {
    const others = [...land.cars(), ...[...fleet.values()].filter((o) => o.trip !== trip).flatMap((o) => o.boxes)];
    let late = goal;
    for (let tries = 0; tries < 24; tries += 1) {
      const { s, v } = at(trip, own.path, clock - late),
        mine = boxes(own, s, v);
      if (!others.some((q) => mine.some((p) => clash(p, q)))) break;
      late += 3;
    }
    return late;
  };
  const enter = (trip: Trip): void => {
    const path = book.path(trip.path),
      route = book.routes[trip.route],
      seed = (((trip.id * 0.61803) % 1) + 1) % 1,
      goal = goalOf(trip) ?? 0,
      kind = fleetKinds[long.has(route) ? "bendy" : "bus"],
      own = { path, kind },
      late = berth(trip, own, goal),
      now = at(trip, path, clock - late),
      p = spot(path, now.s);
    if (clock - late < trip.from || clock - late > trip.to || Math.hypot(p.x - me.x, p.y - me.y) > rules.see) return;
    fleet.set(trip, {
      trip,
      path,
      kind,
      pace: { late, rate: 1 },
      goal,
      now,
      gap: Infinity,
      held: 0,
      bold: 0,
      seed,
      load: Math.min(0.75, 0.06 + 0.4 * flow("people") * (0.4 + seed)),
      roll: seed * 6,
      brake: 0,
      turn: 0,
      seen: performance.now() - started < 6000 || still ? 1 : 0,
      swap: false,
      stood: false,
      shot: -99,
      open: 0,
      halt: -1,
      since: 0,
      called: -99,
      told: 0,
      nods: false,
      stays: false,
      moved: false,
      boxes: boxes(own, now.s, now.v),
      look: Math.floor(seed * 3),
    });
  };
  const roll = (): void => {
    const want = new Set(running(book.trips, clock));
    if (live() && heard.size)
      for (const t of book.trips)
        if (!want.has(t) && heard.has(t.id) && t.from - clock < 3600 && clock - t.to < 3600) {
          const goal = goalOf(t);
          if (goal !== null && clock - goal >= t.from && clock - goal <= t.to) want.add(t);
        }
    for (const t of want) if (!taken.has(t) && !fleet.has(t)) enter(t);
    for (const b of fleet.values()) {
      const goal = goalOf(b.trip);
      b.goal = goal ?? 0;
      if (Math.abs(b.goal - b.pace.late) <= rules.live.slew) b.stood = false;
      if (his.id !== b && swaps(b.goal, b.pace.late, b.stood, b.seen < 0.02, clock - b.pace.late > b.trip.to))
        b.swap = true;
    }
  };
  const mind = (b: Bus, cars: Box[], lights: Lights | null, dt: number): void => {
    const nose = b.now.s + NOSE,
      p = b.boxes[0];
    if ((frame + b.look) % 3 === 0) {
      const near = cars.filter(
          (c) =>
            !b.boxes.some((own) => own === c) &&
            Math.abs(c.x - p.x) < 60 &&
            Math.abs(c.y - p.y) < 60 &&
            !apart(c.z - p.z, Math.hypot(c.x - p.x, c.y - p.y)),
        ),
        seen =
          b.now.v > 0.02 || b.pace.rate < 0.5
            ? sight(b.path, nose, b.now.v * b.pace.rate, b.kind.wide / 2, near, lights, b.bold > 0)
            : { gap: Infinity, what: "road" };
      const him =
        Math.hypot(me.x - p.x, me.y - p.y) < BRAKES &&
        me.lift < 2 &&
        !me.indoors &&
        !offered.carried &&
        !apart(p.z - (land.height(me.x, me.y) ?? p.z), 1)
          ? sight(
              b.path,
              nose,
              b.now.v * b.pace.rate,
              b.kind.wide / 2,
              [{ x: me.x, y: me.y, z: p.z, dx: p.dx, dy: p.dy, front: 0.4, rear: -0.4, wide: 0.8, v: 0 }],
              null,
              false,
            ).gap
          : Infinity;
      b.sees = him < seen.gap ? (b.sees ?? 0) + dt * 3 : 0;
      b.gap = b.sees > NOTICES ? him : seen.gap;
      b.held = seen.what === "vehicle" && b.pace.rate < 0.05 ? b.held + dt * 3 : 0;
      if (b.held > ride.patience) {
        b.bold = 4;
        b.held = 0;
      }
    } else b.gap -= b.now.v * b.pace.rate * dt;
    b.bold -= dt;
  };
  const runs = (): boolean => layers().transit && !me.dream;
  const waited = (b: Bus): boolean =>
    !offered.carried && !me.indoors && me.lift < 1 && b.boxes.some((p) => besides(p, -1, me.x, me.y));
  const moves = (b: Bus, now: number, dt: number): void => {
    const { trip, now: before } = b,
      close = Math.hypot(b.boxes[0]?.x - me.x, b.boxes[0]?.y - me.y) < rules.watch,
      speed = before.v * b.pace.rate,
      halt =
        close && speed < (b.halt < 0 ? 0.05 : CREEPS) ? trip.dist.findIndex((d) => Math.abs(d - before.s) < AT) : -1;
    const { busBrake } = mood();
    if (busBrake > 0) {
      if (!b.emergency) {
        const kerb = trip.dist.find((d) => d >= before.s && d <= before.s + speed ** 2 / (2 * busBrake)),
          edge = Math.min(kerb ?? b.path.long, before.s + Math.max(0, b.gap - ride.gap));
        b.emergency = { edge };
      }
      if (close) mind(b, near, null, dt);
      const edge = Math.min(b.emergency.edge, before.s + Math.max(0, b.gap - ride.gap)),
        stop = braking({ ...before, v: speed }, dt, busBrake, edge, trip.dist);
      b.open = Math.max(0, Math.min(1, b.open + (stop.door ? dt : -dt)));
      b.now = { ...stop, door: b.open };
      b.pace = { rate: 1, late: b.pace.late + dt };
      b.roll = (b.roll + (stop.s - before.s) / TYRE) % (Math.PI * 2);
      b.brake = 1;
      b.swap = false;
      if (stop.v === 0) b.emergency.reached ??= when(trip, b.path, stop.s);
      return;
    }
    if (b.emergency) {
      const stop = b.now.stop,
        reached = b.emergency.reached ?? when(trip, b.path, b.now.s);
      b.stood = b.emergency.reached !== undefined;
      b.pace = resumes(now, reached, stop >= 0 ? stay(trip, stop) : 0);
      b.emergency = undefined;
    }
    b.since = halt >= 0 && halt === b.halt ? b.since + dt : 0;
    b.halt = halt;
    const p = b.boxes[0],
      mine = his.id === b,
      left =
        !close || !p || his.id || b.told >= OFFERS || b.trip.stops.length - 1 === halt
          ? null
          : hailed(
              hails.him,
              p,
              coaches.get(b.kind.sections[0])?.section.doors[0] ?? 0,
              KERB,
              -1,
              b.nods ? NODS : undefined,
            ),
      stops = mine ? offered.boards : left !== null;
    b.nods = left !== null;
    b.stays = stops && speed < (b.stays ? CREEPS : 0.05);
    if (close) mind(b, near, lights, dt);
    else b.gap = Infinity;
    b.shot =
      alarm.heard(
        { x: b.boxes[0]?.x ?? 1e9, y: b.boxes[0]?.y ?? 0, own: Math.floor(b.seed * 4096) },
        b.shot,
        uni.uT.value,
        () => false,
      )?.t ?? b.shot;
    const waits =
      uni.uT.value - b.shot < WAITS[0] + b.seed * WAITS[1] ||
      (halt >= 0 &&
        (his.id === b
          ? b.since < DWELL || !offered.within
          : (b.since < DWELL && waited(b)) || (b.told < OFFERS && uni.uT.value - b.called < HEARD))) ||
      b.stays ||
      b.seized === true;
    b.told =
      !close || Math.hypot(p.x - me.x, p.y - me.y) > FORGETS
        ? 0
        : b.told + (!mine && speed < CREEPS && (b.stays || (halt >= 0 && uni.uT.value - b.called < HEARD)) ? dt : 0);
    b.open = Math.max(0, Math.min(1, b.open + (waits && (speed < 0.05 || halt >= 0 || b.stays) ? dt : -dt) / 0.9));
    if (b.swap && b.seen < 0.02) {
      b.pace = { late: berth(trip, b, b.goal), rate: 1 };
      b.swap = false;
      b.stood = false;
    } else
      b.pace = keep(b.pace, before.v, dt, {
        gap: waits || b.open > 0 ? 0.2 : stops ? Math.min(b.gap, eases(speed, left ?? 0)) : b.gap,
        goal: his.id === b ? b.pace.late : b.goal,
      });
    b.now = at(trip, b.path, now - b.pace.late);
    b.roll = (b.roll + Math.max(0, b.now.s - before.s) / TYRE) % (Math.PI * 2);
    const v = b.now.v * b.pace.rate,
      next = trip.dist.find((d) => d > b.now.s + 0.5),
      h = spot(b.path, b.now.s, under),
      f = spot(b.path, b.now.s + 16, soon),
      corner = angle(h.dx, h.dy, f.dx, f.dy);
    b.brake =
      v < 0.15 || (speed - v) / Math.max(dt, 1e-3) > 0.7
        ? Math.min(1, b.brake + dt * 9)
        : Math.max(0, b.brake - dt * 5);
    b.turn =
      Math.abs(corner) > 0.45
        ? Math.sign(corner)
        : b.now.stop >= 0
          ? b.now.door > 0.6
            ? -1
            : 1
          : next !== undefined && next - b.now.s < 32
            ? -1
            : 0;
  };
  const opened = (b: Bus): boolean => b.open > 0.6 || (b.halt >= 0 && Math.abs(b.now.door) > 0.6);
  const carrier = (b: Bus): Carrier => {
    const { trip, kind, seed, load } = b,
      names = trip.stops.map((k) => said(book.stops[k][2])),
      last = names.length - 1,
      car: Car = { x: 0, y: 0, z: 0, dx: 1, dy: 0, rise: 0, v: 0 };
    return {
      id: b,
      what: "bus",
      seed,
      load,
      side: -1,
      road: 0,
      holds: () => {
        b.called = uni.uT.value;
      },
      ...(!young() && {
        gives: {
          balks,
          brakes: () => {
            b.seized = true;
          },
          now: () => gives(b),
        },
      }),
      parts: kind.sections.flatMap((id) => coaches.get(id) ?? []),
      goes: (dt) => {
        const now = clockIn(dt);
        if (
          !runs() ||
          fleet.get(trip) !== b ||
          (!b.emergency && (Math.abs(now - clock) > JUMPS || now - b.pace.late > trip.to - 1))
        )
          return false;
        if (!b.moved) {
          moves(b, now, dt);
          b.moved = true;
        }
        return true;
      },
      part: (k) => {
        const f = frames(b, b.now.s)[k];
        car.x = f.x;
        car.y = f.y;
        car.z = f.z ?? car.z;
        car.dx = f.dx;
        car.dy = f.dy;
        car.rise = f.rise;
        car.v = b.now.v * b.pace.rate;
        return car;
      },
      tells: (on) => {
        on.open = opened(b);
        if (b.halt >= 0 && on.next !== undefined) return;
        const next = b.halt >= 0 ? b.halt + 1 : trip.dist.findIndex((d) => d > b.now.s + AT);
        on.out = names[next];
        on.next = on.out ? `${next === last ? "Last" : "Next"} stop: ${on.out}` : "";
      },
    };
  };
  banks.set("buses", {
    near: function* (x, y) {
      if (!runs() || mood().busBrake > 0) return;
      for (const b of fleet.values()) {
        const v = b.now.v * b.pace.rate;
        if (
          v > HOPS ||
          b.halt === b.trip.stops.length - 1 ||
          b.seen < 0.9 ||
          b.boxes.length < b.kind.sections.length ||
          !b.boxes.some((p) => besides(p, -1, x, y, v > CREEPS ? NIGH : KERB))
        )
          continue;
        if (!opened(b) && !b.boxes.some((p) => hailed(hails.him, p, 0, KERB, -1) !== null)) continue;
        const seat = seatOn(carrier(b), x, y);
        if (seat) yield seat;
      }
    },
  });
  const offer = (b: Bus, x: number, y: number) => {
    const box = b.boxes[0],
      c = coaches.get(b.kind.sections[0]);
    if (
      !runs() ||
      past() ||
      fleet.get(b.trip) !== b ||
      his.id === b ||
      !box ||
      !c ||
      b.boxes.length !== b.kind.sections.length
    )
      return null;
    const side = cabSide({ ...box, v: b.now.v * b.pace.rate }, c.section.doors[0], { x, y }, b.seen);
    return side ? { box, c, side } : null;
  };
  const handed = (b: Bus, box: Box, c: Coach) => {
    const centre = busCentre(box),
      d = c.section.doors[0],
      door = { x: box.x + box.dx * d + (box.dy * box.wide) / 2, y: box.y + box.dy * d - (box.dx * box.wide) / 2 };
    taken.add(b.trip);
    fleet.delete(b.trip);
    for (const part of b.boxes) {
      const k = rides.indexOf(part);
      if (k >= 0) rides.splice(k, 1);
    }
    const tail = b.boxes[1],
      joint = tail ? jointLimit(Math.atan2(tail.dy, tail.dx) - centre.face) : undefined;
    return {
      ...centre,
      door,
      own: Math.floor(b.seed * 4096),
      joint,
      passengers: b.kind.sections.flatMap((id) => coaches.get(id)?.passengers(b) ?? []),
    };
  };
  const modelOf = (b: Bus): BusOffer["model"] => (b.kind === fleetKinds.bendy ? "bendy" : "citybus");
  const offers = function* (x: number, y: number): Generator<BusOffer> {
    for (const b of fleet.values()) {
      const at = offer(b, x, y);
      if (at)
        yield {
          ...at.side,
          key: b,
          model: modelOf(b),
          take: () => {
            const ready = offer(b, me.x, me.y);
            return ready && handed(b, ready.box, ready.c);
          },
        };
    }
  };
  const gives = (b: Bus): (BusOffer & { z: number }) | null => {
    const box = b.boxes[0],
      c = coaches.get(b.kind.sections[0]);
    if (!box || !c || Math.abs(b.now.v * b.pace.rate) > busTake.pace) return null;
    const { x, y, z } = busCentre(box);
    return { x, y, z, key: b, model: modelOf(b), take: () => (fleet.get(b.trip) === b ? handed(b, box, c) : null) };
  };
  const show = (b: Bus, dt: number): number => {
    const parts = frames(b, b.now.s),
      away = Math.hypot(parts[0].x - me.x, parts[0].y - me.y) + me.lift * 0.6,
      names = cells.get(`${b.trip.route} ${b.trip.sign}`) ?? [0],
      cell = names[Math.floor(uni.uT.value / ALTER + b.seed) % names.length],
      hidden = his.id !== b && (spot(b.path, b.now.s, under).kind === TUNNEL || shutToday(parts[0].x, parts[0].y));
    b.seen = Math.max(0, Math.min(1, b.seen + (hidden || b.swap ? -dt : dt) / 0.8));
    let many = 0;
    parts.forEach((f, k) => {
      const c = coaches.get(b.kind.sections[k]);
      if (!c || f.z === null) return;
      b.boxes[many] = coachBox(b.boxes[many], "bus", {
        tall: c.top,
        id: b.kind.sections[k],
        own: Math.floor(b.seed * 4096),
        x: f.x,
        y: f.y,
        z: f.z,
        dx: f.dx,
        dy: f.dy,
        front: c.section.front,
        rear: c.section.rear,
        wide: b.kind.wide,
        v: b.now.v * b.pace.rate,
        door: k ? -1 : Math.max(Math.abs(b.now.door), b.open),
      });
      many += 1;
      ahead.set(f.dx, f.rise, -f.dy).normalize();
      left.set(-f.dy, 0, -f.dx);
      up.crossVectors(ahead, left).normalize();
      place.makeBasis(left, up, ahead).setPosition(f.x, f.z + 0.02, -f.y);
      const l: Look = {
        roll: b.roll,
        steer: Math.max(-0.7, Math.min(0.7, f.steer * 1.5)),
        door: Math.abs(b.now.door) > b.open ? b.now.door : b.open,
        bend: f.bend,
        brake: b.brake,
        sign: cell,
        turn: b.turn,
        seen: b.seen,
        seed: b.seed,
        load: b.load,
        mine: his.id === b,
        ahead: [f.dx, f.rise, -f.dy],
      };
      if (his.id === b && his.part === k) {
        l.kept = his.kept;
        cabin.show(c.section, endsOf(b.kind.sections.length, k), place, l.door, false);
      }
      if (b.seen > 0.01) c.put(place, l, away);
      if (!k && skyNow.night.value > 0.05 && away < 260 && b.seen > 0.5)
        addBeam(beam, beamTint, { ...f, z: f.z ?? 0 }, b.seed, "bus");
    });
    b.boxes.length = many;
    return away;
  };
  let bygone: Awaited<ReturnType<typeof import("../../place/buildings/old-town/trams")["trams"]>> | null = null,
    laying = false;
  const lay = (): void => {
    laying = true;
    import("../../place/buildings/old-town/trams.ts")
      .then(({ trams }) => trams(scene, land, clockIn))
      .then((t) => {
        bygone = t;
      })
      .catch((e) => {
        console.warn("no trams", String(e));
        setTimeout(() => {
          laying = false;
        }, 10000);
      });
  };
  const step = (dt: number): void => {
    const on = runs(),
      state = `${me.dream} ${live()} ${live() ? "" : world.get().hour}`;
    frame += 1;
    for (const c of all) c.begin();
    beam.count = 0;
    rides.length = 0;
    if (state !== was) {
      if (!live() && hour !== world.get().hour) {
        hour = world.get().hour;
        clock = hour * 3600;
      }
      if (was) fleet.clear();
      was = state;
      listed = -1e9;
    }
    clock = live() ? clockOf(Date.now() / 1000) : clock + dt;
    if (on) {
      if (live()) ask(performance.now() / 1000);
      if (!mood().busBrake && Math.abs(clock - listed) > 1) {
        listed = clock;
        roll();
      }
      const cars = land.cars().filter((c) => Math.abs(c.x - me.x) < rules.watch && Math.abs(c.y - me.y) < rules.watch);
      lights = land.lights();
      near = [...cars, ...[...fleet.values()].flatMap((b) => b.boxes)];
      for (const [trip, b] of fleet) {
        if (!b.moved) moves(b, clock, dt);
        b.moved = false;
        const away = show(b, dt),
          own = clock - b.pace.late;
        if (!b.emergency && (own > trip.to || own < trip.from - 1 || away > rules.see * 1.15)) {
          b.seen -= dt * 2.6;
          if (b.seen <= 0 || away > 250) fleet.delete(trip);
        }
        rides.push(...b.boxes);
      }
      if (his.live) near = [...cars, ...[...fleet.values()].flatMap((b) => b.boxes)];
    } else if (fleet.size) fleet.clear();
    line1?.step(clock, dt, layers().transit);
    if (line1) rides.push(...line1.rides);
    line.step(clock, dt);
    settled();
    cabin.step();
    if (past() && !laying) lay();
    if (bygone) {
      bygone.step(clock, dt);
      rides.push(...bygone.rides);
    }
    for (const c of all) c.end();
    beam.visible = beam.count > 0;
    if (beam.count) {
      beam.instanceMatrix.needsUpdate = true;
      if (beam.instanceColor) beam.instanceColor.needsUpdate = true;
    }
  };
  const posts = (x: number, y: number) => bygone?.posts(x, y) ?? [];
  return { step, rides, posts, offers, fleet, book, trains: line1, waiting: line.here, clock: () => clock };
};
export type Transit = Awaited<ReturnType<typeof transit>>;
