import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { type Box, offBoxes, offPosts, type Post } from "../../base/core/body-collision.ts";
import { allowed, along, around, closed, longOf, pairs, room, type Team } from "../rides/gangline.ts";
import rows from "./dog-team.json" with { type: "json" };
import type { Wheels, Wish } from "./move.ts";

interface Position {
  x: number;
  y: number;
  lift: number;
}

interface Road {
  readonly eye: number | null;
  readonly boxes: Iterable<Box>;
  posts: (x: number, y: number, radius: number) => Iterable<Post>;
  surface: (x: number, y: number, z: number) => number;
  free: (x: number, y: number) => boolean;
}

const routeProbe = (road: Road, me: Position, trunks: Iterable<Post>, top: number) => () => {
  let level: number | null = null;
  return (a: number, b: number): boolean => {
    const z = road.surface(a, b, top),
      step = level === null ? 0 : Math.abs(z - level),
      body = { floor: z - me.lift, up: me.lift, high: rows.samplingHeight },
      [x, y] = offBoxes(road.boxes, ...offPosts(trunks, a, b, rows.postClearance, body), rows.boxClearance);
    level = z;
    return step < rows.maxStep && x === a && y === b && road.free(a, b);
  };
};

export const dogTeam = (me: Position, m: Pick<Motion, "face" | "bend" | "vx" | "vy">, road: Road) => {
  let line = 1;
  return {
    get line() {
      return line;
    },
    pulled: ({ team, brake }: Pick<Wheels, "team" | "brake">, wish: Pick<Wish, "go">, dt: number): number => {
      if (!team) return Infinity;
      const home = { x: me.x, y: me.y, face: m.face },
        half = longOf(team) / 2,
        middle = along(home, m.bend, half),
        trunks = road.posts(middle.x, middle.y, half + rows.searchMargin),
        top = (road.eye ?? 0) + me.lift + rows.samplingHeight,
        open = routeProbe(road, me, trunks, top),
        way = around(home, m.bend, team, open);
      m.bend += (way - m.bend) * (1 - Math.exp(-rows.bendEase * dt));
      const ahead = room(home, m.bend, team, Math.hypot(m.vx, m.vy), brake, open()),
        most = allowed(team, brake, ahead);
      line = closed(team, ahead);
      if (most < rows.minThrottlePace) wish.go = 0;
      return most;
    },
    train: (team: Team | undefined) =>
      team
        ? pairs({ x: me.x, y: me.y, face: m.face }, m.bend, team, line).map((b) => ({
            ...b,
            z: (road.eye ?? 0) + me.lift,
            v: Math.hypot(m.vx, m.vy),
          }))
        : [],
  };
};
