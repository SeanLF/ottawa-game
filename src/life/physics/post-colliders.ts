import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, POST } from "./collision-groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { POST_ROW } from "./worker-messages.ts";

const { high, grip } = numbers.posts;
export const posts = (R: Engine, world: Rapier.World) => {
  const all = new Map<string, { body: Rapier.RigidBody; seen: number }>();
  let round = 0;
  return {
    all,
    stand: (list: ArrayLike<number>): void => {
      round += 1;
      for (let k = 0; k < list.length; k += POST_ROW) {
        const [x, y, z, r, half, turn] = Array.from({ length: POST_ROW }, (_, n) => list[k + n]),
          key = `${x.toFixed(2)},${z.toFixed(2)},${turn.toFixed(2)}`,
          had = all.get(key);
        if (had) {
          had.seen = round;
          continue;
        }
        const body = world.createRigidBody(
          R.RigidBodyDesc.fixed()
            .setTranslation(x, y + high / 2, z)
            .setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }),
        );
        world.createCollider(
          (half > 0 ? R.ColliderDesc.cuboid(half + r, high / 2, r) : R.ColliderDesc.cylinder(high / 2, r))
            .setFriction(grip)
            .setCollisionGroups(POST),
          body,
        );
        all.set(key, { body, seen: round });
      }
      for (const [key, { body, seen }] of all)
        if (seen !== round) {
          world.removeRigidBody(body);
          all.delete(key);
        }
    },
  };
};
