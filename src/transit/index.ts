import { balks } from "../taking/oath";
import { shutToday } from "../events/mass/areas";
import * as THREE from "three";
import { alarm } from "../traffic/alarm.ts";
import { me, still, uni } from "../core/core";
import { apart } from "../road/junction";
import { past } from "../core/past";
import { flow, layers, world } from "../core/world";
import { blinds, lines } from "./blinds";
import { type Coach, coach, type Look, type Section } from "./coach";
import kinds from "./kinds.json" with { type: "json" };
import { clockOf, lateness, type Report, reports } from "./live";
import { keep, type Pace } from "./pace";
import { type Person, queue } from "./queue";
import rules from "./rules.json" with { type: "json" };
import type { Car } from "../seats/aboard.ts";
import { eases, hailed, hails, NODS } from "../seats/hail.ts";
import { banks, offered } from "../seats/places.ts";
import { besides, type Carrier, HEARD, his, OFFERS, said, seatOn, settled } from "./along.ts";
import { cabins } from "./cabin";
import type { Ends } from "./lining.ts";
import { type Box, clash, type Lights, sight } from "./sight";
import { high } from "./high.ts";
import { at, type Moment, open, type Path, type Raw, running, type Spot, spot, type Trip, TUNNEL } from "./timetable";
import { type Rails, trains } from "./trains";
import { jointLimit } from "./joint";
import { busCentre, busTake, cabSide, type BusOffer } from "./take";
import { young } from "../you/who";
import { timetable } from "./day.ts";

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
  /** He wants the wheel, so it stands. */ seized?: boolean;
  trip: Trip;
  path: Path;
  kind: Kind;
  pace: Pace;
  goal: number;
  now: Moment;
  gap: number;
  held: number;
  bold: number /** For how long its driver has him in view. */;
  sees?: number;
  seed: number;
  load: number;
  roll: number;
  brake: number;
  turn: number;
  seen: number;
  swap: boolean;
  boxes: Box[];
  look: number /** When its driver last heard a shot, and how far the doors stand open because of it. */;
  shot: number;
  open: number /** The stop it stands at, or -1, and for how long. */;
  halt: number;
  since: number /** When it was last offered to him, and for how long at this stop. */;
  called: number;
  told: number /** Its driver has seen him. */;
  nods: boolean /** It stands for him, also between two stops. */;
  stays: boolean /** It has moved already in this frame. */;
  moved: boolean;
}
const NOTICES = 0.9,
  BRAKES = 45;
