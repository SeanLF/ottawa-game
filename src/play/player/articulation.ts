import { type Body, type Box, clearOf, type Edges, offBoxes } from "../../base/core/body-collision.ts";
import { follows, type Pose, rearOf } from "../../life/public-transport/articulation.ts";
import rows from "./articulation.json" with { type: "json" };

interface Road {
  walls: readonly (Edges | undefined)[];
  boxes: readonly Box[];
  body: Body;
  solid: (x: number, y: number) => boolean;
}

const overlap = ({ walls, boxes, body }: Road, x: number, y: number, radius: number): number => {
  const [a, b] = clearOf(walls, x, y, body, radius),
    [u, v] = offBoxes(boxes, x, y, radius);
  return Math.hypot(a - x, b - y, u - x, v - y);
};

export const articulatedAngle = (from: Pose, to: Pose, base: number, road: Road): number | null => {
  const angle = follows(from, to, base),
    tail = rearOf(to, angle),
    before = rearOf(from, base),
    radius = tail.wide / 2,
    { solid } = road;
  for (let d = tail.rear + radius; d <= tail.front; d += radius) {
    const x = tail.x + tail.dx * d,
      y = tail.y + tail.dy * d,
      shift = overlap(road, x, y, radius);
    if (!solid(x, y) && shift < rows.clearance) continue;
    const px = before.x + before.dx * d,
      py = before.y + before.dy * d,
      was = overlap(road, px, py, radius);
    if (solid(x, y) || shift > Math.max(rows.clearance, was)) return null;
  }
  return angle;
};
