import { lights } from "../chrome/lights";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import { past } from "../past";
import { headingTo } from "../people/steer";
import table from "../people/wardrobe.json" with { type: "json" };
import { apart, aside, type Chase, departs, duty, pointed, type Duty, type Force, type Gait, gait, gripped, missing, post, RING, ROOMY, sees, type Spot, waitsRound } from "./chase.ts";
import type { Part } from "../games/zombies/gun.ts";
import { health, odds, where } from "./health.ts";
import { AIMS, sidearms } from "./sidearms.ts";
import type { Site } from ".";
import type { whistle } from "./whistle.ts";

interface Beat { does: Duty; since: number; heading: number; sees: boolean; looks: number; rides: boolean; far: number; fell: number; struck: number; shoots: number; fired: number }
const SUIT = "serge-2", LOOKS = 0.2, NEXT = 1.4, HALF = 0.7, THERE = 2.5, CALLS = 9, ROOM = 3.4, HOOVES = 1.5, BESIDE = 1.1, DAZED = 1.8, JOLTS = 0.55, FARTHER = 1.7, RESTS = 4, SWAYS = 0.6;
export const officers = async (stage: Pick<Site, "free" | "view"> & { crowd: () => Folk; fallen: (p: Person) => boolean; serves: (p: Person) => boolean }, rules: Chase, comes: readonly Force[], sound: ReturnType<typeof whistle>) => {
  const crowd = stage.crowd(), who = await Promise.all(table.officers.map((body) => crowd.hire(body, SUIT))), horse = await crowd.beast("horse");
  await crowd.learn("officer-1");
  await crowd.learn("rider-1");
  const armed = stage.view ? await sidearms(stage.view.scene, crowd) : null, wounds = new Map<Person, number>();
  const { fallen } = stage, all = comes.map(({ foot, horse: rides }) => ({ foot: 0, horse: foot + rides })), on = new Map<Person, Beat>(), home = new Map<Person, number>(), wall = (x: number, y: number): boolean => !stage.free(x, y);
  let flees = false, waits = 0, turn = 0, hand: number | null = null, last: Spot = { x: me.x, y: me.y }, called = -99, beat = 0;
  const mounted = (act: Gait): Pick<Order, "act" | "mount"> => ({ act: `horse-${act}`, mount: { kind: horse, act } });
  const riders = who.filter((id) => id.startsWith("Male"));
  const heard = (p: Spot) => { const dx = p.x - me.x, dy = p.y - me.y; return { left: Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(dx, dy) }; };
  const call = (p: Spot): void => { const t = uni.uT.value; if (t - called < CALLS) return; called = t; sound.call(heard(p)); };
  const send = (rides: boolean): void => {
    const at = post(crowd.people.filter((p) => !crowd.child(p) && !on.has(p)), me, me.look, rules.arrives, [...on.keys()]);
    if (!at) return;
    const face = Math.atan2(me.y - at.y, me.x - at.x), from = rides ? riders : who, p = crowd.alight(from[turn % from.length], { x: at.x, y: at.y, z: at.z, face }, "officer");
    if (!p) return;
    turn += 1;
    on.set(p, { does: "walks", since: uni.uT.value, heading: face, sees: false, looks: 0, rides, far: Infinity, fell: -Infinity, struck: -Infinity, shoots: 0, fired: -Infinity });
    called = -99;
    call(p);
  };
  /** Whoever came on foot walks on like everybody else; a rider turns and rides off until nobody can see him go. */
  const part = (): void => { for (const [p, b] of on) if (b.rides) home.set(p, Math.atan2(p.y - me.y, p.x - me.x)); on.clear(); lights.now = []; hand = null; };
  return {
    /** What the officers see and do now; `held` is since when a hand lies on his shoulder. */
    step: (dt: number, leaves: number, here: boolean, speed: number): { seen: boolean; held: number | null; arrows: number[]; hits: Part[] } => {
      const t = uni.uT.value, there = new Set(crowd.people);
      for (const p of on.keys()) if (!there.has(p)) on.delete(p);
      for (const p of home.keys()) if (!there.has(p)) home.delete(p);
      if (!leaves || !here) { if (on.size) part(); return { seen: false, held: null, arrows: [], hits: [] }; }
      if (!on.size) last = { x: me.x, y: me.y };
      for (const p of crowd.people) if (!on.has(p) && !home.has(p) && !fallen(p) && (stage.serves(p) || crowd.nameOf(p).endsWith(SUIT)) && Math.hypot(p.x - me.x, p.y - me.y) < rules.eyes) on.set(p, { does: "walks", since: t, heading: p.face, sees: false, looks: 0, rides: false, far: Infinity, fell: -Infinity, struck: -Infinity, shoots: 0, fired: -Infinity });
      const horses = [...on.values()].filter((b) => b.rides).length, next = (waits -= dt) < 0 ? missing(past() ? all : comes, leaves, { foot: on.size - horses, horse: horses }) : null;
      if (next) { waits = NEXT; send(next === "horse"); }
      let seen = false, near = false;
      const hits: Part[] = [];
      flees = speed > rules.escapes;
      for (const [p, b] of on) {
        const far = (b.far = Math.hypot(p.x - me.x, p.y - me.y));
        if ((b.looks -= dt) < 0) { b.looks = LOOKS; b.sees = sees(p, me, rules.eyes, wall); }
        seen ||= b.sees;
        if (t - b.fell < DAZED) { b.does = "walks"; continue; }
        const now = duty({ leaves, far, since: b.since, t, sees: b.sees, rides: b.rides }, rules, armed ? health.aim : null);
        if (now.does === "aims" && b.does !== "aims") b.shoots = t + health.aim.settles * (0.7 + Math.random() * 0.6);
        /** A rider shoots at a gallop too, from farther away and not as well. */
        const rides = b.rides && armed !== null && b.sees && leaves >= health.aim.leaves && far < health.aim.range * FARTHER;
        if (rides && b.shoots < t - RESTS) b.shoots = t + health.aim.settles * (0.7 + Math.random() * 0.6);
        else if ((rides || (now.does === "aims" && b.does === "aims")) && t > b.shoots && t - b.struck > JOLTS) { b.shoots = t + health.aim.each * (0.6 + Math.random() * 0.8); b.fired = t; sound.shot(heard(p)); if (Math.random() < odds(far, speed) * (rides ? SWAYS : 1)) hits.push(where(Math.random())); }
        if (now.does !== b.does && now.does === "hails") call(p);
        if (now.does !== b.does || (now.does !== "catches" && now.does !== "aims")) b.since = now.since;
        b.does = now.does;
        near ||= now.does === "catches";
      }
      const loud = [...on].filter(([, b]) => b.rides && b.does === "runs").sort((a, b) => a[1].far - b[1].far)[0];
      if (loud && (beat -= dt * gait(loud[1].far, loud[1].sees, rules).pace) < 0) { beat = HOOVES; sound.hooves(heard(loud[0]), HOOVES / rules.gallops); }
      if (seen) last = { x: me.x, y: me.y };
      lights.now = [...on.keys()];
      hand = gripped(hand, near, t);
      return { seen, held: hand, arrows: pointed([...on].map(([p, { far }]) => ({ p, far }))).map(({ p }) => aside(me, me.look, p, HALF)).filter((a) => a !== null), hits };
    },
    order: (p: Person): Order | null => {
      const b = on.get(p);
      if (!b) {
        const way = home.get(p);
        if (way !== undefined) { const at = headingTo(p.x, p.y, way, p.face, stage.free) ?? way; return { ...mounted("walk"), pace: 1.62, to: [Math.cos(at), Math.sin(at)], keep: true, gone: departs(me, p, wall) }; }
        for (const [o, { rides, heading }] of on) { const dx = p.x - o.x, dy = p.y - o.y; if (rides && dx * dx + dy * dy < ROOM * ROOM && dx * Math.cos(heading) + dy * Math.sin(heading) > -BESIDE) { const left = dy * Math.cos(heading) - dx * Math.sin(heading) >= 0 ? 1 : -1; return { act: "jog", pace: 2.8, to: [-Math.sin(heading) * left, Math.cos(heading) * left] }; } }
        return null;
      }
      if (uni.uT.value - b.fell < DAZED) return { act: "startle", since: b.fell, keep: true };
      if (!b.rides && uni.uT.value - b.struck < JOLTS) return { act: "jolt", since: b.struck, keep: true };
      const goal = b.sees ? me : last, dx = goal.x - p.x, dy = goal.y - p.y, straight = Math.atan2(dy, dx), ahead = (): [number, number] => [Math.cos(b.heading), Math.sin(b.heading)];
      if (b.does === "catches" && b.rides) { b.heading = straight; return { ...mounted("stand"), pace: 0.02, to: ahead(), keep: true }; }
      if (b.does === "aims") { b.heading = straight; return { act: AIMS, pace: 0.02, to: ahead(), keep: true }; }
      const mates = [...on].filter(([o, { rides }]) => o !== p && rides === b.rides);
      if (!b.rides && b.sees && !flees && waitsRound(b.far, mates.map(([, o]) => o.far), RING.foot)) { b.heading = straight; return { act: "stand", pace: 0.02, to: ahead(), keep: true }; }
      if ((b.does === "catches" && !flees) || b.does === "hails") { b.heading = straight; return { act: b.does === "hails" ? "hail" : "catches", since: b.since, pace: 0.02, to: ahead(), keep: true }; }
      if (Math.hypot(dx, dy) < THERE && !b.sees) { last = { x: p.x + Math.cos(b.heading) * 9, y: p.y + Math.sin(b.heading) * 9 }; }
      if (b.rides && b.sees && waitsRound(b.far, mates.map(([, o]) => o.far), RING.horse)) { b.heading = straight; return { ...mounted("stand"), pace: 0.02, to: ahead(), keep: true }; }
      b.heading = headingTo(p.x, p.y, mates.length ? apart(p, goal, mates.map(([o]) => o), b.rides ? ROOMY.horse : ROOMY.foot) : straight, b.heading, stage.free) ?? b.heading;
      if (b.rides) { const { act, pace } = gait(b.far, b.sees, rules); return { ...mounted(act), pace, to: ahead(), keep: true }; }
      return b.does === "runs" || b.does === "catches" ? { act: "jog", pace: rules.runs, to: ahead(), keep: true } : b.far > rules.strolls ? { act: "jog", pace: rules.jogs, to: ahead(), keep: true } : { act: "walk", pace: rules.walks, to: ahead(), keep: true };
    },
    horse,
    riders: (): Person[] => [...on].filter(([, b]) => b.rides).map(([p]) => p),
    /** Pulled off his horse: he stands beside it for a moment and then runs on foot. */
    unhorse: (p: Person, to: Spot): void => { const b = on.get(p); if (!b) return; Object.assign(p, to); Object.assign(b, { rides: false, fell: uni.uT.value, does: "walks" }); hand = null; sound.shout(heard(p), false); sound.whinny(heard(to)); },
    /** A shot meets his horse: it throws him and runs, and he goes on by foot. */
    bolts: (p: Person, way: number): void => {
      const { x, y, z, face } = p, b = on.get(p), was = home.has(p);
      if (!b?.rides && !was) return;
      crowd.herd.push({ kind: horse, x, y, z, face, bolts: { since: uni.uT.value, way } });
      home.delete(p);
      Object.assign(p, { x: x - Math.sin(face) * BESIDE, y: y + Math.cos(face) * BESIDE });
      if (b) Object.assign(b, { rides: false, fell: uni.uT.value, does: "walks" });
      hand = null;
      sound.shout(heard(p), false);
      sound.whinny(heard({ x, y }));
      for (let k = 0; k < 6; k += 1) sound.hooves(heard({ x: x + Math.cos(way) * k * 5, y: y + Math.sin(way) * k * 5 }), 0.4 + k * 0.4);
    },
    /** A shot meets him: whether it is one too many. */
    hurt: (p: Person, part: Part, much = 1): boolean => { const left = (wounds.get(p) ?? health.full) - health.mountie[part] * much, b = on.get(p); wounds.set(p, left); if (b) b.struck = uni.uT.value; return left <= 0; },
    /** After the crowd has moved: what they hold in their hands. */
    placed: (): void => armed?.([...on].map(([p, { fired }]) => ({ p, fired }))),
    /** Shot: he stays where he falls, his horse is left standing, and somebody else is sent. */
    down: (p: Person): void => { if (on.get(p)?.rides || home.has(p)) crowd.herd.push({ kind: horse, x: p.x - Math.sin(p.face) * BESIDE, y: p.y + Math.cos(p.face) * BESIDE, z: p.z, face: p.face }); on.delete(p); home.delete(p); wounds.delete(p); hand = null; },
    is: (p: Person): boolean => on.has(p) || home.has(p) || stage.serves(p) || crowd.nameOf(p).endsWith(SUIT),
    /** They let him go. */
    leave: part,
  };
};
