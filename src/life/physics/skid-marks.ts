import type * as Rapier from "@dimforge/rapier3d-compat";
import type { Level } from "./buoyancy.ts";
import { type Engine, RIDE, SKID } from "./collision-groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { corners, type Hull } from "./vehicle-bodies.ts";

export interface Skid {
  hull: Omit<Hull, "id">;
  at: readonly [number, number, number];
  turn: number;
  kilos: number;
  speed: readonly [number, number];
  spin: number;
}
export interface Kick {
  vx: number;
  vz: number;
  spin: number;
}
const own = numbers.wheels,
  AXLE = 0.62,
  G = numbers.world.gravity,
  TALL = 4,
  EDGE = 0.25,
  BESIDE = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
interface Sliding {
  body: Rapier.RigidBody;
  hull: Skid["hull"];
  kilos: number;
  axles: readonly number[];
  ground: number;
  age: number;
  calm: number;
  lies: boolean;
}
const held = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
export const skids = (
  R: Engine,
  world: Rapier.World,
  floor: (x: number, z: number) => number | null,
  water: Level = () => null,
) => {
  const all = new Map<number, Sliding>();
  const drop = (slot: number): void => {
    const had = all.get(slot);
    if (had) {
      world.removeRigidBody(had.body);
      all.delete(slot);
    }
  };
  return {
    all,
    drop,
    alive: (): number => {
      let n = 0;
      for (const s of all.values()) if (!s.lies) n += 1;
      return n;
    },
    begin: (slot: number, { hull, at, turn, kilos, speed, spin }: Skid): void => {
      drop(slot);
      const body = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(...at)
            .setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) })
            .setGravityScale(0)
            .enabledTranslations(true, false, true)
            .enabledRotations(false, true, false)
            .setCcdEnabled(true),
        ),
        parts = corners({ ...hull, id: 0 });
      world.createCollider(
        R.ColliderDesc.cuboid((hull.front - hull.rear) / 2, TALL, hull.wide / 2)
          .setTranslation((hull.front + hull.rear) / 2, 0, 0)
          .setMass(kilos)
          .setFriction(numbers.rides.grip)
          .setRestitution(numbers.clash.bounces)
          .setCollisionGroups(SKID),
        body,
      );
      for (const points of parts) {
        const shape = R.ColliderDesc.convexHull(points);
        if (shape)
          world.createCollider(shape.setMass(0).setFriction(numbers.rides.grip).setCollisionGroups(RIDE), body);
      }
      body.setLinvel({ x: speed[0], y: 0, z: speed[1] }, true);
      body.setAngvel({ x: 0, y: spin, z: 0 }, true);
      all.set(slot, {
        body,
        hull,
        kilos,
        axles: [hull.front * AXLE, hull.rear * AXLE],
        ground: at[1],
        age: 0,
        calm: 0,
        lies: false,
      });
    },
    kick: (slot: number, { vx, vz, spin }: Kick): void => {
      const s = all.get(slot);
      if (!s) return;
      const v = s.body.linvel(),
        w = s.body.angvel();
      s.body.setLinvel({ x: v.x + vx, y: 0, z: v.z + vz }, true);
      s.body.setAngvel({ x: 0, y: w.y + spin, z: 0 }, true);
      s.calm = 0;
    },
    fastest: (): number => {
      let most = 0;
      for (const { body, lies } of all.values())
        if (!lies) {
          const { x, z } = body.linvel();
          most = Math.max(most, Math.hypot(x, z));
        }
      return most;
    },
    before: (dt: number): void => {
      for (const { body, kilos, axles, lies } of all.values()) {
        if (lies) continue;
        const { y, w } = body.rotation(),
          turn = 2 * Math.atan2(y, w),
          ax = Math.cos(turn),
          az = -Math.sin(turn),
          p = body.translation(),
          v = body.linvel(),
          spin = body.angvel().y,
          share = kilos / axles.length,
          most = G * dt * share;
        for (const d of axles) {
          const rx = ax * d,
            rz = az * d,
            px = v.x + spin * rz,
            pz = v.z - spin * rx,
            on = px * ax + pz * az,
            off = -px * az + pz * ax,
            brakes = -held(on * share, own.brakes * most),
            grips = -held(off * share * 0.8, own.side * most);
          body.applyImpulseAtPoint(
            { x: ax * brakes - az * grips, y: 0, z: az * brakes + ax * grips },
            { x: p.x + rx, y: p.y, z: p.z + rz },
            true,
          );
        }
      }
    },
    over: (): [number, Sliding][] =>
      [...all].filter(([, { body, lies, ground }]) => {
        const { x, z } = body.translation();
        return (
          !lies &&
          (water(x, z) !== null ||
            (ground - (floor(x, z) ?? ground) > EDGE && BESIDE.some(([i, j]) => water(x + i, z + j) !== null)))
        );
      }),
    after: (dt: number): void => {
      for (const s of all.values()) {
        if (s.lies) continue;
        const p = s.body.translation(),
          v = s.body.linvel(),
          quiet = Math.hypot(v.x, v.z) < own.calm && Math.abs(s.body.angvel().y) < own.spins;
        s.ground = floor(p.x, p.z) ?? s.ground;
        s.body.setTranslation({ x: p.x, y: s.ground, z: p.z }, false);
        s.age += dt;
        s.calm = quiet ? s.calm + dt : 0;
        s.lies = s.calm > own.rests || s.age > numbers.things.most;
      }
    },
    write: (out: Float32Array, at: number, row: number): void => {
      for (const [slot, { body, lies }] of all) {
        const { x, y, z } = body.translation(),
          q = body.rotation(),
          v = body.linvel();
        out.set([lies ? 2 : 1, x, y, z, q.x, q.y, q.z, q.w, v.x, v.z], at + slot * row);
      }
    },
    clears: (): void => {
      for (const [slot, { lies }] of [...all]) if (lies) drop(slot);
    },
  };
};
