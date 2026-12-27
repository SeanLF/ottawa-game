import * as THREE from "three";
import { me, uni } from "../core/core";
import { tumbling } from "../physics/city.ts";
import type { Order, Person } from "../people/folk";
import { aftermath } from "../people/aftermath.ts";
import { sounds } from "../games/sounds";
import { past } from "../core/past";
import { sirens } from "../player/calls";
import { type Jet, plume } from "../traffic/plume";
import { recorded } from "../sound/recorded";
import { calledFor, type Need, placeOf, rescue, type Sort, truckFor, walksOff } from "../street/rescue.ts";
import { sentFrom } from "../stations/stations.ts";
import type { Ride } from "../traffic/traffic";
import type { Site } from "./index.ts";

/** Something that burns: `room` is how near a firefighter goes. */
export interface Fire {
  of: object;
  x: number;
  y: number;
  z: number;
  room: number;
}
interface Helper {
  p: Person;
  since: number;
  at: number | null;
  k: number;
}
interface Call {
  sort: Sort;
  need: Need;
  phase: "called" | "comes" | "works" | "leaves";
  since: number;
  waits: number;
  ride: Ride | null;
  crew: Helper[];
  patients: Person[];
  tries: number;
  wailed: number;
}
interface Risen {
  since: number;
  to: Call | null;
}
const LOOKS = 0.5,
  NEAR = 0.45,
  SLOW = 9,
  STUCK = 28,
  TRIES = 5,
  AGAIN = 2,
  REFUSES = 60,
  RISES = 2,
  /** Whoever they have treated gets up slowly. */ HURT = 0.85,
  STANDS = 2.4,
  DOOR = 0.6,
  INSIDE = 1,
  LEAVES = 25,
  RUNS = 2.9,
  WALKS = 1.3,
  STEADY = 0.02,
  LESSONS = ["tackle-1", "undead-4", "paintball-1"],
  FOAM: Jet = { at: [-0.1, 1.28, 0.75], to: [0, 1.9, 7.2] };
