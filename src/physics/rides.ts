import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, RIDE } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };

export type Form = keyof typeof numbers.rides.forms;
/** What a ride looks like to those who hit it: its nose and its tail from its own middle, how wide it is, and whether it has a hood to roll over or a flat front. */
export interface Hull { id: number; form: Form; front: number; rear: number; wide: number }
/** One ride at one instant in the list that is sent: id, x, y, z, the way it faces as a turn about the vertical, and its speed east and south. */
export const RIDE_ROW = 7;
const own = numbers.rides, UP = 1e-9;
interface Ride { body: Rapier.RigidBody; from: number[]; to: number[]; speed: number; seen: number }
export const formOf = (kind: string): Form => (/bus|truck|plough|van|tram|blower|tractor/.test(kind) ? "flat" : "car");
/** The corners of its parts: each row is how far behind the nose (or, below zero, ahead of the tail), how high, and which share of the width. */
export const corners = ({ form, front, rear, wide }: Hull): Float32Array[] => own.forms[form].map((rows) => {
  const out: number[] = [];
  rows.forEach(([back, high, share]) => { const x = back < 0 ? rear - back : front - back; for (const s of [-1, 1]) out.push(x, high, (s * share * wide) / 2); });
  return Float32Array.from(out);
});
/** What drives and what stands parked: it moves as it is told to, and nobody who is hit moves it. */
export const rides = (R: Engine, world: Rapier.World) => {
  const hulls = new Map<number, Hull>(), all = new Map<number, Ride>();
  let round = 0;
  const places = (r: Ride, k: number, first: boolean): void => {
    const at = { x: r.from[0] + (r.to[0] - r.from[0]) * k, y: r.from[1] + (r.to[1] - r.from[1]) * k, z: r.from[2] + (r.to[2] - r.from[2]) * k }, half = (r.from[3] + (((r.to[3] - r.from[3] + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k) / 2, turn = { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
    if (first) { r.body.setTranslation(at, false); r.body.setRotation(turn, false); } else { r.body.setNextKinematicTranslation(at); r.body.setNextKinematicRotation(turn); }
  };
  return {
    shape: (hull: Hull): void => { hulls.set(hull.id, hull); },
    /** Where they all are at the end of this step. Who is not in the list any more is gone. */
    moves: (list: ArrayLike<number>, dt: number): void => {
      round += 1;
      for (let o = 0; o + RIDE_ROW <= list.length; o += RIDE_ROW) {
        const id = list[o], to = [list[o + 1], list[o + 2], list[o + 3], list[o + 4]], vx = list[o + 5], vz = list[o + 6], hull = hulls.get(id);
        if (!hull) continue;
        let r = all.get(id);
        if (!r || Math.hypot(r.to[0] - to[0], r.to[2] - to[2]) > Math.hypot(vx, vz) * dt * 3 + 0.5) {
          if (r) world.removeRigidBody(r.body);
          const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
          for (const points of corners(hull)) { const shape = R.ColliderDesc.convexHull(points); if (shape) world.createCollider(shape.setFriction(own.grip).setRestitution(own.gives).setCollisionGroups(RIDE), body); }
          r = { body, from: [], to: [to[0] - vx * dt, to[1], to[2] - vz * dt, to[3]], speed: 0, seen: 0 };
          r.from = r.to;
          places(r, 0, true);
          all.set(id, r);
        }
        r.from = r.to;
        r.to = to;
        r.speed = Math.hypot(to[0] - r.from[0], to[2] - r.from[2]) / Math.max(dt, UP);
        r.seen = round;
      }
      for (const [id, r] of all) if (r.seen !== round) { world.removeRigidBody(r.body); all.delete(id); hulls.delete(id); }
    },
    /** Nobody fell for a while, so nothing is known of where they were. */
    clears: (): void => { for (const r of all.values()) world.removeRigidBody(r.body); all.clear(); },
    part: (k: number): void => { for (const r of all.values()) places(r, k, false); },
    fastest: (): number => { let most = 0; for (const r of all.values()) most = Math.max(most, r.speed); return most; },
    size: (): number => all.size,
  };
};
