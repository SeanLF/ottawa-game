import {
  type Body,
  bodyAt,
  clearOf,
  type Edges,
  farFromWalls,
  offPosts,
  type Post,
  rideAt,
  STRIDE,
  type Stance,
  wallsNear,
} from "../../base/core/body-collision.ts";
import { cored, resolved, type Stood } from "../../base/core/outline-collision.ts";
import rows from "./indoors.json" with { type: "json" };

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

export interface Room extends Edges {
  walk?: Edges;
  ground: (x: number, y: number, z: number) => number | null;
  posts: (x: number, y: number, z: number) => readonly (Post & Pick<Partial<Stood>, "outline">)[];
}
export const standsIn = (room: Room, x: number, y: number, z: number, reach = rows.reach): readonly Post[] => {
  const walls: number[] = [];
  return resolved(room.posts(x, y, z), x, y, reach, {
    wide: rows.wide,
    exit: rows.sideways,
    pinch: rows.sideways,
    sideways: rows.sideways,
    clear: (a, b) =>
      room.ground(a, b, z) !== null &&
      farFromWalls(wallsNear([room.walk ?? room], a, b, bodyAt(z, 0, rows.head), walls), a, b) > rows.wall,
  });
};
export const offStands = (
  room: Room,
  [x, y]: readonly [number, number],
  pushed: At,
  body: Stance & { floor: number },
): [number, number] => {
  const on = (a: number, b: number): boolean => room.ground(a, b, body.floor) !== null,
    out = offPosts(standsIn(room, pushed.x, pushed.y, body.floor), pushed.x, pushed.y, rows.wide, body);
  return body.up > 0 || on(...out) || !on(x, y) ? out : [x, y];
};
export const hides = (room: Room | null, outside: readonly Post[], { x, y }: At, z: number): readonly Post[] =>
  room
    ? cored(
        room.posts(x, y, z).filter(({ outline }) => outline),
        x,
        y,
      ).filter(({ r }) => r > rows.bulk)
    : outside;