/** An ambulance for whoever lies hurt, a fire truck for what burns. They come out of the traffic, do their work and drive on; nobody can hurt those who help. */
export const medics = (
  site: Site,
  of: {
    /** Who lies there, and since when. */ hurt: () => ReadonlyMap<Person, number>;
    fires: () => readonly Fire[];
    heals: (p: Person) => void /** One of them has set out from here. */;
    called: (from: { x: number; y: number }) => void;
    officer: (p: Person) => boolean;
    crew: (model: string, own: number) => string[];
  },
) => {
  const calls: Call[] = [],
    last: Partial<Record<Sort, number>> = {},
    burns = new Map<object, number>(),
    refused = new WeakMap<object, number>(),
    risen = new Map<Person, Risen>(),
    helps = new Map<Person, [Call, Helper]>(),
    out = new WeakMap<object, number>(),
    { say, wants } = recorded(sounds());
  const place = new THREE.Matrix4(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    whole = new THREE.Vector3(1, 1, 1),
    spot = new THREE.Vector3();
  let looked = -99,
    foam: ReturnType<typeof plume> | null = null,
    crowd = site.crowd(),
    learnt: typeof crowd = null;
  const learns = (): void => {
    if (!crowd || learnt === crowd) return;
    learnt = crowd;
    for (const l of LESSONS)
      crowd.learn(l).catch((e: unknown) => {
        learnt = null;
        console.warn("the medics have not learnt", l, String(e));
      });
  };
  const goes = (c: Call, phase: Call["phase"], waits = 0): void => {
    c.phase = phase;
    c.since = uni.uT.value;
    c.waits = waits;
  };
  const ends = (c: Call): void => {
    for (const p of c.patients) if (!risen.has(p) && c.phase !== "leaves") aftermath.awaits(p, false);
    const street = site.street();
    if (c.ride && street?.rides.includes(c.ride)) street.released(c.ride);
    for (const { p } of c.crew) helps.delete(p);
    calls.splice(calls.indexOf(c), 1);
    last[c.sort] = uni.uT.value;
  };
  const drops = (): void => {
    for (const c of [...calls]) ends(c);
    risen.clear();
    helps.clear();
    burns.clear();
  };
  const needs = (t: number): Need[] => {
    const all: Need[] = [],
      fires = of.fires(),
      there = new Set(crowd!.people);
    for (const [p, since] of of.hurt())
      if (there.has(p) && !risen.has(p) && t > (refused.get(p) ?? -1))
        all.push({ of: p, sort: "hurt", x: p.x, y: p.y, since });
    for (const o of burns.keys()) if (!fires.some((f) => f.of === o)) burns.delete(o);
    for (const f of fires) {
      if (!burns.has(f.of)) burns.set(f.of, t);
      if (!out.has(f.of) && t > (refused.get(f.of) ?? -1))
        all.push({ of: f.of, sort: "fire", x: f.x, y: f.y, since: burns.get(f.of)! });
    }
    return all;
  };
  /** One on each side: whoever is called to more than one hurt person shares them out. */
  const post = (c: Call, h: Helper): ReturnType<typeof placeOf> => {
    const from = c.ride ?? h.p;
    if (c.sort === "fire") {
      const f = of.fires().find((o) => o.of === c.need.of) ?? { ...c.need, room: 6 };
      return placeOf({ ...f, face: 0 }, "fire", from, h.k);
    }
    const p = c.patients[h.k % c.patients.length];
    return p
      ? placeOf({ ...p, room: 0 }, "hurt", from, c.patients.length > 1 ? Math.floor(h.k / c.patients.length) : h.k)
      : { at: h.p, sees: c.need };
  };
  const door = (ride: Ride, k: number): { x: number; y: number } => {
    const side = (ride.wide / 2 + DOOR) * (k % 2 ? -1 : 1),
      back = ride.front * 0.3;
    return { x: ride.x + ride.dx * back - ride.dy * side, y: ride.y + ride.dy * back + ride.dx * side };
  };
  const alights = (c: Call, ride: Ride): void => {
    const folk = crowd!,
      from = c.crew.length;
    for (const [k, id] of of.crew(ride.model, ride.own).entries()) {
      const at = door(ride, k),
        p = folk.alight(
          id,
          { ...at, z: site.ground(at.x, at.y) ?? ride.z, face: Math.atan2(at.y - ride.y, at.x - ride.x) },
          "officer",
        );
      if (!p) continue;
      const h: Helper = { p, since: uni.uT.value, at: null, k: from + k };
      folk.spare.add(p);
      c.crew.push(h);
      helps.set(p, [c, h]);
    }
  };
  const done = (c: Call): void => {
    const t = uni.uT.value;
    if (c.sort === "fire") out.set(c.need.of, 1);
    for (const p of c.patients) {
      const died = aftermath.dead(p);
      aftermath.helped(p);
      if (died) {
        refused.set(p, Infinity);
        continue;
      }
      of.heals(p);
      risen.set(p, { since: t, to: c.ride && (of.officer(p) || !walksOff(p.own)) ? c : null });
    }
    goes(c, "leaves");
  };
  const steps = (c: Call, t: number): void => {
    const street = site.street()!,
      there = new Set(crowd!.people),
      off = t - c.since;
    if (c.ride && !street.rides.includes(c.ride)) {
      c.ride = null;
      if (c.phase !== "leaves") goes(c, "called", rescue.kinds[truckFor(c.sort)].waits[0]);
    }
    for (const h of [...c.crew])
      if (!there.has(h.p)) {
        c.crew.splice(c.crew.indexOf(h), 1);
        helps.delete(h.p);
      }
    if (c.sort === "hurt" && c.phase !== "leaves") {
      const hurt = of.hurt();
      c.patients = c.patients.filter((p) => there.has(p) && hurt.has(p));
      if (!c.patients.length) {
        goes(c, "leaves");
        return;
      }
    }
    switch (c.phase) {
      case "called": {
        if (off < c.waits) return;
        c.ride = street.send(truckFor(c.sort), c.need, sentFrom(c.sort, c.need.x, c.need.y));
        if (c.ride) {
          of.called(c.ride);
          goes(c, "comes");
          return;
        }
        c.tries += 1;
        if (c.tries > TRIES) {
          refused.set(c.need.of, t + REFUSES);
          ends(c);
        } else goes(c, "called", AGAIN);
        return;
      }
      case "comes": {
        const { ride } = c,
          call = ride?.call;
        if (!ride || !call) return;
        const far = Math.hypot(ride.x - me.x, ride.y - me.y),
          { sound, each } = sirens[ride.model];
        if (!call.there && t - c.wailed > each) {
          c.wailed = t;
          say(sound, { left: Math.sin(Math.atan2(ride.y - me.y, ride.x - me.x) - me.look), far });
        }
        if (call.there && ride.v < 0.1) {
          alights(c, ride);
          goes(c, "works");
          return;
        }
        if (off > rescue.late && far > rescue.close) {
          street.clears(ride);
          c.ride = null;
          goes(c, "called", AGAIN);
        }
        return;
      }
      case "works": {
        const { works } = rescue.kinds[truckFor(c.sort)],
          at = c.crew.reduce((low, h) => Math.min(low, h.at === null ? 0 : t - h.at), Infinity);
        if (c.sort === "fire" && c.crew.length) out.set(c.need.of, Math.max(0, Math.min(1, at / works)));
        if (!c.crew.length || at > works) done(c);
        return;
      }
      case "leaves":
        if ((!c.crew.length && ![...risen.values()].some((r) => r.to === c)) || off > LEAVES) ends(c);
    }
  };
  const sprays = (t: number): void => {
    const at = calls
      .filter((c) => c.sort === "fire" && c.phase === "works")
      .flatMap((c) => c.crew.filter((h) => h.at !== null && t - h.at > 0.6));
    if (!foam) {
      if (!at.length || !site.view) return;
      foam = plume(site.view.scene, 4);
    }
    foam.begin();
    for (const { p } of at)
      foam.put(
        place.compose(spot.set(p.x, p.z, -p.y), turned.setFromAxisAngle(up, p.face + Math.PI / 2), whole),
        FOAM,
        1,
        p.z,
        0,
        0,
      );
    foam.end();
  };
  const boards = (c: Call, p: Person, k: number, pace: number): Order | null => {
    if (!c.ride) return null;
    const to = door(c.ride, k),
      dx = to.x - p.x,
      dy = to.y - p.y,
      off = uni.uT.value - c.since;
    return Math.hypot(dx, dy) < INSIDE || off > STUCK
      ? { act: "stand", gone: true, into: true }
      : { act: pace > WALKS ? "jog" : "walk", pace, to: [dx, dy], keep: true, into: off > SLOW };
  };
  return {
    step: (on: boolean): void => {
      const t = uni.uT.value,
        now = site.crowd(),
        street = site.street();
      if (now !== crowd) {
        crowd = now;
        drops();
      }
      if (!crowd || !street) return;
      if (past() || me.dream > 0 || !on) {
        if (calls.length || risen.size) drops();
        sprays(t);
        return;
      }
      if (t - looked > LOOKS) {
        looked = t;
        const all = needs(t),
          need = calledFor(
            all,
            calls.map((c) => ({ x: c.need.x, y: c.need.y, sort: c.sort })),
            me,
            last,
            t,
          );
        if (need) {
          const row = rescue.kinds[truckFor(need.sort)],
            [from, to] = row.waits,
            near = all
              .filter((n) => n.sort === "hurt" && Math.hypot(n.x - need.x, n.y - need.y) < rescue.round)
              .sort((a, b) => Math.hypot(a.x - need.x, a.y - need.y) - Math.hypot(b.x - need.x, b.y - need.y));
          learns();
          wants(sirens[truckFor(need.sort)].sound);
          calls.push({
            sort: need.sort,
            need,
            phase: "called",
            since: t,
            waits: from + Math.random() * (to - from),
            ride: null,
            crew: [],
            patients: need.sort === "hurt" ? near.slice(0, 2).map((n) => n.of as Person) : [],
            tries: 0,
            wailed: -99,
          });
          for (const p of calls[calls.length - 1].patients) aftermath.awaits(p, true);
        }
      }
      for (const c of [...calls]) steps(c, t);
      for (const [p, r] of risen)
        if (!crowd.people.includes(p) || (!r.to && t - r.since > (tumbling.wakes(p) ?? RISES) + STANDS)) {
          risen.delete(p);
          if (crowd.people.includes(p) && !r.to) crowd.limps(p);
        }
      sprays(t);
    },
    order: (p: Person): Order | null => {
      const t = uni.uT.value,
        up2 = risen.get(p),
        help = helps.get(p);
      if (up2) {
        const { since, to } = up2,
          wakes = tumbling.wakes(p) ?? RISES;
        return t - since < wakes
          ? { act: "wake", since, rate: HURT, lies: true, keep: true }
          : to && t - since > wakes + 0.4
            ? boards(to, p, 0, WALKS)
            : { act: "stand", keep: true };
      }
      if (!help) return null;
      const [c, h] = help;
      if (c.phase === "leaves") return boards(c, p, h.k, RUNS);
      const { at, sees } = post(c, h),
        dx = at.x - p.x,
        dy = at.y - p.y,
        far = Math.hypot(dx, dy),
        off = t - h.since,
        with2 = c.patients.length ? c.patients[h.k % c.patients.length] : undefined;
      if (h.at === null && c.sort === "hurt" && far < 4) for (const q of c.patients) aftermath.relieves(q);
      if (h.at === null && (far < NEAR || (off > SLOW && far < 2) || off > STUCK)) h.at = t;
      if (h.at === null)
        return { act: "jog", pace: far > 1.2 ? RUNS : WALKS, to: [dx, dy], keep: true, into: off > SLOW, by: with2 };
      return {
        act: c.sort === "hurt" ? "pins" : "paint-aim",
        pace: STEADY,
        to: [sees.x - p.x, sees.y - p.y],
        keep: true,
        by: with2,
      };
    },
    /** Those who came with it are at work beside it, so nobody sits in it. */
    empty: (ride: Ride): boolean => calls.some((c) => c.ride === ride && c.crew.length > 0),
    /** How much of it still burns, from 1 to 0. */
    burns: (o: object): number => 1 - (out.get(o) ?? 0),
    calls,
  };
};
