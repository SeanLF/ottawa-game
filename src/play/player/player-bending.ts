import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import type { Body } from "../../base/core/body-collision.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { articulatedAngle } from "./articulation.ts";
import { atCar } from "./contact.ts";
import type { Moment } from "./moment.ts";
import type { nearbyScene } from "./nearby.ts";
import type { playerCollisions } from "./player-collisions.ts";
import type { Ways } from "./player-surroundings.ts";

interface Needs {
  m: Motion;
  ways: Ways;
  nearby: ReturnType<typeof nearbyScene>["current"];
  frame: () => Body;
  hits: Pick<ReturnType<typeof playerCollisions>, "meets">;
}

export const playerBending = (needs: Needs) => {
  const { m, ways, nearby, frame, hits } = needs;
  const { solid } = ways.land;
  const bends = ({ articulated, from }: Moment): void => {
    if (articulated && from) {
      const angle = articulatedAngle(from, { x: me.x, y: me.y, face: m.face }, articulated.joint ?? 0, {
        walls: nearby.walls,
        boxes: nearby.boxes,
        body: frame(),
        solid,
      });
      if (angle !== null) articulated.joint = angle;
      else {
        const dx = from.x - me.x,
          dy = from.y - me.y;
        me.x = from.x;
        me.y = from.y;
        m.face = from.face;
        hits.meets((at) => atCar(dx, dy, at, "articulated bus"));
        m.vx = m.vy = 0;
      }
    }
  };
  return bends;
};
