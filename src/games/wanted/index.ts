import { z } from "zod";
import type { Module } from "..";
import { lights } from "../../chrome/lights";
import { hush, note } from "../../chrome/view";
import { input } from "../../controls";
import { me, uni } from "../../core";
import type { Folk, Order, Person } from "../../folk";
import { happen } from "../../happens.ts";
import { rowOf } from "../../people/clothes";
import { rows, type Vehicle } from "../../player/move.ts";
import { type Mount, taken } from "../../player/taken.ts";
import type { Parked, Ride } from "../../traffic";
import { world } from "../../world";
import { register } from "../register.ts";
import { armed } from "./armed.ts";
import { patience } from "./chase.ts";
import { dims, type End, ended, release, says } from "./end.ts";
import { ahead, CLEAN, did, fades, pass, reason, tally, witnessed } from "./leaves.ts";
import { officers } from "./officers.ts";
import { changes, KINDS, waiting } from "./stands.ts";
import { landing, meant, rides, type Spot, upset } from "./taking.ts";

type Loose = Folk["herd"][number];
type Prize = Spot & { ride?: Ride; stands?: Parked; rider?: Person; loose?: Loose };
const amount = z.number().positive(), numbers = z.strictObject({ most: amount.int(), falls: amount, tells: amount, far: amount, close: amount, touch: amount, brisk: amount, bumps: amount.int(), within: amount, passes: amount, crowd: amount.int(), swift: amount, eyes: amount, walks: amount, runs: amount, holds: amount, grips: amount, escapes: amount, arrives: amount, trots: amount, gallops: amount, leans: amount }), deed = z.strictObject({ leaves: amount.int(), says: z.string() }), deeds = z.strictObject({ ride: deed, bump: deed, crowd: deed, horse: deed, bang: deed, shot: deed });
const HELLO = 9, FRESH = 7, FAR = 140, CLEAR = 1.6, TELLS = 1.2, SETTLED = 0.6, STOCKS = 2, BESIDE = 0.6, SHOW = 1600, AWAY = 1.4;
const { rounds, every, reloads, holds, helps, reaches } = z.record(z.string(), z.number()).parse(register.zombies.numbers), PISTOL = { rounds, every, reloads, holds, helps, reaches };
export const start: Module["start"] = async (stage, row) => {
  const rules = numbers.parse(row.numbers), gives = deeds.parse(row.gives), crowd = stage.crowd(), robbed = new Map<Person, number>(), begun = uni.uT.value, chase = await officers(stage, rules, row.comes ?? [{ foot: 1, horse: 0 }]);
  let law = CLEAN, touched: ReadonlyMap<Person, number> = new Map(), passed: ReadonlyMap<Person, number> = new Map(), told = "", end: End = null, rose = -99, known = 0, top = 0;
  const seen = (): boolean => witnessed(crowd.people.filter((p) => !crowd.child(p)), me, rules);
  const locked = new Map<string, Parked>(), gone = new Set<string>();
  let stocked = -99, near: Prize | null = null, said = 0, stopped = false, last = stage.pose();
  /** Everybody hears a shot; the first one is a leaf, and whoever hits somebody gets more at once. */
  const gun = armed(stage, PISTOL, chase.is, (what) => { if (what === "shot" || !law.leaves) law = did(law, gives[what], true, uni.uT.value, rules); });
  const modelOf = ({ ride, stands }: Prize): string => (ride ?? stands)?.model ?? "horse";
  const mountOf = (p: Prize): Mount => { const model = modelOf(p); return { ride: rides.takes[model].ride as Vehicle, model, paint: p.ride ? `#${p.ride.paint.getHexString()}` : p.stands?.paint ?? "" }; };
  const nameOf = (p: Prize): string => `Take the ${rides.takes[modelOf(p)].says}`;
  const offers = (): Prize[] => {
    const street = stage.street();
    if (!street) return [];
    const open = (model: string): boolean => model in rides.takes;
    return [...street.rides.filter((r) => r.rider && !r.rider.child && open(r.model) && !rowOf(street.who(r)).spared).map((ride) => ({ x: ride.x, y: ride.y, ride })), ...street.parked.filter((s) => open(s.model)).map((stands) => ({ x: stands.x, y: stands.y, stands })), ...crowd.herd.map((loose) => ({ x: loose.x, y: loose.y, loose }))];
  };
  /** Bikes stand at the bike stands around him; the ones he took do not come back. */
  const stock = (): void => {
    const street = stage.street(), t = uni.uT.value;
    if (!street || t - stocked < STOCKS) return;
    stocked = t;
    const { room } = rides.stands, { put, away } = changes(locked, waiting(stage.stands(KINDS, me.x, me.y, room * 1.3), me, me.dream > 0), gone);
    for (const key of away) { const one = locked.get(key); locked.delete(key); if (one) street.unpark(one); }
    for (const { key, ...w } of put) { const one = stage.free(w.x, w.y) && street.park({ ...w, z: stage.ground(w.x, w.y) }); if (one) locked.set(key, one); }
  };
  const thing = ({ ride, stands, rider, loose }: Prize): object | undefined => ride ?? stands ?? rider ?? loose;
  const same = (a: Prize | null, b: Prize): boolean => a !== null && thing(a) === thing(b);
  /** What he took stays where he gets off it. */
  const leave = (): void => {
    const own = taken.now, street = stage.street();
    taken.now = null;
    if (!own || !street) return;
    const { x, y, z, face } = last, side = [1, -1].map((s) => ({ x: x + Math.sin(face) * BESIDE * s, y: y - Math.cos(face) * BESIDE * s })).find((p) => stage.free(p.x, p.y)) ?? { x, y };
    if (own.ride === "horse") crowd.herd.push({ kind: chase.horse, ...side, z, face }); else street.park({ model: own.model, paint: own.paint, ...side, z, face });
  };
  const take = (): boolean => {
    const street = stage.street(), prize = near;
    if (!prize || !street) return false;
    const mount = mountOf(prize), from = { x: me.x, y: me.y };
    let at: { x: number; y: number; z: number; face: number };
    if (prize.ride) {
      const got = street.take(prize.ride);
      if (!got) return false;
      const spot = landing(got, from, rides.aside, stage.free), who = crowd.alight(got.rider, { ...spot, z: got.z, face: Math.atan2(got.y - spot.y, got.x - spot.x) });
      if (who) { robbed.set(who, uni.uT.value); chase.shout(who); }
      law = did(law, gives.ride, who !== null || seen(), uni.uT.value, rules, rides.takes[got.model].says);
      at = got;
    } else if (prize.stands) {
      at = prize.stands;
      const key = [...locked].find(([, one]) => one === prize.stands)?.[0];
      if (key) { locked.delete(key); gone.add(key); if (me.dream <= 0) law = did(law, gives.ride, seen(), uni.uT.value, rules, rides.takes[prize.stands.model].says); }
      street.unpark(prize.stands);
    } else if (prize.rider) {
      const { x, y, z, face } = prize.rider;
      at = { x, y, z, face };
      chase.unhorse(prize.rider, landing(at, from, rides.aside * 1.3, stage.free));
      law = did(law, gives.horse, true, uni.uT.value, rules);
    } else if (prize.loose) { at = prize.loose; crowd.herd.splice(crowd.herd.indexOf(prize.loose), 1); }
    else return false;
    if (taken.now) leave();
    near = null;
    hush();
    taken.now = mount;
    happen("took", mount.model);
    me.x = at.x;
    me.y = at.y;
    stage.turn(at.face);
    world.set({ ride: mount.ride });
    last = { ...at, speed: 0, ride: mount.ride };
    return true;
  };
  input.on("take", take);
  const of = (p: Person): Order | null => {
    const beat = chase.order(p);
    if (beat) return beat;
    const scared = gun.order(p);
    if (scared) return scared;
    const since = robbed.get(p), t = uni.uT.value, now = since === undefined ? null : upset(rides.robbed, since, t);
    if (!now) { if (since !== undefined) robbed.delete(p); return null; }
    const dx = me.x - p.x, dy = me.y - p.y;
    return now.act === "jog" ? (Math.hypot(dx, dy) < AWAY ? { act: "fist", since: now.since } : { act: "jog", pace: now.pace ?? rows.walk.cruise / 2, to: [dx, dy] }) : { act: now.act, since: now.since };
  };
  crowd.rule({ least: 0, begin: () => {}, of });
  /** The hand on his shoulder: what he took stands there for its owner, and he goes on foot. */
  const caught = (): void => {
    const own = taken.now;
    if (end?.kind === "caught" && own) end = { ...end, ride: rides.takes[own.model]?.says ?? "ride" };
    if (own) { leave(); world.set({ ride: "walk" }); }
    gun.calm();
  };
  const freed = (): void => {
    const to = release(crowd.people.filter((p) => !crowd.child(p)), me, FAR, stage.free);
    law = CLEAN;
    chase.leave();
    if (!to) return;
    const { x, y } = landing({ x: to.x, y: to.y, face: to.face }, me, CLEAR, stage.free);
    me.x = x;
    me.y = y;
    stage.turn(to.face);
    last = stage.pose();
  };
  const minds = (dt: number, here: boolean, speed: number, riding: boolean): void => {
    const before = law.leaves, was = end?.kind, t = uni.uT.value, off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y), grown = speed > rules.brisk ? crowd.people.filter((p) => !crowd.child(p) && !robbed.has(p) && off(p) < rules.passes) : [];
    const bumps = tally(touched, grown.filter((p) => off(p) < rules.touch), t, { many: rules.bumps, within: rules.within }), passes = tally(passed, riding && speed > rules.swift ? grown : [], t, { many: rules.crowd, within: rules.within });
    touched = bumps.now;
    passed = passes.now;
    if (bumps.full) law = did(law, gives.bump, true, t, rules);
    if (passes.full) law = did(law, gives.crowd, true, t, rules);
    const { seen: spotted, held, arrows } = chase.step(dt, law.leaves, here), hidden = !spotted && ![...robbed.keys()].some((p) => off(p) < rules.far);
    law = pass(law, !hidden, t, rules);
    if (law.leaves > known) { rose = t; happen("wanted", "", law.leaves); }
    top = law.leaves ? Math.max(top, law.leaves) : top;
    known = law.leaves;
    end = ended(end, { t, held, grips: patience(speed, rules), fell: before > 0 && law.leaves === 0 });
    if (end?.kind === "caught" && was !== "caught") { happen("caught", "", top); caught(); }
    if (end?.kind === "lost" && was !== "lost") happen("lost", "", top);
    if (!law.leaves) top = 0;
    if (end?.kind === "free" && was === "caught") freed();
    lights.ring = hidden && law.leaves && t - law.hidden > SETTLED ? ahead(law, t, rules) : 0;
    const leaves = { now: law.leaves, of: rules.most, fades: Math.round(fades(law, t, rules) * 20) / 20, why: reason(law, t, rules) }, line = says(end, { leaves: law.leaves, hidden: hidden && t - law.since > rules.tells, fresh: t - rose < FRESH }) || (t - begun < HELLO ? "Walk up to somebody on a bike and take it: {take}" : ""), turns = arrows.map((a) => Math.round(a * 20) / 20), dark = dims(end, t), pistol = gun.state(), sight = pistol?.up ? (pistol.aim > 0.5 ? "aim" : "hip") : "off", hits = pistol?.hits ?? 0, now = JSON.stringify([leaves, line, dark, turns, sight, hits]);
    if (now !== told) { told = now; stage.board({ leaves, arrows: turns, counts: [], sight, hits, hurts: 0, line, again: false, dims: dark }); }
  };
  return {
    step: (dt, ready) => {
      const pose = stage.pose(), own = taken.now;
      if (own && world.get().ride !== own.ride) leave();
      last = pose;
      stock();
      gun.step(dt, ready && stage.player() !== null && pose.ride === null && end?.kind !== "caught");
      minds(dt, stage.player() !== null, pose.speed, pose.ride !== null);
      const you = ready && end?.kind !== "caught" ? stage.player() : null, was = near, eye = { x: me.x, y: me.y, look: me.look }, mounted = chase.riders(), known = (all: Prize[]): Prize[] => all.map((p) => (was && same(was, p) ? Object.assign(was, { x: p.x, y: p.y }) : p)), found = you ? meant(eye, known(offers()), rides.reach, was) ?? meant(eye, known(mounted.map((rider): Prize => ({ x: rider.x, y: rider.y, rider }))), rides.leaps, was) : null;
      near = found;
      taken.near = near ? mountOf(near) : mounted.length || crowd.herd.length ? { ride: "horse", model: "horse", paint: "" } : null;
      if (!near) { if (was) hush(); said = 0; return; }
      if (near !== was || uni.uT.value - said > TELLS) { said = uni.uT.value; note({ symbol: "", says: nameOf(near), action: "take" }, SHOW); }
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      crowd.rule(null);
      stage.board(null);
      chase.stop();
      gun.stop();
      lights.ring = 0;
      input.on("take", () => false);
      hush();
      taken.near = null;
      crowd.herd.length = 0;
      if (taken.now) { taken.now = null; world.set({ ride: "walk" }); }
      const street = stage.street();
      for (const p of [...(street?.parked ?? [])]) street?.unpark(p);
    },
  };
};
