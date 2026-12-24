import * as THREE from "three";
import { lots, me } from "../core";
import { layers } from "../world";
import { boat } from "./boats";
import rules from "./life.json" with { type: "json" };
import { lane, onward, type Ride, STEP, type Stop, whereOn } from "./lane";

export interface Guest { kind: number; x: number; y: number; z: number; face: number; size: number; act: number[] }
interface Skater { ride: Ride; pace: number; beat: number; kind: number; size: number; act: number[] }
interface Afloat { ride: Ride; what: number; pace: number; crew: { kind: number; act: number[] }[] }
interface Folk { acts: Record<string, number[]> }
const chance = lots(4177), between = ([a, b]: number[]) => a + (b - a) * chance();
export const openIce = (snow: number) => snow >= rules.skating;
export const wanted = (metres: number, every: number, most: number) => Math.min(most, Math.round(metres / every));
export const life = async (scene: THREE.Scene, world: { snow: () => number; month: () => number; guests: () => Guest[] | null }) => {
  const list = await fetch("/models/folk/index.json").then((r) => r.json() as Promise<Folk[]>), fleet = rules.kinds.map((k) => boat(k.name, rules.boats.most)), skaters: Skater[] = [], afloat: Afloat[] = [];
  for (const m of fleet) scene.add(m);
  const pose = (kind: number, name: string, fast = 1) => { const [first, count, fps] = list[kind].acts[name]; return [first, count, fps * fast, chance() * count]; };
  let near: Stop[] = [], looked = [1e9, 1e9, 0];
  const look = () => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 20 && looked[2] === lane.size) return;
    looked = [me.x, me.y, lane.size];
    near = [...lane.values()].filter((n) => Math.hypot(n.x - me.x, n.y - me.y) < rules.reach);
  };
  const start = (): Ride | null => { const n = near[Math.floor(chance() * near.length)]; return n ? { line: n.line, s: n.k + chance() * 0.9, forth: chance() < 0.5, side: 0 } : null; };
  const gone = (at: { x: number; y: number } | null) => !at || Math.hypot(at.x - me.x, at.y - me.y) > rules.reach * 1.15;
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const skate = (dt: number, now: number, guests: Guest[], open: boolean) => {
    const { every, most, pace, size, sway, edge } = rules.skaters, want = open ? wanted(near.length * STEP, every, most) : 0;
    while (skaters.length > want) skaters.pop();
    if (skaters.length < want) { const ride = start(); if (ride) { const kind = Math.floor(chance() * list.length), fast = between(pace); skaters.push({ ride: { ...ride, side: 0.12 + chance() * 0.8 }, pace: fast, beat: chance() * 6.28, kind, size: between(size), act: pose(kind, "walk", 0.42 + fast * 0.05) }); } }
    for (let k = skaters.length - 1; k >= 0; k -= 1) {
      const p = skaters[k];
      p.ride = onward(lane, p.ride, p.pace * dt);
      const at = whereOn(lane, p.ride, edge);
      if (!at || gone(at)) { skaters.splice(k, 1); continue; }
      const swing = Math.sin(now * 2.1 + p.beat), nx = -Math.sin(at.face), ny = Math.cos(at.face);
      guests.push({ kind: p.kind, x: at.x + nx * swing * sway, y: at.y + ny * swing * sway, z: at.z + 0.02, face: at.face + Math.cos(now * 2.1 + p.beat) * 0.22, size: p.size, act: p.act });
    }
  };
  const float = (dt: number, now: number, guests: Guest[], open: boolean) => {
    const { every, most, edge } = rules.boats, want = open ? wanted(near.length * STEP, every, most) : 0, share = (k: (typeof rules.kinds)[number]) => (me.dream ? k.dream : k.today);
    while (afloat.length > want) afloat.pop();
    if (afloat.length < want) {
      const ride = start(), all = rules.kinds.reduce((a, k) => a + share(k), 0);
      let pick = chance() * all, what = 0;
      while (what < rules.kinds.length - 1 && (pick -= share(rules.kinds[what])) > 0) what += 1;
      if (ride && !(what === 3 && afloat.some((b) => b.what === 3))) afloat.push({ ride: { ...ride, side: what === 3 ? 0.25 : 0.2 + chance() * 0.75 }, what, pace: rules.kinds[what].pace * (0.8 + chance() * 0.4), crew: rules.kinds[what].seats.map(() => { const kind = Math.floor(chance() * list.length); return { kind, act: pose(kind, "sit") }; }) });
    }
    for (const m of fleet) m.count = 0;
    for (let k = afloat.length - 1; k >= 0; k -= 1) {
      const b = afloat[k], { seats, deep } = rules.kinds[b.what];
      b.ride = onward(lane, b.ride, b.pace * dt);
      const at = whereOn(lane, b.ride, edge);
      if (!at || gone(at)) { afloat.splice(k, 1); continue; }
      const m = fleet[b.what], bob = Math.sin(now * 1.3 + k) * 0.012;
      m.setMatrixAt(m.count, place.compose(at3.set(at.x, at.z - deep + bob, -at.y), turn.setFromAxisAngle(up, at.face), one));
      m.count += 1;
      m.instanceMatrix.needsUpdate = true;
      seats.forEach((s, n) => { guests.push({ kind: b.crew[n].kind, x: at.x + Math.cos(at.face) * s, y: at.y + Math.sin(at.face) * s, z: at.z - deep - 0.16 + bob, face: at.face, size: 1, act: b.crew[n].act }); });
    }
  };
  return (dt: number, now: number) => {
    const guests = world.guests();
    if (!guests) return;
    look();
    guests.length = 0;
    const shown = me.lift < 90 && layers().people, snow = world.snow(), month = world.month(), [from, to] = rules.boats.months;
    skate(dt, now, guests, shown && openIce(snow));
    float(dt, now, guests, shown && snow < 0.05 && month >= from && month <= to);
  };
};
