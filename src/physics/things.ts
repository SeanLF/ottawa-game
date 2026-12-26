import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, THING } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };

type Three = readonly [number, number, number];
/** One stiff piece of a thing as it stands: its middle from the middle of the thing, half its size, its turn as four numbers, and its share of the weight. */
export type Box = readonly [x: number, y: number, z: number, wide: number, high: number, deep: number, a: number, b: number, c: number, w: number, share: number];
/** Something that is knocked over or thrown, in scene metres. `at` is its middle, `hit` the spot that the blow meets, and `speed` how fast the blow makes it. */
export interface Thrown { at: Three; boxes: readonly Box[]; kilos: number; speed: Three; hit: Three }
const own = numbers.things;
interface Body { body: Rapier.RigidBody; age: number; calm: number; lies: boolean; /** The last ground that is known under it, and how near its middle can come to that. */ ground: number; least: number }
type Point = { at: { x: number; y: number; z: number } };
/** The corners of its boxes that a ride can meet, and the lowest of all. */
const feet = ({ at, boxes }: Thrown): { low: number; points: Point[] } => {
  const all = boxes.flatMap(([x, y, z, wide, high, deep, a, b, c, w]) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k): Point => { const p = i * wide, q = j * high, r = k * deep, e = 2 * (b * r - c * q), f = 2 * (c * p - a * r), g = 2 * (a * q - b * p); return { at: { x: at[0] + x + p + w * e + b * g - c * f, y: at[1] + y + q + w * f + c * e - a * g, z: at[2] + z + r + w * g + a * f - b * e } }; })))), low = Math.min(...all.map((p) => p.at.y));
  return { low, points: all.filter((p) => p.at.y < low + own.meets) };
};
/** What stands in the streets, once it has been hit. */
export const things = (R: Engine, world: Rapier.World, floor: (x: number, z: number) => number | null) => {
  const all = new Map<number, Body>(), fresh = new Map<number, Point[]>(), awake = (): Body[] => [...all.values()].filter((b) => !b.lies);
  const drop = (slot: number): void => { const had = all.get(slot); if (had) { world.removeRigidBody(had.body); all.delete(slot); fresh.delete(slot); } };
  return {
    all, drop,
    alive: (): number => awake().length,
    /** Once, before its first step: out of whatever is already in it. */
    shifts: (frees: (points: readonly Point[]) => { x: number; z: number }): void => { for (const [slot, points] of fresh) { const by = frees(points), { body } = all.get(slot)!, p = body.translation(); if (by.x || by.z) body.setTranslation({ x: p.x + by.x, y: p.y, z: p.z + by.z }, true); } fresh.clear(); },
    begin: (slot: number, thing: Thrown): void => {
      drop(slot);
      const { at, boxes, kilos, speed, hit } = thing, { low, points } = feet(thing), body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...at).setLinearDamping(own.slows).setAngularDamping(own.turns).setCcdEnabled(true)), whole = boxes.reduce((sum, b) => sum + b[10], 0);
      for (const [x, y, z, wide, high, deep, a, b, c, w, share] of boxes) world.createCollider(R.ColliderDesc.cuboid(Math.max(own.least, wide), Math.max(own.least, high), Math.max(own.least, deep)).setTranslation(x, y, z).setRotation({ x: a, y: b, z: c, w }).setMass((kilos * share) / whole).setFriction(own.grip).setRestitution(own.bounce).setCollisionGroups(THING), body);
      body.applyImpulseAtPoint({ x: speed[0] * kilos, y: speed[1] * kilos, z: speed[2] * kilos }, { x: hit[0], y: hit[1], z: hit[2] }, true);
      all.set(slot, { body, age: 0, calm: 0, lies: false, ground: low, least: Math.max(own.least, Math.min(...boxes.map((b) => Math.min(b[3], b[4], b[5])))) });
      fresh.set(slot, points);
    },
    fastest: (): number => { let most = 0; for (const { body, lies } of all.values()) if (!lies) { const { x, y, z } = body.linvel(); most = Math.max(most, Math.hypot(x, y, z)); } return most; },
    /** After each small step: who is quiet for a while lies, and nothing goes under the street. */
    after: (dt: number): void => {
      for (const b of all.values()) {
        if (b.lies) continue;
        const v = b.body.linvel(), w = b.body.angvel(), p = b.body.translation(), known = floor(p.x, p.z);
        b.age += dt;
        b.calm = Math.hypot(v.x, v.y, v.z) < own.calm && Math.hypot(w.x, w.y, w.z) < own.spins ? b.calm + dt : 0;
        b.ground = known ?? b.ground;
        if (p.y < b.ground + (known === null ? b.least : -own.deep)) { b.body.setTranslation({ x: p.x, y: b.ground + (known === null ? b.least : own.deep), z: p.z }, true); b.body.setLinvel({ x: v.x * (known === null ? 1 : 0.4), y: 0, z: v.z * (known === null ? 1 : 0.4) }, true); }
        b.lies = b.calm > own.rests || b.age > own.most;
      }
    },
    write: (out: Float32Array, at: number, row: number): void => { for (const [slot, { body, lies }] of all) { const { x, y, z } = body.translation(), q = body.rotation(); out.set([lies ? 2 : 1, x, y, z, q.x, q.y, q.z, q.w], at + slot * row); } },
    /** What lies has been told once and is drawn by the street again. */
    clears: (): void => { for (const [slot, { lies }] of [...all]) if (lies) drop(slot); },
  };
};
