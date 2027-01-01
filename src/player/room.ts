import { type Body, bodyAt, clearOf, type Edges, farFromWalls, rideAt, STRIDE, wallsNear } from "../core/room.ts";

const ROOM = 0.5,
  SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
export const passes = (
  wall: (x: number, y: number) => boolean,
  x: number,
  y: number,
  a: number,
  b: number,
): boolean => {
  if (wall(x, y)) return true;
  if (wall(a, b)) return false;
  for (const [i, j] of SIDES)
    if (wall(a + i * ROOM, b + j * ROOM) && ((a - x) * i + (b - y) * j > 0 || !wall(x + i * ROOM, y + j * ROOM)))
      return false;
  return true;
};

interface Stands {
  eye: number;
  roof: number;
  lift: number;
  hop: number;
  high: number;
  climb?: number;
  rides?: boolean;
}
export const stature = ({ eye, roof, lift, hop, high, climb = 0, rides = false }: Stands): Body =>
  (rides ? rideAt : bodyAt)(eye + roof + climb, lift - roof + hop, high - climb, roof ? STRIDE.roof : STRIDE.ground);

const WIDE = 0.7,
  SLIM = 0.42;
export const NOSE = 0.35;
type Walls = Iterable<Edges | undefined>;
interface At {
  x: number;
  y: number;
}
export const heldOff = (walls: Walls, { x, y }: At, body: Body, close: boolean): [number, number] => {
  const wide = close ? null : clearOf(walls, x, y, body, WIDE);
  return wide && farFromWalls(wallsNear(walls, ...wide, body), ...wide) > WIDE - 0.02
    ? wide
    : clearOf(walls, x, y, body, SLIM);
};
export const noseOff = (walls: Walls, { x, y }: At, body: Body, face: number, long: number): [number, number] => {
  const nose = Math.max(0, long - NOSE),
    nx = x + Math.cos(face) * nose,
    ny = y + Math.sin(face) * nose,
    [cx, cy] = clearOf(walls, nx, ny, body, NOSE);
  return [x + cx - nx, y + cy - ny];
};
