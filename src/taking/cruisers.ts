import { me, uni } from "../core/core";
import { note } from "../chrome/view";
import type { Folk } from "../people/folk";
import { sounds } from "../games/sounds";
import type { Net } from "../player/route.ts";
import { sirens } from "../player/calls";
import { recorded } from "../sound/recorded";
import type { Ride } from "../traffic/traffic";
import { byGrave } from "./grave.ts";
import { aside, sees } from "./chase.ts";
import { table } from "./posts.ts";
import { spikes } from "./spikes.ts";
import { carries, kits, member } from "./squad.ts";
import { young } from "../you/who";
import { byLane, lanesOf } from "./lanes.ts";
import { paceOf, type Hull } from "./pilot.ts";
import { begun, type Car, type City, drops, type Him, pursued, rules } from "./pursuit.ts";
import type { Body } from "./ram.ts";
import type { Site } from "./index.ts";

/** What the police on wheels see and do now. */
export interface Road {
  seen: boolean;
  told: boolean;
  knows: boolean;
  held: number | null;
  arrows: number[];
  spots: { x: number; y: number; face: number; tone: string }[];
}
interface Now {
  leaves: number /** An officer on foot or a drone sees him. */;
  also: boolean;
  z: number;
  sits: Him["sits"];
  heavy: number;
  body: Body;
  face: number;
  vx: number;
  vy: number;
  gone: boolean;
  seen: number;
}
const QUIET: Road = { seen: false, told: false, knows: false, held: null, arrows: [], spots: [] },
  STEP = 1 / 45,
  HALF = 0.62,
  REACH = 60,
  MANY = 45,
  MAKES_WAY = 0.2,
  SAYS = 14,
  HEARS = 60,
  AHEAD = 0.35,
  STOREY = 3,
  STANDS = 2,
  /** So far from the middle of a lane is still the street. */ STREET = 8,
  RED = "#d52b1e",
  HELPS = new Set(["ambulance", "firetruck"]),
  NEVER = 1e9,
  SUV = "police-suv";