/** Seconds a bus stands with open doors after the last shot. */
const WAITS = [18, 22] as const;
/** How long a bus waits for him, how near its stop it stands, what is a jump of the clock, how fast it still counts as standing once it stood, how far from it he may be while it stands and while it drives, how fast it may drive then, and from where on it forgets that it waited for him. */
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
const json = <T>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.json() as Promise<T>;
  });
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
  /** What the clock will show in the next step, for whatever carries him. */
  const clockIn = (dt: number): number => (live() ? clockOf(Date.now() / 1000) : clock + dt);
  const live = () => world.get().now,
    cabin = cabins(scene),
    line1 = raw.trains ? await trains(scene, raw.trains, sections, blind, cells, land, { clockIn, cabin }) : null;
  const all = [...coaches.values(), ...(line1?.models ?? [])],
    beam = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -12,
        uniforms: { uNight: uni.uNight },
        vertexShader:
          "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "uniform float uNight; varying vec2 p; void main() { float along = p.y + 0.5, side = abs(p.x) * 2.0; float a = smoothstep(0.0, 0.1, along) * pow(1.0 - along, 1.6) * smoothstep(1.0, 0.1, side / (0.5 + 0.5 * along)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.80) * a * 0.42 * uNight, 1.0); }",
      }),
      rules.most,
    );
  Object.assign(beam, { frustumCulled: false, renderOrder: 12, count: 0, visible: false });
  scene.add(beam);

  const taken = new Set<Trip>(),
    fleet = new Map<Trip, Bus>(),
    rides: Box[] = [],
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
    left = new THREE.Vector3(),
    ray = new THREE.Matrix4();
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
  /** Where the sections of a bus stand; they are written over at the next call, as this runs for every bus in every frame. */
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
  const boxes = (b: Pick<Bus, "kind" | "path">, s: number, v: number): Box[] =>
    frames(b, s).map((f, k) => {
      const { front, rear } = coaches.get(b.kind.sections[k])?.section ?? { front: 0, rear: 0 };
      return { x: f.x, y: f.y, z: f.z ?? 0, dx: f.dx, dy: f.dy, front, rear, wide: b.kind.wide, v };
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
      if (his.id !== b && Math.abs(b.goal - b.pace.late) > rules.live.slew) b.swap = true;
    }
  };
  const mind = (b: Bus, cars: Box[], lights: Lights | null, dt: number): void => {
    const nose = b.now.s + NOSE,
      p = b.boxes[0];
    if ((frame + b.look) % 3 === 0) {
      const near = cars.filter(
          (c) =>
            !b.boxes.includes(c) &&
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
  /** The kerb side of a bus that stands at a stop, where somebody waits to get in. */
  const waited = (b: Bus): boolean =>
    !offered.carried && !me.indoors && me.lift < 1 && b.boxes.some((p) => besides(p, -1, me.x, me.y));
  /** One bus goes on to where it is at `now`. */
  const moves = (b: Bus, now: number, dt: number): void => {
    const { trip, now: before } = b,
      close = Math.hypot(b.boxes[0]?.x - me.x, b.boxes[0]?.y - me.y) < rules.watch,
      speed = before.v * b.pace.rate,
      halt =
        close && speed < (b.halt < 0 ? 0.05 : CREEPS) ? trip.dist.findIndex((d) => Math.abs(d - before.s) < AT) : -1;
    b.since = halt >= 0 && halt === b.halt ? b.since + dt : 0;
    b.halt = halt;
    /** Somebody at the kerb who looks at it stops it as at a stop, and so does he when he gets on while it drives. */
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
    /** Its doors open for him and wait a while, also where the timetable has it leave at once. */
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
  /** A bus as he rides along on it. */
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
        if (!runs() || fleet.get(trip) !== b || Math.abs(now - clock) > JUMPS || now - b.pace.late > trip.to - 1)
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
      if (!runs()) return;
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
  /** It becomes his: out of the timetable, and everybody who sat in it stands at the curb. */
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
  /** The same from his seat in it, as soon as it stands. */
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
      /** The same box again, so that a mark on it stays and the bill knows it. */
      b.boxes[many] = Object.assign(b.boxes[many] ?? { model: "bus", tall: 3.2, flush: true }, {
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
      };
      if (his.id === b && his.part === k) {
        l.kept = his.kept;
        cabin.show(c.section, endsOf(b.kind.sections.length, k), place, l.door, false);
      }
      if (b.seen > 0.01) c.put(place, l, away);
      if (!k && beam.count < rules.most && uni.uNight.value > 0.05 && away < 260 && b.seen > 0.5) {
        beam.setMatrixAt(
          beam.count,
          ray
            .makeBasis(left.multiplyScalar(6.5), up, ahead.multiplyScalar(20))
            .setPosition(f.x + f.dx * 12.4, f.z + f.rise * 12.4 + 0.12, -(f.y + f.dy * 12.4)),
        );
        beam.count += 1;
      }
    });
    b.boxes.length = many;
    return away;
  };
  let bygone: Awaited<ReturnType<typeof import("../old/trams")["trams"]>> | null = null,
    laying = false;
  /** The trams of the 1890s are fetched when that city is first there. */
  const lay = (): void => {
    laying = true;
    import("../old/trams")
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
      if (Math.abs(clock - listed) > 1) {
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
        if (own > trip.to || own < trip.from - 1 || away > rules.see * 1.15) {
          b.seen -= dt * 2.6;
          if (b.seen <= 0 || away > 250) fleet.delete(trip);
        }
        rides.push(...b.boxes);
      }
      /** His own bus moves before the next step, and must not take its old place for something in its way. */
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
    if (beam.count) beam.instanceMatrix.needsUpdate = true;
  };
  /** The trams of the 1890s, as what walkers go round. */
  const posts = (x: number, y: number) => bygone?.posts(x, y) ?? [];
  return { step, rides, posts, offers, fleet, book, trains: line1, waiting: line.here, clock: () => clock };
};
export type Transit = Awaited<ReturnType<typeof transit>>;
