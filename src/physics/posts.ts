import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, POST } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };

const POST_ROW = 4;
const { high, grip } = numbers.posts;
export const posts = (R: Engine, world: Rapier.World) => {
  const all = new Map<string, { body: Rapier.RigidBody; seen: number }>();
  let round = 0;
  return {
    all,
    stand: (list: ArrayLike<number>): void => {
      round += 1;
      for (let k = 0; k < list.length; k += POST_ROW) {
        const [x, y, z, r] = [list[k], list[k + 1], list[k + 2], list[k + 3]],
          key = `${x.toFixed(2)},${z.toFixed(2)}`,
          had = all.get(key);
        if (had) {
          had.seen = round;
          continue;
        }
        const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y + high / 2, z));
        world.createCollider(
          R.ColliderDesc.cylinder(high / 2, r)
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
