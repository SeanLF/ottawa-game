import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import {
  type Box,
  boxStops,
  type Edges,
  type Post,
  postStops,
  type Standing,
  type Topped,
} from "../../base/core/body-collision.ts";
import { met } from "./bridge-levels.ts";
import rows from "./nearby.json" with { type: "json" };

interface Walls {
  shared: () => readonly (readonly number[])[];
  deckCount: () => number;
  past: () => boolean;
  rails: (past: boolean) => number[] | Float32Array;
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
  posts: (x: number, y: number, reach: number) => Topped<Post>[];
  foots: (x: number, y: number) => number | null;
  rides: () => Standing<Box>[];
  people: () => Iterable<Person>;
  mounted: () => boolean;
}

interface Level {
  room: (Edges & { walk?: Edges }) | null;
  roofed: boolean;
  eye: number | null;
  hop: number;
  bodyHeight: number;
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

const sharedEdges = (walls: Walls, sides: Edges): (() => void) => {
  let counted = 0,
    along: readonly number[] | Float32Array = [],
    laid = Number.NaN;
  return () => {
    const walled = walls.shared(),
      past = walls.past(),
      decks = walls.deckCount();
    let total = 0;
    for (const edges of walled) total += edges.length;
    const now = (decks + total) * (past ? -1 : 1),
      under = past ? -1 - decks : decks;
    if (laid !== under) {
      laid = under;
      along = walls.rails(past);
    }
    if (counted === now) return;
    counted = now;
    sides.edges = Float32Array.from([...along, ...walled.flat()]);
  };
};

export const nearbyScene = (walls: Walls, bodies: Bodies) => {
  const sides: Edges = {},
    current: Nearby = { walls: [], posts: [], boxes: [], people: [] };
  const joined = sharedEdges(walls, sides);
  const gather = (at: Position, m: Pick<Motion, "vx" | "vy">, level: Level, dt: number): Readonly<Nearby> => {
    joined();
    current.walls = surroundingWalls(walls, sides, at, level);
    const { room, eye, hop } = level,
      his = eye === null ? null : eye + at.lift,
      stance = { floor: eye, up: at.lift + hop, high: level.bodyHeight },
      here = (p: { z?: number }): boolean => met(his, p.z);
    current.posts = room
      ? []
      : bodies.posts(at.x, at.y, rows.postReach + Math.hypot(m.vx, m.vy) * dt).filter((p) => {
          const sameLevel = (p.span !== undefined && his !== null) || met(his, p.z ?? bodies.foots(p.x, p.y));
          return sameLevel && postStops(p, stance);
        });
    current.boxes = room ? [] : bodies.rides().filter((box) => boxStops(box, stance));
    current.people = bodies.mounted() ? [...bodies.people()].filter(here) : [];
    return current;
  };
  return { current, gather };
};
