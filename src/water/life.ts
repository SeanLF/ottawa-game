import * as THREE from "three";
import { company } from "../bodies";
import { lots, me } from "../core";
import { past } from "../past";
import { layers } from "../world";
import { shod } from "../pistes/shod";
import { boat } from "./boats";
import { comfort } from "./comfort";
import { type Guest, guestsAt, seatsAt } from "./guests";
import { banks, SITS } from "../seats/places.ts";
import rules from "./life.json" with { type: "json" };
import type { Place } from "./garden";
import { settled } from "./settle";
import { laid } from "./skateway";
import { type Act, aside, strideOf, swayAt } from "./stride";
import { type Edges, lane, onward, type Ride, roundThings, STEP, type Stop, whereOn } from "./lane";

interface Skater { ride: Ride; pace: number; calm: boolean; kind: number; size: number; act: Act; seed: number }
interface Afloat { ride: Ride; what: number; pace: number; crew: { kind: number; act: number[]; seed: number }[] }
const chance = lots(4177), between = ([a, b]: number[]) => a + (b - a) * chance();
const anyone = () => Math.floor(chance() * 4096);
export const openIce = (snow: number) => snow >= rules.skating;
export const wanted = (metres: number, every: number, most: number) => Math.min(most, Math.round(metres / every));
export const waterside = async (scene: THREE.Scene, world: { snow: () => number; month: () => number; /** A boat drives there. */ wake?: (x: number, y: number, z: number, face: number, pace: number, long: number) => void }) => {
  const course = await laid(scene), folk = await company(scene), boots = await shod(scene, folk, false, rules.skaters.most), { list } = folk, fleet = rules.kinds.map((k) => boat(k.name, rules.room)), skaters: Skater[] = [], afloat: Afloat[] = [];
  for (const m of fleet) scene.add(m);
  const pose = (kind: number, name: string, fast = 1) => { const [first, count, fps] = list[kind].acts[name] ?? list[kind].acts.stand; return [first, count, fps * fast, chance() * count]; };
  const warm = comfort(scene), poses = new WeakMap<Place | Guest, { kind: number; act: number[]; size: number; seed: number }>();
  let guests: Guest[] = [], near: Stop[] = [], looked = [1e9, 1e9, 0];
  const look = () => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 20 && looked[2] === lane.size) return;
    looked = [me.x, me.y, lane.size];
    near = [...lane.values()].filter((n) => Math.hypot(n.x - me.x, n.y - me.y) < rules.reach).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    warm.refill(near);
    guests = near.flatMap(guestsAt);
  };
  const start = (): Ride | null => { const n = near[Math.floor(chance() * near.length)]; return n ? { line: n.line, s: n.k + chance() * 0.9, forth: chance() < 0.5, side: 0 } : null; };
  const gone = (at: { x: number; y: number } | null) => !at || Math.hypot(at.x - me.x, at.y - me.y) > rules.reach * 1.15;
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const skate = (dt: number, now: number, open: boolean) => {
    const { every, most, pace, size, sway, edge, dream, calm } = rules.skaters, clear = me.dream ? dream : edge, want = open ? wanted(near.length * STEP, every, most) : 0;
    while (skaters.length > want) skaters.pop();
    if (skaters.length < want) { const ride = start(); if (ride) { const kind = Math.floor(chance() * list.length), fast = between(pace), slow = chance() < calm; skaters.push({ calm: slow, ride: { ...ride, side: 0.12 + chance() * 0.8 }, pace: fast, kind, size: between(size), act: strideOf(list[kind].acts, fast, slow, chance()), seed: anyone() }); } }
    for (let k = skaters.length - 1; k >= 0; k -= 1) {
      const p = skaters[k];
      p.ride = onward(lane, p.ride, p.pace * dt);
      const at = whereOn(lane, p.ride, (n) => roundThings(n, clear));
      if (!at || gone(at)) { skaters.splice(k, 1); continue; }
      const { right, turn: veer } = swayAt(p.act, now), nx = Math.sin(at.face), ny = -Math.cos(at.face);
      const dx = at.x - me.x, dy = at.y - me.y, over = right * sway + (me.lift < 3 ? aside(dx * Math.cos(at.face) + dy * Math.sin(at.face), dx * nx + dy * ny + right * sway) : 0);
      boots.put(p.kind, p.calm ? "skate-calm" : "skate", { x: at.x + nx * over, y: at.y + ny * over, z: at.z + 0.005, face: at.face + veer * 0.18 }, p.size, p.act, p.seed);
    }
  };
  const float = (dt: number, now: number, open: boolean) => {
    const { every, most, edge, dream } = rules.boats, clear: Edges = me.dream ? [dream, dream] : [edge, edge], want = open ? wanted(near.length * STEP, every, most) : 0, share = (k: (typeof rules.kinds)[number]) => (past() ? k.then : me.dream ? k.dream : k.today);
    while (afloat.length > want) afloat.pop();
    if (afloat.length < want) {
      const ride = start(), all = rules.kinds.reduce((a, k) => a + share(k), 0);
      let pick = chance() * all, what = 0;
      while (what < rules.kinds.length - 1 && (pick -= share(rules.kinds[what])) > 0) what += 1;
      if (ride && !(what === 3 && afloat.some((b) => b.what === 3))) afloat.push({ ride: { ...ride, side: what === 3 ? 0.25 : 0.2 + chance() * 0.75 }, what, pace: rules.kinds[what].pace * (0.8 + chance() * 0.4), crew: rules.kinds[what].seats.map(() => { const kind = Math.floor(chance() * list.length); return { kind, act: pose(kind, "sit"), seed: anyone() }; }) });
    }
    for (const m of fleet) m.count = 0;
    for (let k = afloat.length - 1; k >= 0; k -= 1) {
      const b = afloat[k], { seats, deep } = rules.kinds[b.what];
      b.ride = onward(lane, b.ride, b.pace * dt);
      const at = whereOn(lane, b.ride, () => clear);
      if (!at || gone(at) || !share(rules.kinds[b.what])) { afloat.splice(k, 1); continue; }
      const m = fleet[b.what], bob = Math.sin(now * 1.3 + k) * 0.012;
      m.setMatrixAt(m.count, place.compose(at3.set(at.x, at.z - deep + bob, -at.y), turn.setFromAxisAngle(up, at.face), one));
      m.count += 1;
      m.instanceMatrix.needsUpdate = true;
      world.wake?.(at.x, at.y, at.z, at.face, b.pace, rules.kinds[b.what].long);
      seats.forEach((s, n) => { folk.put(b.crew[n].kind, at.x + Math.cos(at.face) * s, at.y + Math.sin(at.face) * s, at.z - deep - 0.16 + bob, at.face, 1, b.crew[n].act, b.crew[n].seed); });
    }
  };
  const stay = (open: boolean, month: number, now: number) => {
    if (!open) return;
    const [from, to] = rules.swimming, warm = month >= from && month <= to;
    for (const p of settled()) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > rules.stay) continue;
      if (p.does === "moor") { const m = fleet[0]; if (m.count < rules.room) { m.setMatrixAt(m.count, place.compose(at3.set(p.x, p.z - rules.kinds[0].deep, -p.y), turn.setFromAxisAngle(up, p.face), one)); m.count += 1; m.instanceMatrix.needsUpdate = true; } continue; }
      if (p.does === "swim" && !warm) continue;
      let who = poses.get(p);
      if (!who) { const kind = Math.floor(chance() * list.length); who = { kind, act: pose(kind, p.does === "sit" ? "sit" : chance() < 0.5 ? "talk" : "hear"), size: between(rules.skaters.size), seed: anyone() }; poses.set(p, who); }
      const deep = p.does === "swim" ? list[who.kind].tall * who.size - rules.head - Math.sin(now * 1.1 + p.x) * 0.02 : 0;
      folk.put(who.kind, p.x, p.y, p.z - deep, p.face, who.size, who.act, who.seed);
    }
  };
  const rest = (open: boolean) => {
    if (open) for (const g of guests) {
      if (Math.hypot(g.x - me.x, g.y - me.y) > rules.winter.stay) continue;
      let who = poses.get(g);
      if (!who) { const kind = Math.floor(chance() * folk.grown); who = { kind, act: pose(kind, g.does), size: between(rules.skaters.size), seed: anyone() }; poses.set(g, who); }
      folk.put(who.kind, g.x, g.y, g.z, g.face, who.size, who.act, who.seed);
    }
  };
  let frozen = false, busy = false;
  banks.set("ice", { near: () => (frozen ? near.flatMap(seatsAt).map((s) => ({ ...s, z: s.z + SITS })) : []), sat: () => (busy ? guests.filter((g) => g.does === "sit") : []) });
  return (dt: number, now: number) => {
    look();
    boots.begin();
    const shown = me.lift < 90 && layers().people, snow = world.snow(), month = world.month(), [from, to] = rules.boats.months;
    frozen = openIce(snow);
    busy = frozen && shown;
    course(snow);
    warm.tend(frozen, snow >= 0.6);
    skate(dt, now, shown && openIce(snow));
    rest(shown && openIce(snow));
    float(dt, now, shown && snow < 0.05 && month >= from && month <= to);
    stay(shown && Boolean(me.dream) && snow < 0.05, month, now);
  };
};
