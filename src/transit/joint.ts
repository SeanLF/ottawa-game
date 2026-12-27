import { z } from "zod";
import kinds from "./kinds.json" with { type: "json" };
import raw from "./joint.json" with { type: "json" };

const positive = z.number().positive(),
  negative = z.number().negative();
const { max, rear, coach } = z
  .strictObject({
    max: positive.max(Math.PI / 2),
    rear: z.strictObject({ front: negative, rear: negative }),
    coach: z.strictObject({
      id: z.literal("bendy"),
      long: positive,
      wide: positive,
      tall: positive,
      front: positive,
      rear: negative,
      base: positive,
      paints: z.literal(false),
    }),
  })
  .parse(raw);
export const bendy = coach;
export const frontShift = coach.front - kinds.bendy.front;
export const hinge = frontShift - kinds.bendy.pivots[1][0];
const axle = kinds.bendy.pivots[1][1] - kinds.bendy.pivots[1][0];
export interface Pose {
  x: number;
  y: number;
  face: number;
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const pin = ({ x, y, face }: Pose) => ({ x: x + Math.cos(face) * hinge, y: y + Math.sin(face) * hinge });
export const jointLimit = (angle: number): number => Math.max(-max, Math.min(max, wrap(angle)));
export const follows = (from: Pose, to: Pose, angle: number): number => {
  const a = pin(from),
    b = pin(to),
    face = from.face + angle,
    dx = b.x - a.x,
    dy = b.y - a.y;
  const turn = (dy * Math.cos(face) - dx * Math.sin(face)) / axle;
  return jointLimit(face + turn - to.face);
};
export const rearOf = (front: Pose, joint: number) => {
  const face = front.face + joint;
  return { ...pin(front), ...rear, wide: coach.wide, tall: coach.tall, face, dx: Math.cos(face), dy: Math.sin(face) };
};
export const jointInk = (angle: number, brake = false, parked = false): number =>
  13.2 + jointLimit(angle) + (parked ? 6 : brake ? 3 : 0);
