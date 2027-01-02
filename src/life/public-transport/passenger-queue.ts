import { wrap } from "../../base/core/angle-wrap.ts";
import { past } from "../../base/core/old-city-check.ts";
import { lots, me, uni } from "../../base/core/runtime-globals.ts";
import { flow, layers } from "../../base/core/world-settings.ts";
import type { Shut } from "../../place/ground/roads/road-closures.ts";
import type { Kind } from "../people/instanced-people.ts";
import { waiters } from "../people/queue-waiters.ts";
import { stands } from "../people/walkability.ts";
import type { Box } from "./bus-sightlines.ts";
import rules from "./rules.json" with { type: "json" };
import { type Call, calls, expected } from "./stop-arrivals.ts";
import { type Moment, type Path, spot, type Timetable, type Trip } from "./timetable.ts";

export interface Person {
  kind: number;
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  pace: number;
  way: number;
  forth: boolean;
  s: number;
  side: number;
  act: number[];
  own: number;
}
interface Waiter {
  body: Person;
  call: Call;
  stop: number;
  home: [number, number];
  phase: number;
  mode: string;
}
interface Land {
  height: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  shut?: Shut;
  crowd: () => Person[] | null;
}
interface Ride {
  boxes: Box[];
  now: Moment;
  load: number;
  pace?: { late: number };
  kind?: { seats: number };
}
export interface Plan {
  each: number;
  line: number;
  people: number;
  inside: boolean;
  dream: boolean;
  old?: boolean;
  place: (path: Path, s: number, k: number, stop: number) => { x: number; y: number; face: number } | null;
  door: (ride: Ride, x: number, y: number, stop: number) => [x: number, y: number];
}
const { wait } = rules,
  HUSH = 60,
  DOOR = 1.42,
  KERB = 2.9;
