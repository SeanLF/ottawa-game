import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, RIDE } from "./collision-groups.ts";
import numbers from "./numbers.json" with { type: "json" };

export type Form = keyof typeof numbers.rides.forms;
export interface Hull {
  id: number;
  form: Form;
  front: number;
  rear: number;
  wide: number;
}
const RIDE_ROW = 7;
const own = numbers.rides,
  UP = 1e-9;
interface Ride {
  body: Rapier.RigidBody;
  from: number[];
  to: number[];
  speed: number;
  seen: number;
}
export const BED = "timber bed";
export const formOf = (kind: string): Form =>
  kind === BED ? "bed" : /bus|truck|plough|van|tram|blower|tractor/.test(kind) ? "flat" : "car";
export const corners = ({ form, front, rear, wide }: Hull): Float32Array[] =>
  own.forms[form].map((rows) => {
    const out: number[] = [];
    rows.forEach(([back, high, share, other = share]) => {
      const x = back < 0 ? rear - back : front - back;
      out.push(x, high, (other * wide) / -2, x, high, (share * wide) / 2);
    });
    return Float32Array.from(out);
  });
export const rides = (R: Engine, world: Rapier.World) => {
  const hulls = new Map<number, Hull>(),
    all = new Map<number, Ride>();
  let round = 0;
  const places = (r: Ride, k: number, first: boolean): void => {
    const at = {
        x: r.from[0] + (r.to[0] - r.from[0]) * k,
        y: r.from[1] + (r.to[1] - r.from[1]) * k,
        z: r.from[2] + (r.to[2] - r.from[2]) * k,
      },
      half = (r.from[3] + (((r.to[3] - r.from[3] + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k) / 2,
      turn = { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
    if (first) {
      r.body.setTranslation(at, false);
      r.body.setRotation(turn, false);
    } else {
      r.body.setNextKinematicTranslation(at);
      r.body.setNextKinematicRotation(turn);
    }
  };
  return {
    shape: (hull: Hull): void => {
      hulls.set(hull.id, hull);
    },
    moves: (list: ArrayLike<number>, dt: number): void => {
      round += 1;
      for (let o = 0; o + RIDE_ROW <= list.length; o += RIDE_ROW) {
        const id = list[o],
          to = [list[o + 1], list[o + 2], list[o + 3], list[o + 4]],
          vx = list[o + 5],
          vz = list[o + 6],
          hull = hulls.get(id);
        if (!hull) continue;
        let r = all.get(id);
        if (!r || Math.hypot(r.to[0] - to[0], r.to[2] - to[2]) > Math.hypot(vx, vz) * dt * 3 + 0.5) {
          if (r) world.removeRigidBody(r.body);
          const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
          for (const points of corners(hull)) {
            const shape = R.ColliderDesc.convexHull(points);
            if (shape)
              world.createCollider(
                shape.setFriction(own.grip).setRestitution(own.gives).setCollisionGroups(RIDE),
                body,
              );
          }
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
      for (const [id, r] of all)
        if (r.seen !== round) {
          world.removeRigidBody(r.body);
          all.delete(id);
          hulls.delete(id);
        }
    },
    frees: (points: readonly { at: { x: number; y: number; z: number } }[]): { x: number; z: number } => {
      const by = { x: 0, z: 0 };
      for (const [id, { from, to, speed }] of all) {
        const { front, rear, wide } = hulls.get(id)!,
          x = Math.cos(from[3]),
          z = -Math.sin(from[3]),
          back = (to[0] - from[0]) * x + (to[2] - from[2]) * z < 0;
        const inside = points
          .map(({ at }) => {
            const e = at.x - from[0],
              n = at.z - from[2];
            return [e * x + n * z, e * -z + n * x];
          })
          .filter(([l, w]) => l < front + own.gap && l > rear - own.gap && Math.abs(w) < wide / 2 + own.gap);
        if (!inside.length) continue;
        const nose = { x, z, need: Math.max(...inside.map(([l]) => front + own.gap - l)) },
          tail = { x: -x, z: -z, need: Math.max(...inside.map(([l]) => own.gap - rear + l)) };
        const ways =
            speed > 1
              ? [back ? tail : nose]
              : [
                  nose,
                  tail,
                  ...[1, -1].map((s) => ({
                    x: -z * s,
                    z: x * s,
                    need: Math.max(...inside.map(([, w]) => wide / 2 + own.gap - w * s)),
                  })),
                ],
          out = ways.reduce((one, two) => (two.need < one.need ? two : one));
        if (out.need < own.deep) {
          by.x += out.x * out.need;
          by.z += out.z * out.need;
        }
      }
      return by;
    },
    clears: (): void => {
      for (const r of all.values()) world.removeRigidBody(r.body);
      all.clear();
    },
    part: (k: number): void => {
      for (const r of all.values()) places(r, k, false);
    },
    fastest: (): number => {
      let most = 0;
      for (const r of all.values()) most = Math.max(most, r.speed);
      return most;
    },
    size: (): number => all.size,
  };
};
