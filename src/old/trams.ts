import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { company } from "../bodies";
import { me, uni } from "../core";
import type { Shy } from "../people/beside.ts";
import { sounds } from "../games/sounds";
import { past } from "../past";
import { drives, kerbs } from "../roads";
import { keep, type Pace } from "../transit/pace";
import { type Person, type Plan, queue } from "../transit/queue";
import { type Box, sight } from "../transit/sight";
import { type Moment, spot, type Spot, type Trip } from "../transit/timetable";
import { garage, packed, type Vehicle } from "../wheels";
import { world } from "../world";
import { footed } from "./drawn.ts";
import { type Car, linesOf, raised, roundOf, whereAt } from "./line.ts";
import { lines } from "./street";
import rules from "./trams.json" with { type: "json" };

type Land = Parameters<typeof queue>[2] & { cars: () => Box[] };
type Walker = Person & { shy?: Shy };
interface Post { x: number; y: number; r: number; moving: boolean }
interface Tram extends Car { trip: Trip | null; now: Moment; pace: Pace; gap: number; held: number; bold: number; load: number; full: number; roll: number; slot: number; paint: number; crew: number; boxes: [Box]; rung: number }
/** How far beside the rails somebody is still in its way, and how far one hears that it means him. */
const BODY = 1.6, HEARS = 1.9, NOWHERE: readonly Post[] = [];
const NEAR = 60, SHADE = 170, HALF = 1, NOSE = 4.27, DOORS = 1.3, { floor, pitch, benches, motorman, places } = rules.car, AGAIN = 0.61803;
const part = (v: number): number => v - Math.floor(v);
/** The electric trams of the 1890s: open cars in summer, closed ones with a stove in the snow. They follow the rails and a timetable, ring for whoever is in their way, and take up the people at their stops. */
export const trams = async (scene: THREE.Scene, land: Land) => {
  const list = await fetch("/models/rides/tram-1.json").then((r) => { if (!r.ok) throw new Error(`tram-1.json ${r.status}`); return r.json() as Promise<Vehicle[]>; }), [yard, town, net] = await Promise.all([garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), list, rules.most, false), company(scene), drives()]);
  const near = kerbs(net.ways), { book, cars } = linesOf(lines, raised(net.ways)), fleet = new Map<Trip, Tram>(), rides: Box[] = [], close: Box[] = [], { play, tone } = sounds();
  const men = town.list.flatMap(({ id }, k) => (id.startsWith("Male") ? [k] : [])), paints = rules.paints.map((c) => packed(new THREE.Color(c)));
  const all: Tram[] = cars.map((c, k) => ({ ...c, trip: null, now: { s: 0, v: 0, stop: 0, door: 0 }, pace: { late: 0, rate: 1 }, gap: Infinity, held: 0, bold: 0, load: 0.2 + c.seed * 0.5, full: 0.4, roll: 0, slot: -1, paint: paints[c.line % paints.length], crew: k, boxes: [{ id: "tram", x: 1e9, y: 0, z: 0, dx: 1, dy: 0, front: list[0].front, rear: list[0].rear, wide: list[0].wide, v: 0 }], rung: -99 }));
  const beside = (x: number, y: number, dx: number, dy: number): number => { for (let d = 2.7; d < 13; d += 0.4) if ((near(x + dy * d, y - dx * d)?.off ?? 9) > 0.6) return d; return 3; };
  const plan: Plan = {
    ...rules.wait, inside: false, dream: false, old: true,
    place: (path, s, k) => { const p = spot(path, Math.max(0.5, s - 1.6 + k * 0.85)), d = beside(p.x, p.y, p.dx, p.dy) + (k % 2) * 0.7; return { x: p.x + p.dy * d, y: p.y - p.dx * d, face: Math.atan2(p.dx, -p.dy) }; },
    door: ({ boxes: [b] }, x, y) => { const along = Math.max(-2.3, Math.min(2.3, (x - b.x) * b.dx + (y - b.y) * b.dy)); return [b.x + b.dx * along + b.dy * DOORS, b.y + b.dy * along - b.dx * DOORS]; },
  };
  const line = await queue(book, fleet, land, plan);
  const place = new THREE.Matrix4(), seat = new THREE.Matrix4(), move = new THREE.Matrix4(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), left = new THREE.Vector3(), tint = new THREE.Vector4(), act = [0, 1, 0, 0], mid: Spot = { x: 0, y: 0, dx: 1, dy: 0, kind: 0 }, fore = { ...mid }, aft = { ...mid }, him: Box = { x: 0, y: 0, z: 0, dx: 1, dy: 0, front: 0.4, rear: -0.4, wide: 0.8, v: 0 };
  const floorAt = (x: number, y: number, kind: number): number | null => (kind === 1 ? land.deck(x, y) : null) ?? land.height(x, y);
  let frame = 0, clock = -1e9;
  const gong = (t: Tram, far: number, every = 2.2): void => {
    if (uni.uT.value - t.rung < every || far > rules.gong) return;
    t.rung = uni.uT.value;
    const [b] = t.boxes, way = { left: Math.sin(Math.atan2(b.y - me.y, b.x - me.x) - me.look), far, reach: 16 };
    play((c) => { for (const after of [0, 0.26]) for (const [hz, loud, lasts] of [[905, 0.2, 0.7], [2240, 0.09, 0.4], [3980, 0.04, 0.2]]) tone(c, loud, lasts, hz, hz * 0.996, "sine", way, after); });
  };
  const leaves = (t: Tram): void => { if (t.slot >= 0) { yard.cars.setVisibleAt(t.slot, false); yard.shade.setVisibleAt(t.slot, false); yard.slots.push(t.slot); t.slot = -1; } };
  const rests = (t: Tram): void => { if (t.trip) fleet.delete(t.trip); t.trip = null; t.boxes[0].x = 1e9; leaves(t); };
  /** Whoever walks on the rails steps aside when it rings; it brakes for those who are still there. */
  const rings = (t: Tram, nose: number, v: number): void => {
    const [b] = t.boxes, reach = Math.min(24, 5 + v * 2.6);
    for (const p of land.crowd() ?? []) {
      const ahead = (p.x - b.x) * b.dx + (p.y - b.y) * b.dy - NOSE;
      if (ahead < -0.4 || ahead > reach) continue;
      spot(t.path, Math.min(t.path.long, nose + ahead), mid);
      const side = Math.abs((p.y - mid.y) * mid.dx - (p.x - mid.x) * mid.dy);
      if (side > HEARS || Math.abs(p.z - b.z) > 2) continue;
      (p as Walker).shy = { x: mid.x, y: mid.y, dx: mid.dx, dy: mid.dy, left: 1.6 };
      if (side < BODY) { t.gap = Math.min(t.gap, Math.max(0.05, ahead - 0.4)); gong(t, Math.hypot(p.x - me.x, p.y - me.y), 5); }
    }
  };
  /** What is ahead of it: carts, other trams, people, and he himself. */
  const mind = (t: Tram, dt: number): void => {
    const [b] = t.boxes, nose = t.now.s + NOSE, v = t.now.v * t.pace.rate;
    if ((frame + t.crew) % 3) t.gap -= v * dt;
    else {
      close.length = 0;
      for (const c of land.cars()) if (Math.abs(c.x - b.x) < 45 && Math.abs(c.y - b.y) < 45) close.push(c);
      for (const o of all) if (o !== t && Math.abs(o.boxes[0].x - b.x) < 45 && Math.abs(o.boxes[0].y - b.y) < 45) close.push(o.boxes[0]);
      const seen = sight(t.path, nose, v, b.wide / 2, close, null, t.bold > 0);
      t.gap = seen.gap;
      t.held = seen.what === "vehicle" && t.pace.rate < 0.05 ? t.held + dt * 3 : 0;
      if (t.held > 9) { t.bold = 5; t.held = 0; }
      if (t.now.stop < 0) rings(t, nose, v);
      if (me.lift < 2 && !me.indoors && Math.hypot(me.x - b.x, me.y - b.y) < 30) { him.x = me.x; him.y = me.y; him.z = b.z; close.length = 0; close.push(him); const he = sight(t.path, nose, v, b.wide / 2, close, null, false).gap; if (he < t.gap) { t.gap = he; gong(t, Math.hypot(me.x - b.x, me.y - b.y)); } }
    }
    t.bold -= dt;
  };
  const sit = (b: Box, who: number, x: number, y: number, z: number, name: string, own: number): void => { const [first, count, fps] = town.all[who].acts[name] ?? town.all[who].acts.stand; act[0] = first; act[1] = count; act[2] = fps; act[3] = own % count; town.set(who, b.x, b.y, seat.copy(place).multiply(move.makeTranslation(x, y, z)), act, own, false, 0, 0, null, false); };
  const aboard = (t: Tram, open: boolean): void => {
    const b = t.boxes[0];
    sit(b, men[(t.crew * 3) % men.length], 0.02, floor, motorman, "stand", t.crew * 97);
    if (!open) return;
    sit(b, men[(t.crew * 5 + 1) % men.length], -0.55, floor, -motorman - 0.1, "stand", t.crew * 61);
    for (let k = 0; k < benches; k += 1) for (let q = 0; q < places.length; q += 1) { const n = k * places.length + q, own = part((n + 1) * AGAIN + t.seed); if (own < t.load) sit(b, Math.floor(part((n + 3) * 0.7549 + t.seed) * town.list.length), places[q], floor, (k - (benches - 1) / 2) * pitch, "sit", Math.floor(own * 4096)); }
  };
  const show = (t: Tram, dt: number, closed: number): void => {
    spot(t.path, t.now.s, mid);
    spot(t.path, Math.min(t.path.long, t.now.s + HALF), fore);
    spot(t.path, Math.max(0, t.now.s - HALF), aft);
    const [b] = t.boxes, far = Math.hypot(mid.x - me.x, mid.y - me.y), ex = fore.x - aft.x, ey = fore.y - aft.y, l = Math.hypot(ex, ey), straight = l > HALF * 1.3, dx = straight ? ex / l : mid.dx, dy = straight ? ey / l : mid.dy, za = floorAt(mid.x - dx * 2, mid.y - dy * 2, mid.kind), zb = floorAt(mid.x + dx * 2, mid.y + dy * 2, mid.kind);
    if (za === null || zb === null || far > rules.see) { b.x = 1e9; leaves(t); return; }
    if (t.slot < 0) { t.slot = yard.slots.pop() ?? -1; if (t.slot < 0) { b.x = 1e9; return; } }
    const kind = footed(0, closed), shape = kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
    b.x = mid.x; b.y = mid.y; b.z = (za + zb) / 2; b.dx = dx; b.dy = dy; b.v = t.now.v * t.pace.rate;
    ahead.set(dx, (zb - za) / 4, -dy).normalize();
    left.set(-dy, 0, -dx);
    up.crossVectors(ahead, left).normalize();
    place.makeBasis(left, up, ahead).setPosition(b.x, b.z + 0.02, -b.y);
    t.roll += b.v * dt;
    yard.cars.setGeometryIdAt(t.slot, yard.shapeAt[shape]).setMatrixAt(t.slot, place).setVisibleAt(t.slot, true);
    yard.shade.setGeometryIdAt(t.slot, yard.shadeAt[kind * 2 + 1]).setMatrixAt(t.slot, place).setVisibleAt(t.slot, far < SHADE && uni.uNight.value < 0.8);
    yard.cars.setColorAt(t.slot, tint.set(t.paint, t.roll, 0, 0) as unknown as THREE.Color);
    if (far + me.lift < rules.people) aboard(t, kind === 0);
    if (far < rules.watch) rides.push(b);
  };
  const step = (now: number, dt: number): void => {
    const on = past() && world.get().layers.today.transit && me.lift < 400, jumped = Math.abs(now - clock) > 5;
    clock = now;
    frame += 1;
    rides.length = 0;
    yard.cars.visible = yard.shade.visible = on;
    if (!on) { for (const t of all) if (t.trip) rests(t); line.step(now, dt); return; }
    town.begin();
    const closed = uni.uSeason.value.x;
    for (const t of all) {
      if (jumped) { t.pace.late = 0; t.pace.rate = 1; }
      const trip = roundOf(t, now - t.pace.late);
      if (trip !== t.trip) { if (t.trip) fleet.delete(t.trip); t.trip = trip; if (trip) fleet.set(trip, t); }
      if (!trip) { rests(t); continue; }
      const was = t.now, here = Math.hypot(t.boxes[0].x - me.x, t.boxes[0].y - me.y) < rules.watch;
      if (here) mind(t, dt); else t.gap = Infinity;
      t.pace = keep(t.pace, was.v, dt, { gap: t.gap, goal: 0 });
      t.now = whereAt(t, trip, now - t.pace.late);
      if (t.now.stop >= 0) { if (was.stop < 0) t.full = t.now.stop === 0 || t.now.stop === trip.stops.length - 1 ? 0.15 : 0.15 + 0.7 * part((trip.id + t.now.stop * 31) * AGAIN); if (t.now.door > 0.5) t.load += Math.max(-0.12 * dt, Math.min(0.12 * dt, t.full - t.load)); }
      else if (was.stop >= 0 && here) gong(t, Math.hypot(t.boxes[0].x - me.x, t.boxes[0].y - me.y));
      show(t, dt, closed);
    }
    line.step(now, dt);
  };
  /** Where the trams near a place are, as circles, and a little ahead of them: nobody walks through one, and nobody stays standing before it. */
  const posts = (x: number, y: number): readonly Post[] => {
    let out: Post[] | null = null;
    for (const { boxes: [b], now } of all) {
      if (Math.abs(b.x - x) > 14 || Math.abs(b.y - y) > 14) continue;
      out ??= [];
      for (let d = b.rear + 0.8; d < b.front + (now.stop < 0 ? 5 : 0); d += 1.4) out.push({ x: b.x + b.dx * d, y: b.y + b.dy * d, r: now.stop < 0 ? 1.15 : 0.5, moving: true });
    }
    return out ?? NOWHERE;
  };
  return { step, rides, posts, all, fleet, book };
};