const kerbside = (book: Timetable): Plan => ({
  each: wait.most,
  line: 7,
  people: wait.people,
  inside: false,
  dream: false,
  place: (path, s, k, stop) => {
    const p = spot(path, s),
      [px, py] = book.stops[stop],
      off = (px - p.x) * p.dy - (py - p.y) * p.dx,
      side = Math.max(KERB, Math.min(6.5, off)) + 0.5 + (k % 2) * 0.75,
      along = -0.6 - k * 0.72;
    return { x: p.x + p.dx * along + p.dy * side, y: p.y + p.dy * along - p.dx * side, face: Math.atan2(p.dx, -p.dy) };
  },
  door: ({ boxes: [front] }) => [
    front.x + front.dx * DOOR + front.dy * 1.15,
    front.y + front.dy * DOOR - front.dx * 1.15,
  ],
});
export const queue = async (book: Timetable, fleet: Map<Trip, Ride>, land: Land, plan = kerbside(book)) => {
  const kinds = (await fetch("/models/folk/index.json").then((r) => r.json())) as Kind[],
    chance = lots(4711),
    callsAt = calls(book.trips),
    here = new Map<string, Waiter>(),
    hushed = new Map<number, number>();
  let next = -1e9;
  const act = (w: Waiter, mode: string, pace = 0): void => {
    if (w.mode === mode) return;
    w.mode = mode;
    const { acts } = kinds[w.body.kind],
      [first, count, fps, speed] = acts[mode] ?? acts.stand;
    w.body.act = [first, count, speed ? (fps * pace) / speed : fps, w.phase * count];
  };
  const stand = (w: Waiter) => stands(land, w.body.x, w.body.y) ?? w.body.z;
  const fill = (clock: number, people: Person[]): void => {
    const model = people.find((p) => p.pace > 0);
    if (!model) return;
    book.stops.forEach(([x, y], stop) => {
      const far = Math.hypot(x - me.x, y - me.y);
      if (far > wait.reach || uni.uT.value < (hushed.get(stop) ?? 0)) return;
      for (const call of expected(callsAt(stop), clock, wait.from).slice(0, 3))
        for (let k = 0; k < Math.round(call.eager * plan.each * flow("people")); k += 1) {
          const name = `${call.trip.id} ${call.k} ${k}`,
            taken = [...here.values()].filter((w) => w.stop === stop).length;
          if (here.has(name) || here.size >= plan.people || taken >= plan.line) continue;
          const at = plan.place(book.path(call.trip.path), call.trip.dist[call.k], taken, stop);
          if (
            !at ||
            (!plan.inside && land.solid(at.x, at.y)) ||
            land.height(at.x, at.y) === null ||
            land.shut?.(at.x, at.y, stands(land, at.x, at.y) ?? 0)
          )
            continue;
          const others = new Set([...here.values()].filter((w) => w.stop === stop).map((w) => w.body.kind)),
            kind = Array.from({ length: 6 }, () => Math.floor(chance() * kinds.length)).reduce((a, b) =>
              others.has(a) ? b : a,
            ),
            near = far < 45 && next > 0,
            a = Math.atan2(at.y - y, at.x - x) + chance(),
            from = near ? [at.x + Math.cos(a) * 14, at.y + Math.sin(a) * 14] : [at.x, at.y],
            ok = !plan.inside && !land.solid(from[0], from[1]);
          const w: Waiter = {
            body: {
              ...model,
              kind,
              x: ok ? from[0] : at.x,
              y: ok ? from[1] : at.y,
              z: 0,
              face: at.face + (chance() - 0.5) * 1.1,
              size: 0.94 + chance() * 0.1,
              pace: 0,
              act: [0, 1, 0, 0],
              own: Math.floor(chance() * 4096),
            },
            call,
            stop,
            home: [at.x, at.y],
            phase: chance(),
            mode: "",
          };
          w.body.z = stands(land, w.body.x, w.body.y) ?? 0;
          act(w, "stand");
          here.set(name, w);
          waiters.add(w.body);
          people.push(w.body);
        }
    });
  };
  const step = (clock: number, dt: number): void => {
    const people = land.crowd();
    if (!people) return;
    if (!layers().people || (plan.old ? !past() : !layers().transit) || (me.dream && !plan.dream) || me.lift > 60) {
      for (const w of here.values()) {
        const k = people.indexOf(w.body);
        if (k >= 0) people.splice(k, 1);
      }
      here.clear();
      return;
    }
    if (Math.abs(clock - next) > 1.5) {
      fill(clock, people);
      next = clock;
    }
    for (const [name, w] of here) {
      const bus = fleet.get(w.call.trip),
        front = bus?.boxes[0],
        open = bus && front && bus.now.stop === w.call.k && Math.abs(bus.now.door) > 0.85,
        gone = clock - (bus?.pace?.late ?? 0) > w.call.time + 60,
        at = people.indexOf(w.body);
      if (at < 0) {
        here.delete(name);
        continue;
      }
      if (!waiters.has(w.body)) {
        here.delete(name);
        hushed.set(w.stop, uni.uT.value + HUSH);
        continue;
      }
      if (gone || Math.hypot(w.body.x - me.x, w.body.y - me.y) > wait.reach * 1.3) {
        people.splice(at, 1);
        here.delete(name);
        continue;
      }
      const [gx, gy] = open ? plan.door(bus, w.body.x, w.body.y, w.stop) : w.home,
        dx = gx - w.body.x,
        dy = gy - w.body.y,
        far = Math.hypot(dx, dy);
      if (far < 0.35) {
        if (open) {
          people.splice(at, 1);
          here.delete(name);
          bus.load = Math.min(0.95, bus.load + 1 / (bus.kind?.seats ?? 300));
        } else act(w, w.phase < 0.35 && !plan.old ? "phone" : "stand");
        continue;
      }
      const go = Math.min(far, wait.pace * dt),
        turn = Math.atan2(dy, dx),
        left = wrap(turn - w.body.face);
      act(w, "walk", wait.pace);
      w.body.face += Math.max(-6 * dt, Math.min(6 * dt, left));
      w.body.x += (dx / far) * go;
      w.body.y += (dy / far) * go;
      w.body.z += (stand(w) - w.body.z) * Math.min(1, dt * 10);
    }
  };
  return { step, here };
};