/** The cars of the police: they come out of the side streets, drive by themselves and stand in the traffic like every other car. */
export const cruisers = (
  site: Site,
  of: {
    /** Who sits in this one. */ driver: (
      model: string,
      own: number,
    ) => string | null /** He got out and comes after him. */;
    enlist: (p: Folk["people"][number], model: string) => boolean /** His car takes a blow of this speed. */;
    hurts: (into: number) => void;
    dents: (ride: Ride, into: number) => void /** His tires are flat. */;
    pops: () => void;
  },
) => {
  const chase = begun(),
    on = new Map<Car, Ride>(),
    { say, wants } = recorded(sounds()),
    { sound: siren, each } = sirens["police-suv"],
    wall = (x: number, y: number): boolean => !site.free(x, y);
  let lanes: Net | null = null,
    wailed = -99,
    cleared = -99,
    told = -99,
    line = 0,
    near = new Map<Car, Hull[]>(),
    folk: { x: number; y: number }[] = [];
  const heard = (p: { x: number; y: number }) => ({
    left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look),
    far: Math.hypot(p.x - me.x, p.y - me.y),
  });
  const city = (net: Net): City => ({
    lanes: net,
    solid: wall,
    people: () => folk,
    things: (car) => {
      const had = near.get(car),
        street = site.street(),
        own = on.get(car);
      if (had) return had;
      const all = [
        ...(street?.rides ?? []),
        ...(street?.stands() ?? []).map((s) => ({ ...s, v: 0 })),
        ...site.rolling().filter((r) => r.fleet === "buses"),
      ].filter(
        (r) =>
          r !== own &&
          Math.abs(r.x - car.x) < MANY &&
          Math.abs(r.y - car.y) < MANY &&
          Math.abs(r.z - (car.z ?? r.z)) < STOREY,
      );
      near.set(car, all);
      return all;
    },
    sees: (from, to, far) => sees(from, to, far, wall),
    solemn: (p) => byGrave(p, rules.ram.quiet),
    street: (p) => site.under?.(p.x, p.y) === "road" || byLane(net, p, STREET),
    inView: (p) => {
      const x = p.x - me.x,
        y = p.y - me.y,
        far = Math.hypot(x, y);
      return far < REACH || (x * Math.cos(me.look) + y * Math.sin(me.look) > far * AHEAD && sees(me, p, 260, wall));
    },
    enters: (car) => {
      const { model, paint } = car.squad ? rules.tactical : table.cars[car.livery],
        ride = site.built(car.x, car.y) ? site.street()?.enters(model, paint, car) : null;
      if (!ride) return false;
      car.size = { front: ride.front, rear: ride.rear, wide: ride.wide };
      car.z = ride.z;
      ride.wails = NEVER;
      on.set(car, ride);
      wants(siren, "dent", "crash");
      return true;
    },
    leaves: (car) => {
      const ride = on.get(car);
      on.delete(car);
      if (ride) site.street()?.clears(ride);
    },
  });
  let town: City | null = null,
    strip: ReturnType<typeof spikes> | null = null;
  const lays = (): void => {
    const bar = chase.bar,
      on2 = bar && bar.laid !== null ? bar.strip : null;
    if (!strip) {
      if (!on2 || !site.view) return;
      strip = spikes(site.view.scene, rules.bar.long);
    }
    strip(on2 && { ...on2, z: site.ground(on2.x, on2.y) ?? 0 });
  };
  const speaks = (kind: keyof typeof rules.says, t: number): void => {
    if (t - told < SAYS) return;
    told = t;
    const all = rules.says[kind];
    note({ symbol: "", says: all[(line += 1) % all.length] });
  };
  /** The one beside the driver gets out and goes on foot. */
  const steps = (car: Car, crowd: Folk | null): void => {
    const ride = on.get(car),
      nth = rules.tactical.crew - 1 - car.crew,
      id = ride && ((car.squad && member(nth)) || of.driver(car.squad ? SUV : ride.model, ride.own));
    if (!ride || !id || !crowd) return;
    /** The tactical unit comes out of the doors at the back, one left and one right. */
    const c = Math.cos(car.m.face),
      s = Math.sin(car.m.face),
      out = ride.wide / 2 + 0.6,
      side = nth % 2 ? 1 : -1,
      all: [number, number][] = [
        ...(car.squad
          ? ([
              [ride.rear - 0.7, 0.5 * side],
              [ride.rear - 0.7, 0],
            ] as [number, number][])
          : []),
        [0.4, -out],
        [0.4, out],
      ],
      at = all
        .map(([a, l]) => ({ x: car.x + c * a - s * l, y: car.y + s * a + c * l }))
        .find(({ x, y }) => site.free(x, y));
    if (!at) return;
    const p = crowd.alight(
      id,
      { ...at, z: site.ground(at.x, at.y), face: Math.atan2(me.y - at.y, me.x - at.x) },
      "officer",
    );
    if (p && car.squad) carries(p, nth);
    if (p) of.enlist(p, car.squad ? SUV : ride.model);
  };
  return {
    step: (dt: number, now: Now): Road => {
      const street = site.street(),
        crowd = site.crowd(),
        t = uni.uT.value;
      if (!street || (!now.leaves && !chase.cars.length)) {
        if (chase.level) Object.assign(chase, begun());
        lays();
        return QUIET;
      }
      if (!town) {
        lanes ??= lanesOf(street.net);
        town = city(lanes);
      }
      if (crowd && now.leaves >= rules.tactical.leaves - 1) kits(crowd);
      const there = new Set(street.rides);
      for (const [car, ride] of on)
        if (!there.has(ride)) {
          on.delete(car);
          drops(chase, car);
        } else car.z = ride.z;
      near = new Map();
      folk = [...(crowd?.people ?? []), ...(crowd?.herd ?? []), ...street.rides.filter((r) => r.fleet === "bikes")];
      const him: Him = {
        x: me.x,
        y: me.y,
        z: now.z,
        face: now.face,
        dx: Math.cos(now.face),
        dy: Math.sin(now.face),
        vx: now.vx,
        vy: now.vy,
        v: now.vx * Math.cos(now.face) + now.vy * Math.sin(now.face),
        speed: Math.hypot(now.vx, now.vy),
        front: now.body.front,
        rear: now.body.rear,
        wide: now.body.wide,
        sits: now.sits,
        heavy: now.heavy,
        gone: now.gone,
        calm: byGrave(me, rules.ram.quiet),
        seen: now.seen,
        small: young(),
      };
      const road: Road = { ...QUIET, arrows: [], spots: [] },
        parts = Math.max(1, Math.ceil(dt / STEP));
      for (let k = 0; k < parts && dt > 0; k += 1) {
        const out = pursued(chase, him, town, {
          leaves: now.leaves,
          also: now.also,
          t: t - dt + (dt * (k + 1)) / parts,
          dt: dt / parts,
          toss: Math.random,
        });
        road.seen ||= out.seen;
        road.told ||= out.told;
        road.knows ||= out.knows;
        road.held = out.held;
        if (out.popped) {
          of.pops();
          say("crash", { left: 0, far: 6 }, { much: 0.3 });
        }
        for (const { vx, vy, spin, into, car } of out.shoves) {
          site.pushes?.(vx, vy, spin);
          him.vx += vx;
          him.vy += vy;
          if (into < 1.2) continue;
          const ride = on.get(car);
          say(into > 7 ? "crash" : "dent", { left: 0, far: 3 }, { much: Math.min(1, 0.3 + into / 12) });
          of.hurts(into);
          if (ride) of.dents(ride, into);
        }
        for (const { hull, vx, vy } of out.hits) {
          const ride = hull as Ride;
          if (there.has(ride) && !ride.free && !HELPS.has(ride.model) && ride.fleet === "cars") {
            street.shove(ride, vx, vy, STANDS);
            say("dent", heard(hull));
          }
        }
        for (const car of out.gets) steps(car, crowd);
        if (out.says && chase.cars.some((c) => Math.hypot(c.x - me.x, c.y - me.y) < HEARS)) speaks(out.says, t);
      }
      lays();
      const drives = chase.cars.filter((c) => c.does !== "leaves" && c.does !== "broken");
      for (const [car, ride] of on) ride.wails = drives.includes(car) ? NEVER : 0;
      if (t - cleared > MAKES_WAY) {
        cleared = t;
        for (const car of drives)
          if (paceOf(car.m) > 3 || car.waits > 0)
            street.yields(
              { x: car.x, y: car.y, dx: Math.cos(car.m.face), dy: Math.sin(car.m.face), all: true },
              car.waits > 1 ? NEVER : 0,
            );
      }
      const loud = drives.map(heard).sort((a, b) => a.far - b.far)[0];
      if (loud && t - wailed > each) {
        wailed = t;
        say(siren, loud);
      }
      road.arrows = drives
        .filter((c) => c.sees)
        .map((c) => aside(me, me.look, c, HALF))
        .filter((a) => a !== null);
      road.spots = drives.map(({ x, y, m }) => ({ x, y, face: m.face, tone: RED }));
      return road;
    },
    cars: (): readonly Car[] => chase.cars,
  };
};
