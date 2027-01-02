import * as THREE from "three";
import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { flow } from "../../base/core/world-settings.ts";
import { now as skyNow } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";
import { banks, offered } from "../../place/street/sitting/seat-registry.ts";
import type { Car } from "../../place/street/sitting/vehicle-seating.ts";
import { TOO_SMALL } from "../../play/character/age-limits.ts";
import { young } from "../../play/character/current-character.ts";
import { balks } from "../../play/police/officer-costume.ts";
import { type Carrier, his, said, seatOn } from "./boarding.ts";
import { type Box, clash, type Solid } from "./bus-sightlines.ts";
import type { Cabins } from "./cabin.ts";
import { type Coach, coach, type Look, leaf, type Section } from "./coach.ts";
import { coachBox } from "./coach-collider.ts";
import type { blinds } from "./destination-signs.ts";
import { addBeam } from "./headlight-beam.ts";
import kinds from "./kinds.json" with { type: "json" };
import { type Plan, queue } from "./passenger-queue.ts";
import { railRoom, railSpeed, rule } from "./rail-driving.ts";
import rules from "./rules.json" with { type: "json" };
import { at, type Moment, open, type Path, type Raw, running, spot, TRAIN, type Trip, TUNNEL } from "./timetable.ts";
import { type Station, track } from "./track-meshes.ts";
import { long, type Place, parts, places, wide } from "./train-cars.ts";
import { setTubePaths } from "./tunnel-mouths.ts";
import { tubes } from "./tunnels.ts";

export interface Rails extends Pick<Raw, "routes" | "signs" | "stops" | "paths" | "runs" | "trips"> {
  edges: number[];
  stations: Station[];
}
interface Shared {
  clockIn: (dt: number) => number;
  cabin: Cabins;
}
interface Train {
  own?: { wish: number; horn: number };
  delay?: number;
  trip: Trip;
  path: Path;
  now: Moment;
  roll: number;
  brake: number;
  seen: number;
  seed: number;
  load: number;
  boxes: Solid[];
  moved: boolean;
}
const { train: how } = rules,
  { tyre } = kinds.train;
const STAGE = 0.35,
  BOARDS = 3.5;
const PLACES: Place[] = [],
  SPREAD = 0.61803,
  platform = (raw: Rails, doors: Map<string, number[]>): Plan => ({
    each: how.each,
    line: 40,
    people: how.people,
    inside: true,
    dream: true,
    place: (path, s, k, stop) => {
      if (spot(path, s).kind === TUNNEL) return null;
      const p = spot(path, s + (((k * SPREAD + stop * 0.37) % 1) - 0.5) * 56),
        edge = raw.edges[stop],
        off = edge + Math.sign(edge) * (0.95 + ((k * 0.7548) % 1) * 1.1),
        face = Math.atan2(p.dx * Math.sign(edge), -p.dy * Math.sign(edge));
      return { x: p.x + p.dy * off, y: p.y - p.dx * off, face };
    },
    door: ({ boxes }, x, y, stop) => {
      const side = Math.sign(raw.edges[stop]) * 0.95;
      let best: [number, number] = [x, y],
        far = Infinity;
      for (const b of boxes)
        for (const d of doors.get(b.id ?? "") ?? []) {
          const at: [number, number] = [b.x + b.dx * d + b.dy * side, b.y + b.dy * d - b.dx * side],
            l = Math.hypot(at[0] - x, at[1] - y);
          if (l < far) {
            far = l;
            best = at;
          }
        }
      return best;
    },
  });
