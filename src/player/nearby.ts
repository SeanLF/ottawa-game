import { type Box, type Edges, type Post, postStops } from "../core/room.ts";
import { overlapsHeight } from "../core/solid.ts";
import type { Motion } from "./move.ts";
import rows from "./nearby.json" with { type: "json" };
import { met } from "./storey.ts";

interface Walls {
  shared: () => readonly (readonly number[])[];
  deckCount: () => number;
  past: () => boolean;
  rails: (past: boolean) => number[];
  street: (x: number, y: number, z: number) => (Edges | undefined)[];
  details: (x: number, y: number) => (Edges | undefined)[];
  outer: () => Edges | undefined;
}

interface Person {
  x: number;
  y: number;
  z?: number;
}

interface Bodies {
  posts: (x: number, y: number, reach: number) => Post[];
  foots: (x: number, y: number) => number | null;
  rides: () => Box[];
  people: () => Iterable<Person>;
  mounted: () => boolean;
}

interface Level {
  room: (Edges & { walk?: Edges }) | null;
  roofed: boolean;
  eye: number | null;
  hop: number;
  bodyHeight?: number;
}

interface Nearby {
  walls: (Edges | undefined)[];
  posts: Post[];
  boxes: Box[];
  people: Person[];
}

type Position = Pick<Person, "x" | "y"> & { lift: number };

const surroundingWalls = (
  walls: Walls,
  sides: Edges,
  at: Position,
  { room, roofed, eye }: Level,
): (Edges | undefined)[] => {
  if (room) return [room.walk ?? room];
  if (roofed) return [sides, walls.outer()];
  return [...walls.street(at.x, at.y, (eye ?? 0) + at.lift), sides, ...walls.details(at.x, at.y), walls.outer()];
};

export const nearbyScene = (walls: Walls, bodies: Bodies) => {
  const sides: Edges = {},
    current: Nearby = { walls: [], posts: [], boxes: [], people: [] };
  let counted = 0;
  const gather = (at: Position, m: Pick<Motion, "vx" | "vy">, level: Level, dt: number): Readonly<Nearby> => {
    const walled = walls.shared();
    let total = 0;
    for (const edges of walled) total += edges.length;
    const now = (walls.deckCount() + total) * (walls.past() ? -1 : 1);
    if (counted !== now) {
      counted = now;
      sides.edges = Float32Array.from([...walls.rails(walls.past()), ...walled.flat()]);
    }
    current.walls = surroundingWalls(walls, sides, at, level);
    const { room, eye, hop } = level,
      his = eye === null ? null : eye + at.lift,
      here = (p: { z?: number }): boolean => met(his, p.z);
    current.posts = room
      ? []
      : bodies.posts(at.x, at.y, rows.postReach + Math.hypot(m.vx, m.vy) * dt).filter((p) => {
          const sameLevel =
            (p.span !== undefined && his !== null) ||
            (at.lift <= rows.postLift && met(his, p.z ?? bodies.foots(p.x, p.y)));
          return sameLevel && postStops(p, at.lift + hop, his === null ? null : his + hop, level.bodyHeight ?? 0);
        });
    current.boxes = room
      ? []
      : bodies.rides().filter((box) => {
          if (box.span && his !== null) return overlapsHeight(box.span, his + hop, his + hop + (level.bodyHeight ?? 0));
          return at.lift <= rows.boxLift && here(box);
        });
    current.people = bodies.mounted() ? [...bodies.people()].filter(here) : [];
    return current;
  };
  return { current, gather };
};
