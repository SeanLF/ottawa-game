import * as THREE from "three";
import { blown, rules as able } from "../player/powers";
import { type Triple, stuffOf } from "../furniture/aimed.ts";
import type { Block } from "../city/block";
import type { houses } from "../houses";
import type { Spill } from "./bits.ts";
import { falling } from "./falling";
import { type Front, panes } from "./windows";
import { me, uni } from "../core";
import type { Taken, Thing } from "../furniture/down";
import { nearestOf } from "../furniture/down";
import type { furniture } from "../furniture";
import { sounds } from "../games/sounds";
import { alarm } from "../alarm";
import { happen, onHappen } from "../happens";
import type { Bearer } from "../games/zombies/marks";
import { recorded } from "../sound/recorded";
import { type Body, under } from "../taking/ram";
import { weightOf } from "../weight";
import { lying, placed, rests } from "./fall";
import { hard, meets, mended, type Rule, ruleOf, shots, wears, windows, type Worn } from "./rule";

interface Pose { x: number; y: number; z: number; face: number; ahead: number; ride: string | null }
interface Site { things: () => Awaited<ReturnType<typeof furniture>> | null; pose: () => Pose; /** How big he is on this ride, and whether it has a body of steel. */ body: (ride: string | null) => Body & { steel: boolean }; level: (x: number, y: number) => number | null; out: () => boolean; rams: (keeps: number, into: number, side: number) => void; /** These posts of traffic lights are down. */ dims: (spots: readonly { x: number; y: number }[]) => void; scene: THREE.Scene; warm: (things: readonly THREE.Object3D[]) => Promise<void>; blocks: () => ReadonlyMap<string, Block>; fronts: () => readonly Front[]; homes: () => ReturnType<typeof houses>["up"]; /** What a straight line meets first. */ ray: (from: THREE.Vector3, way: THREE.Vector3, far: number) => { x: number; y: number; z: number; kind: string } | null }
/** What a shot or a blow meets in the street: how far off, which way it looks, what it is made of, and what comes of so many kilojoules. */
export interface Struck { far: number; normal: Triple; stuff: "glass" | "wood" | "metal"; /** What a mark on it sticks to, as long as it stands. */ on: Bearer; strikes: (much: number) => void }
interface Fallen { thing: Thing; rule: Rule; speed: number; dx: number; dy: number; at: number; parts: Taken[]; loose: (THREE.InstancedMesh | null)[] | null; laid: ReturnType<Awaited<ReturnType<typeof furniture>>["lies"]> }
const { sneezes } = able, SLOW = 0.02, STOREY = 1.3, BACK = -0.12, STOPS = 2, AGAIN = 0.5, EDGE = 0.7, /** How fast something falls that he shot down, in m/s. */ TIPS = 2.5, /** How high the nose of a ride meets a wall, and how far before it. */ RAMS = 1.1, REACHES = 2.5, SOUND = { metal: ["blow metal", "dent"], wood: ["axe wall", "dent"], glass: ["glass", "crash"] } as const;
/** What stands in the streets gives way to a ride that is heavy and fast enough, lies there, and stands again when he has been away. */
export const crashes = (site: Site) => {
  const fallen: Fallen[] = [], spare = new Map<string, THREE.InstancedMesh[]>(), { say, wants } = recorded(sounds());
  const worn = new Map<Thing, Worn>(), bits = falling(site.scene), glass = panes({ blocks: site.blocks, homes: site.homes, level: site.level, spills: (s) => { bits.add(s); }, fronts: site.fronts, scene: site.scene });
  let changed = 0, bumped = -9, warmed = false;
  /** Everything that falls is made ready once, before the first thing breaks. */
  const warms = (): void => { if (warmed) return; warmed = true; glass.wants(); wants("blow metal", "dent", "glass", "crash", "axe wall"); site.warm([...bits.all, glass.shards]).catch((e: unknown) => { console.warn("no splinters", String(e)); }); };
  const heard = ({ x, y }: { x: number; y: number }): { left: number; far: number } => ({ left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look), far: Math.hypot(x - me.x, y - me.y) });
  /** The glass of a thing goes at once, or its lamp goes out; the rest of it stands. */
  const shatters = (stuff: NonNullable<ReturnType<Site["things"]>>, thing: Thing, at: Triple, way: number): void => {
    if (stuff.isBare(thing)) return;
    const z = site.level(thing.x, thing.y) ?? at[2], big = thing.spots.length > 3, high = Math.max(0.2, at[2] - z);
    stuff.bares(thing);
    bits.add({ of: "glass", x: big ? thing.x : at[0], y: big ? thing.y : at[1], z: big ? z + 1.2 : at[2], ax: Math.cos(way + Math.PI / 2), ay: Math.sin(way + Math.PI / 2), wide: big ? 1.5 : 0.18, high: big ? 0.9 : Math.min(0.3, high), out: [Math.cos(way), Math.sin(way)], push: 1.1, floor: z, t: uni.uT.value, many: big ? 90 : 16, size: big ? 0.09 : 0.14 });
    say("glass", heard(thing), { much: big ? 1.4 : 0.9 });
    alarm.raise({ kind: "glass", x: thing.x, y: thing.y, by: "player", t: uni.uT.value });
    happen("broke", "glass", 1);
    changed += 1;
  };
  const lent = (stuff: NonNullable<ReturnType<Site["things"]>>, { shape, tone }: Taken): THREE.InstancedMesh | null => { const mesh = spare.get(shape)?.pop() ?? stuff.loose(shape, tone); if (mesh) { mesh.geometry.getAttribute("tone").array.set(tone); mesh.geometry.getAttribute("tone").needsUpdate = true; mesh.visible = true; } return mesh; };
  const returns = (f: Fallen): void => { f.loose?.forEach((mesh, k) => { if (!mesh) return; mesh.visible = false; const { shape } = f.parts[k], had = spare.get(shape); if (had) had.push(mesh); else spare.set(shape, [mesh]); }); f.loose = null; };
  const dims = (): void => { site.dims(fallen.filter(({ rule }) => rule.deed === "signal").map(({ thing }) => thing)); };
  const matrices = (f: Fallen, t: number): Float32Array[] => {
    const { thing: { x, y }, dx, dy, rule, speed } = f, z = site.level(x, y) ?? 0;
    return f.parts.map(({ place }, k) => { const now = lying(rule.does, speed, t, k), to = site.level(x + dx * now.slid, y + dy * now.slid) ?? z; return placed(place, [x, y, z], dx, dy, now, to - z); });
  };
  const fells = (stuff: NonNullable<ReturnType<Site["things"]>>, thing: Thing, rule: Rule, speed: number, way: number, /** Nobody can be blamed for it. */ innocent = false): void => {
    worn.delete(thing);
    if (rule.spills) bits.add({ of: "letters", x: thing.x, y: thing.y, z: (site.level(thing.x, thing.y) ?? 0) + 0.9, ax: 0, ay: 1, wide: 0.15, high: 0.15, out: [Math.cos(way), Math.sin(way)], push: 1.6 + Math.min(4, speed * 0.3), floor: site.level(thing.x, thing.y) ?? 0, t: uni.uT.value, many: 34, size: 1 } satisfies Spill);
    const parts = stuff.fells(thing);
    fallen.push({ thing, rule, speed, dx: Math.cos(way), dy: Math.sin(way), at: uni.uT.value, parts, loose: parts.map((p) => lent(stuff, p)), laid: [] });
    const much = Math.min(1, 0.35 + speed / 25);
    for (const [k, clip] of SOUND[rule.sound].entries()) say(clip, heard(thing), { much, after: k * 0.05 });
    if (!innocent) happen("felled", rule.deed, rule.holds);
    dims();
    changed += 1;
  };
  const drives = (stuff: NonNullable<ReturnType<Site["things"]>>, dt: number): void => {
    const { x, y, z, face, ahead, ride } = site.pose(), v = Math.abs(ahead);
    if (v < SLOW || !site.out()) return;
    const own = site.body(ride), back = ahead < 0, way = back ? face + Math.PI : face, front = back ? -own.rear : own.front, c = Math.cos(way), s = Math.sin(way), on = v * dt * 2, nx = x + c * front, ny = y + s * front;
    const hit = stuff.near(nx, ny, own.wide / 2 + 1 + on).map((thing) => { const p = nearestOf(thing, nx, ny); return { thing, p, far: (p.x - x) * c + (p.y - y) * s }; })
      .filter(({ thing, p }) => under({ x, y, face: way }, { ...own, front }, on, p, p.r) && Math.abs((site.level(thing.x, thing.y) ?? z) - z) < STOREY).sort((a, b) => a.far - b.far);
    if (!hit.length) return;
    let speed = v, held = false;
    for (const { thing, p, far } of hit) {
      const rule = ruleOf(thing.name, thing.x, thing.y), { falls, left } = meets(weightOf(ride), speed, hard[ride ?? "walk"] ?? hard.walk, rule?.holds ?? null);
      if (falls && rule) { fells(stuff, thing, rule, speed, way); speed = left; } else if (own.steel && far > front - EDGE - p.r) { held = true; break; }
    }
    if (speed < v) site.rams(speed / v, v - speed, way);
    if (!held) return;
    const hard2 = speed > STOPS && uni.uT.value - bumped > AGAIN;
    if (hard2) bumped = uni.uT.value;
    site.rams(speed > STOPS ? BACK : 0, hard2 ? speed : 0, way);
  };
  /** Whether he drove backwards in the frame before: after a crash the ride already rolls the other way. */
  let backed = false;
  onHappen(({ what, kind, much }) => {
    if (what !== "hurt" || kind !== "crash" || much < windows.rammed || !site.out()) return;
    const { x, y, z, face, ride } = site.pose(), way = backed ? face + Math.PI : face, to: Triple = [Math.cos(way), Math.sin(way), 0], own = site.body(ride), met = site.ray(new THREE.Vector3(x, z + RAMS, -y), new THREE.Vector3(to[0], 0, -to[1]), Math.abs(backed ? own.rear : own.front) + REACHES);
    if (met?.kind === "wall") glass.meets([met.x, met.y, met.z], to, windows.falls);
  });
  return {
    glass: glass.all,
    /** A toddler sneezes: what stands before it and is light enough falls over. Returns how much did. */
    blown: (from: { x: number; y: number }, look: number): number => {
      const stuff = site.things();
      if (!stuff || !site.out()) return 0;
      const all = blown(stuff.near(from.x, from.y, sneezes.far), from, look).flatMap((b) => { const rule = stuff.isDown(b.thing) ? null : ruleOf(b.thing.name, b.thing.x, b.thing.y); return rule && rule.holds <= sneezes.holds ? [{ ...b, rule }] : []; });
      for (const { thing, rule, speed, way } of all) fells(stuff, thing, rule, speed, way, true);
      happen("power", "sneeze", all.length);
      return all.length;
    },
    /** What a shot or a blow meets first, of all that stands in the streets. */
    struck: (from: Triple, way: Triple, reach: number): Struck | null => {
      const stuff = site.things(), met = stuff?.aimed(from, way, reach);
      if (!stuff || !met) return null;
      const { thing, far, normal, look } = met, at: Triple = [from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far], of = stuffOf(look) === "glass" && stuff.isBare(thing) ? "metal" : stuffOf(look), side = Math.atan2(way[1], way[0]);
      return { far, normal, stuff: of, on: { x: thing.x, y: thing.y, z: 0, dx: 1, dy: 0, gone: () => stuff.isDown(thing) }, strikes: (much) => {
        const rule = ruleOf(thing.name, thing.x, thing.y), t = uni.uT.value;
        if (!rule || much <= 0) return;
        if (of === "glass" || rule.sound === "glass") shatters(stuff, thing, at, side);
        const now = wears(rule, worn.get(thing), much, t);
        if (now.falls) fells(stuff, thing, rule, TIPS, side); else worn.set(thing, now);
      } };
    },
    /** The same for a wall: whether there is a window, and what is left of it. */
    pane: glass.meets,
    /** He takes something in his hand that can break things. */
    warms,
    /** Counts what fell and what was put up again, for whoever keeps a picture of the street. */
    mark: (): number => changed,
    fallen: (): readonly Fallen[] => fallen,
    step: (dt: number): void => {
      backed = site.pose().ahead < 0;
      const stuff = site.things(), t = uni.uT.value;
      if (!stuff) return;
      if (dt > 0) { if (site.pose().ride) warms(); drives(stuff, dt); }
      glass.step();
      bits.clears(windows.lies, (s) => !mended(Infinity, s.x - me.x, s.y - me.y, me.look));
      bits.step();
      for (const [thing, { t: at }] of worn) if (!stuff.isBare(thing) ? t - at > shots.rests : mended(t - at, thing.x - me.x, thing.y - me.y, me.look)) { worn.delete(thing); if (stuff.isBare(thing)) { stuff.glazes(thing); changed += 1; } }
      for (let k = fallen.length - 1; k >= 0; k -= 1) {
        const f = fallen[k], since = t - f.at, ends = rests(f.speed);
        if (!stuff.isDown(f.thing) || mended(since, f.thing.x - me.x, f.thing.y - me.y, me.look)) { returns(f); stuff.stands(f.thing, f.laid); if (stuff.isBare(f.thing)) stuff.glazes(f.thing); fallen.splice(k, 1); dims(); changed += 1; continue; }
        if (!f.loose) continue;
        const now = matrices(f, Math.min(since, ends));
        f.loose.forEach((mesh, n) => { if (mesh) { (mesh.instanceMatrix.array as Float32Array).set(now[n]); mesh.instanceMatrix.needsUpdate = true; } });
        if (since >= ends) { f.laid = stuff.lies(f.thing, f.parts, now); returns(f); changed += 1; }
      }
    },
  };
};