export const trains = async (
  scene: THREE.Scene,
  raw: Rails,
  sections: Section[],
  blind: ReturnType<typeof blinds>,
  cells: Map<string, number[]>,
  land: Parameters<typeof queue>[2],
  { clockIn, cabin }: Shared,
) => {
  const book = open(raw, TRAIN),
    way = track(scene, book, raw.stations, raw.edges, { deck: land.deck, ground: land.height }),
    models = new Map<string, Coach>(),
    fleet = new Map<Trip, Train>(),
    rides: Solid[] = [];
  await Promise.all(
    [...new Set(parts.map(([id]) => id))].map(async (id) => {
      const section = sections.find((s) => s.id === id);
      if (!section) throw new Error(`no model ${id}`);
      models.set(
        id,
        await coach(
          scene,
          section,
          blind,
          [id === "rail-front" ? section.front : 20, long],
          how.most * (id === "rail-mid" ? 2 : 1),
        ),
      );
    }),
  );
  setTubePaths([book.path(0), book.path(1)]);
  const waiting = await queue(book, fleet, land, platform(raw, new Map(sections.map((s) => [s.id, s.doors]))));
  const beam = headbeams(scene, how.most),
    beamTint = new THREE.Color();
  const place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3();
  let listed = -1e9,
    clock = -1e9,
    runs = false;
  let owned: Train[] = [];
  const sound = recorded(sounds());
  sound.wants("horn long");
  const horn = (t: Train): void => {
    if (!t.own || uni.uT.value - t.own.horn < rule.hornAgain) return;
    t.own.horn = uni.uT.value;
    sound.say("horn long", undefined, { rate: 0.65 });
  };
  const boxesAt = (t: Pick<Train, "path" | "now">): Box[] =>
    places(t.path, t.now.s).map((f) => {
      const section = models.get(f.id)!.section;
      return { ...f, front: section.front, rear: section.rear, wide, v: t.now.v };
    });
  const tunnels = tubes(scene, [book.path(0), book.path(1)], me),
    names = raw.stops.map(([, , name]) => said(name)),
    shut = raw.stops.map(([, , name]) => raw.stations.some((s) => s.name === name && s.under));
  const doorOf = ({ trip, now }: Train): number =>
    now.stop < 0 || shut[trip.stops[now.stop]] ? 0 : now.door * (Math.sign(raw.edges[trip.stops[now.stop]]) || 1);
  const moves = (t: Train, now: number, dt: number): void => {
    const was = t.now;
    if (t.own) {
      const m = his.id === t ? t.own.wish : -1,
        nose = was.s + long / 2;
      const track = [...fleet.values()].filter((o) => o !== t).flatMap((o) => boxesAt(o));
      const { room, person } = railRoom(t.path, nose, track, land.crowd() ?? []);
      if (person) horn(t);
      const end = Math.min(t.path.long - long / 2, t.trip.dist.at(-1) ?? t.path.long);
      const v = railSpeed(t.path, nose, was.v, m, Math.max(0, Math.min(room, end - was.s)), dt),
        s = was.s + v * dt;
      const stop = v < rule.halt ? t.trip.dist.findIndex((d) => Math.abs(d - s) < rule.platform) : -1;
      t.now = { s, v, stop, door: stop >= 0 ? 1 : 0 };
    } else {
      const next = at(t.trip, t.path, now - (t.delay ?? 0)),
        d = next.s - was.s;
      const { room } = owned.length
        ? railRoom(t.path, was.s + long / 2, owned.flatMap(boxesAt), [])
        : { room: Infinity };
      if (d > room) {
        t.delay = (t.delay ?? 0) + dt;
        t.now = { s: was.s, v: 0, stop: -1, door: 0 };
      } else t.now = next;
    }
    t.roll = (t.roll + Math.max(0, t.now.s - was.s) / tyre) % (Math.PI * 2);
    t.brake =
      t.now.v < 0.15 || (was.v - t.now.v) / Math.max(dt, 1e-3) > 0.4
        ? Math.min(1, t.brake + dt * 9)
        : Math.max(0, t.brake - dt * 5);
  };
  const HIS: Place[] = [];
  const carrier = (t: Train): Carrier => {
    const { trip, path, seed, load } = t,
      stops = trip.stops,
      last = stops.length - 1,
      car: Car = { x: 0, y: 0, z: 0, dx: 1, dy: 0, rise: 0, v: 0 };
    const sideOf = (): 1 | -1 => (raw.edges[stops[t.now.stop]] < 0 ? 1 : -1);
    const one: Carrier = {
      id: t,
      what: "train",
      seed,
      load,
      side: sideOf(),
      road: STAGE,
      parts: places(path, t.now.s).flatMap(({ id }) => models.get(id) ?? []),
      helm: {
        says: rule.says,
        allows: () => !past() && Math.abs(doorOf(t)) > 0.6,
        takes: () => {
          if (young()) {
            note({ symbol: "", says: TOO_SMALL }, 1600);
            return false;
          }
          if (past() || !runs || fleet.get(trip) !== t || Math.abs(doorOf(t)) <= 0.6) return false;
          if (!t.own && balks()) return false;
          if (!t.own) {
            t.own = { wish: 0, horn: -Infinity };
            owned.push(t);
            happen("took", "train");
          }
          return true;
        },
        rings: () => horn(t),
        berth: { x: rule.cab.side, z: rule.cab.front, floor: rule.cab.sill, turn: 0 },
      },
      goes: (dt) => {
        const now = clockIn(dt);
        if (
          !runs ||
          fleet.get(trip) !== t ||
          (!t.own && (Math.abs(now - clock) > 5 || now - (t.delay ?? 0) > trip.to - 1))
        )
          return false;
        if (!t.moved) {
          moves(t, now, dt);
          t.moved = true;
        }
        if (t.now.stop >= 0) one.side = sideOf();
        places(path, t.now.s, HIS);
        return true;
      },
      part: (k) => {
        const f = (HIS.length ? HIS : places(path, t.now.s, HIS))[k];
        car.x = f.x;
        car.y = f.y;
        car.z = f.z;
        car.dx = f.dx;
        car.dy = f.dy;
        car.rise = f.rise;
        car.v = t.now.v;
        return car;
      },
      tells: (on) => {
        const { stop, s } = t.now;
        on.open = Math.abs(doorOf(t)) > 0.6;
        if (on.wish !== undefined && t.own) {
          t.own.wish = offered.within ? on.wish : 0;
          on.next = "";
          return;
        }
        if (stop >= 0 && on.next !== undefined) return;
        const next = stop >= 0 ? stop + 1 : trip.dist.findIndex((d) => d > s + 0.6),
          out = next < 0 ? -1 : stops.findIndex((k, q) => q >= next && !shut[k]);
        on.out = names[stops[out]];
        on.next =
          next < 0 || next > last
            ? ""
            : `${next === last ? "Last" : "Next"} stop: ${names[stops[next]]}${shut[stops[next]] ? ". The way out is not built yet" : ""}`;
      },
    };
    return one;
  };
  banks.set("trains", {
    near: function* (x, y) {
      if (!runs) return;
      for (const t of fleet.values()) {
        if (
          t.now.stop < 0 ||
          t.now.stop === t.trip.stops.length - 1 ||
          t.seen < 0.9 ||
          Math.abs(doorOf(t)) < 0.6 ||
          (!t.own && at(t.trip, t.path, clock + BOARDS - (t.delay ?? 0)).stop < 0) ||
          !t.boxes.some((b) => Math.hypot(b.x - x, b.y - y) < 20)
        )
          continue;
        HIS.length = 0;
        const seat = seatOn(carrier(t), x, y);
        if (seat) yield seat;
      }
    },
  });
  const step = (now: number, dt: number, on: boolean): void => {
    clock = now;
    runs = on;
    rides.length = 0;
    beam.count = 0;
    way.step();
    leaf.value = me.dream;
    if (!on) {
      fleet.clear();
      owned = [];
    } else {
      if (Math.abs(clock - listed) > 1) {
        for (const trip of running(book.trips, clock))
          if (!fleet.has(trip)) {
            const path = book.path(trip.path),
              now = at(trip, path, clock);
            if (owned.length) {
              const entering = boxesAt({ path, now });
              if (owned.some((t) => boxesAt(t).some((a) => entering.some((b) => clash(a, b))))) continue;
            }
            const seed = (((trip.id * 0.61803) % 1) + 1) % 1;
            fleet.set(trip, {
              moved: false,
              trip,
              path: book.path(trip.path),
              now: at(trip, book.path(trip.path), clock),
              roll: seed,
              brake: 0,
              seen: listed < 0 || Math.abs(clock - listed) > 5 ? 1 : 0,
              seed,
              load: Math.min(0.9, 0.1 + 0.6 * flow("people") * (0.5 + seed)),
              boxes: [],
            });
          }
        listed = clock;
      }
      for (const [trip, t] of fleet) {
        const was = t.now,
          schedule = clock - (t.delay ?? 0),
          gone = !t.own && (schedule > trip.to || schedule < trip.from);
        if (!t.moved) moves(t, clock, dt);
        t.moved = false;
        t.seen = Math.max(0, Math.min(1, t.seen + (gone ? -dt : dt) / 0.8));
        if ((gone && !t.seen) || (Math.abs(t.now.s - was.s) > 400 && gone)) {
          fleet.delete(trip);
          continue;
        }
        const p = spot(t.path, t.now.s),
          away = Math.hypot(p.x - me.x, p.y - me.y);
        if (away > how.see + long) {
          t.boxes.length = 0;
          continue;
        }
        let many = 0;
        const cell = cells.get(`${raw.routes[trip.route]} ${raw.signs[trip.sign]}`)?.[0] ?? 0,
          look: Look = {
            roll: t.roll,
            steer: 0,
            door: doorOf(t),
            bend: 0,
            brake: t.brake,
            sign: cell,
            turn: 0,
            seen: t.seen,
            seed: t.seed,
            load: t.load,
            ahead: [0, 0, 1],
          };
        const mine = his.id === t;
        places(t.path, t.now.s, PLACES);
        for (let k = 0; k < PLACES.length; k += 1) {
          const f = PLACES[k];
          const m = models.get(f.id);
          if (!m || (f.hidden && !mine)) continue;
          const far = Math.hypot(f.x - me.x, f.y - me.y);
          t.boxes[many] = coachBox(t.boxes[many], "train", {
            tall: m.top,
            id: f.id,
            x: f.x,
            y: f.y,
            z: f.z,
            dx: f.dx,
            dy: f.dy,
            front: m.section.front,
            rear: m.section.rear,
            wide,
            v: t.now.v,
            door: Math.abs(look.door),
          });
          many += 1;
          ahead.set(f.dx, f.rise, -f.dy).normalize();
          left.set(-f.dy, 0, -f.dx);
          up.crossVectors(ahead, left).normalize();
          place.makeBasis(left, up, ahead).setPosition(f.x, f.z, -f.y);
          look.mine = mine;
          look.kept = mine && his.part === k ? his.kept : -1;
          look.ahead = [f.dx, f.rise, -f.dy];
          if (mine && his.part === k)
            cabin.show(
              m.section,
              { nose: m.nose, last: f.id === "rail-rear", both: true, wheels: 0.66 },
              place,
              look.door,
              f.under,
            );
          m.put(place, look, far + me.lift * 0.6);
          if (k === 0 && f.id === "rail-front" && skyNow.night.value > 0.05 && far < 260 && t.seen > 0.5)
            addBeam(beam, beamTint, f, t.seed, "rail-front");
        }
        t.boxes.length = many;
        if (away < rules.watch) rides.push(...t.boxes);
      }
    }
    tunnels.step();
    beam.visible = beam.count > 0;
    if (beam.count) {
      beam.instanceMatrix.needsUpdate = true;
      if (beam.instanceColor) beam.instanceColor.needsUpdate = true;
    }
    waiting.step(clock, dt);
  };
  return {
    step,
    models: [...models.values()],
    rides,
    fleet,
    book,
    stations: raw.stations,
    edges: raw.edges,
    pieces: way.pieces,
    waiting: waiting.here,
  };
};
