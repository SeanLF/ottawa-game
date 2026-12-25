import type * as THREE from "three";
import { me, uni } from "../core";
import type { Taken, Thing } from "../furniture/down";
import { nearestOf } from "../furniture/down";
import type { furniture } from "../furniture";
import { sounds } from "../games/sounds";
import { happen } from "../happens";
import { recorded } from "../sound/recorded";
import { type Body, under } from "../taking/ram";
import { weightOf } from "../weight";
import { lying, placed, rests } from "./fall";
import { hard, meets, mended, type Rule, ruleOf } from "./rule";

interface Pose { x: number; y: number; z: number; face: number; ahead: number; ride: string | null }
interface Site { things: () => Awaited<ReturnType<typeof furniture>> | null; pose: () => Pose; /** How big he is on this ride, and whether it has a body of steel. */ body: (ride: string | null) => Body & { steel: boolean }; level: (x: number, y: number) => number | null; out: () => boolean; rams: (keeps: number, into: number, side: number) => void; /** These posts of traffic lights are down. */ dims: (spots: readonly { x: number; y: number }[]) => void }
interface Fallen { thing: Thing; rule: Rule; speed: number; dx: number; dy: number; at: number; parts: Taken[]; loose: (THREE.InstancedMesh | null)[] | null; laid: ReturnType<Awaited<ReturnType<typeof furniture>>["lies"]> }
const SLOW = 0.02, STOREY = 1.3, BACK = -0.12, STOPS = 2, AGAIN = 0.5, EDGE = 0.7, SOUND = { metal: ["blow metal", "dent"], wood: ["axe wall", "dent"], glass: ["glass", "crash"] } as const;
/** What stands in the streets gives way to a ride that is heavy and fast enough, lies there, and stands again when he has been away. */
export const crashes = (site: Site) => {
  const fallen: Fallen[] = [], spare = new Map<string, THREE.InstancedMesh[]>(), { say, wants } = recorded(sounds());
  let changed = 0, bumped = -9;
  const lent = (stuff: NonNullable<ReturnType<Site["things"]>>, { shape, tone }: Taken): THREE.InstancedMesh | null => { const mesh = spare.get(shape)?.pop() ?? stuff.loose(shape, tone); if (mesh) { mesh.geometry.getAttribute("tone").array.set(tone); mesh.geometry.getAttribute("tone").needsUpdate = true; mesh.visible = true; } return mesh; };
  const returns = (f: Fallen): void => { f.loose?.forEach((mesh, k) => { if (!mesh) return; mesh.visible = false; const { shape } = f.parts[k], had = spare.get(shape); if (had) had.push(mesh); else spare.set(shape, [mesh]); }); f.loose = null; };
  const dims = (): void => { site.dims(fallen.filter(({ rule }) => rule.deed === "signal").map(({ thing }) => thing)); };
  const matrices = (f: Fallen, t: number): Float32Array[] => {
    const { thing: { x, y }, dx, dy, rule, speed } = f, z = site.level(x, y) ?? 0;
    return f.parts.map(({ place }, k) => { const now = lying(rule.does, speed, t, k), to = site.level(x + dx * now.slid, y + dy * now.slid) ?? z; return placed(place, [x, y, z], dx, dy, now, to - z); });
  };
  const fells = (stuff: NonNullable<ReturnType<Site["things"]>>, thing: Thing, rule: Rule, speed: number, way: number): void => {
    const parts = stuff.fells(thing);
    fallen.push({ thing, rule, speed, dx: Math.cos(way), dy: Math.sin(way), at: uni.uT.value, parts, loose: parts.map((p) => lent(stuff, p)), laid: [] });
    const much = Math.min(1, 0.35 + speed / 25);
    for (const [k, clip] of SOUND[rule.sound].entries()) say(clip, undefined, { much, after: k * 0.05 });
    happen("felled", rule.deed, rule.holds);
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
  return {
    /** Counts what fell and what was put up again, for whoever keeps a picture of the street. */
    mark: (): number => changed,
    fallen: (): readonly Fallen[] => fallen,
    step: (dt: number): void => {
      const stuff = site.things(), t = uni.uT.value;
      if (!stuff) return;
      if (dt > 0) { if (site.pose().ride) wants("blow metal", "dent", "glass", "crash", "axe wall"); drives(stuff, dt); }
      for (let k = fallen.length - 1; k >= 0; k -= 1) {
        const f = fallen[k], since = t - f.at, ends = rests(f.speed);
        if (!stuff.isDown(f.thing) || mended(since, f.thing.x - me.x, f.thing.y - me.y, me.look)) { returns(f); stuff.stands(f.thing, f.laid); fallen.splice(k, 1); dims(); changed += 1; continue; }
        if (!f.loose) continue;
        const now = matrices(f, Math.min(since, ends));
        f.loose.forEach((mesh, n) => { if (mesh) { (mesh.instanceMatrix.array as Float32Array).set(now[n]); mesh.instanceMatrix.needsUpdate = true; } });
        if (since >= ends) { f.laid = stuff.lies(f.thing, f.parts, now); returns(f); changed += 1; }
      }
    },
  };
};
