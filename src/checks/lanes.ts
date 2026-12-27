import { type Edges, type Post, wallsNear } from "../core/room.ts";
import { met, over, STOREY } from "../player/storey.ts";

/** What the player asks the city at a place, as a list that a test or the page can fill. */
export interface City {
  ground: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  walls: (x: number, y: number) => Iterable<Edges | undefined>;
  posts: (x: number, y: number, room: number) => readonly Post[];
  foots: (x: number, y: number) => number | null;
  /** The height of the house of the map here, over the ground. */
  roof: (x: number, y: number) => number;
}
type Cause = "wall" | "post" | "house" | "step";
export interface Stop {
  cause: Cause;
  x: number;
  y: number;
  z: number;
  says: string;
}
/** Every 2 m, a car a little wider than the widest one he can take, the eyes as high as the player's, and what the player's `follow` still smooths. */
const EACH = 2,
  HALF = 1.05,
  EYES = 1.6,
  STEP = 0.5;
export const paced = (line: readonly number[], each = EACH): [number, number][] => {
  const out: [number, number][] = [];
  for (let k = 2; k < line.length; k += 2) {
    const n = Math.max(1, Math.ceil(Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]) / each));
    for (let q = k > 2 ? 1 : 0; q <= n; q += 1)
      out.push([line[k - 2] + ((line[k] - line[k - 2]) * q) / n, line[k - 1] + ((line[k + 1] - line[k - 1]) * q) / n]);
  }
  return out;
};
/** The road under a car that was at height `was`: a bridge when it is on it, and the street when it is below. */
const under = ({ ground, deck }: Pick<City, "ground" | "deck">, x: number, y: number, was: number): number | null => {
  const z = ground(x, y),
    d = deck(x, y);
  return d !== null && was > d - STOREY ? Math.max(z ?? d, d) : z;
};
const far = (x: number, y: number, ax: number, ay: number, bx: number, by: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
/** The height of the road at each crossing, as a car has it that comes there along the roads: a piece of road that begins in the middle of a bridge begins on it. */
export const heights = (
  city: Pick<City, "ground" | "deck">,
  ways: readonly { ends: readonly [number, number]; line: readonly number[] }[],
): Map<number, number> => {
  const known = new Map<number, number>(),
    run = (path: readonly [number, number][], from: number): number =>
      path.reduce((z, [x, y]) => under(city, x, y, z) ?? z, from);
  for (const { ends, line } of ways)
    for (const [k, [x, y]] of [
      [0, line.slice(0, 2)],
      [1, line.slice(-2)],
    ] as const) {
      const z = city.ground(x, y);
      if (z !== null && city.deck(x, y) === null) known.set(ends[k], z);
    }
  for (let more = true; more; ) {
    more = false;
    for (const {
      ends: [a, b],
      line,
    } of ways) {
      const path = paced(line),
        za = known.get(a),
        zb = known.get(b);
      if (za !== undefined && zb === undefined) {
        known.set(b, run(path, za));
        more = true;
      } else if (zb !== undefined && za === undefined) {
        known.set(a, run(path.toReversed(), zb));
        more = true;
      }
    }
  }
  return known;
};
/** Drives along a line from this height and names all that would stop a car there. Where the built city ends nothing is asked. */
export const driven = (city: City, line: readonly number[], from: number | null): Stop[] => {
  const out: Stop[] = [],
    near: number[] = [],
    path = paced(line);
  let z = from === null ? null : under(city, path[0][0], path[0][1], from);
  for (const [x, y] of path) {
    const now = z === null ? null : under(city, x, y, z),
      stop = (cause: Cause, says: string): void => {
        out.push({ cause, x, y, z: now ?? z ?? 0, says });
      };
    if (now === null || z === null) {
      z = city.deck(x, y) ?? city.ground(x, y);
      continue;
    }
    if (Math.abs(now - z) > STEP) stop("step", `${(now - z).toFixed(2)} m in ${EACH} m`);
    wallsNear(city.walls(x, y), x, y, now + EYES, near);
    for (let k = 0; k < near.length; k += 4)
      if (far(x, y, near[k], near[k + 1], near[k + 2], near[k + 3]) < HALF) {
        stop(
          "wall",
          near
            .slice(k, k + 4)
            .map((v) => v.toFixed(1))
            .join(" "),
        );
        break;
      }
    const post = city
      .posts(x, y, 3)
      .find((p) => Math.hypot(p.x - x, p.y - y) < p.r + HALF && met(now, p.z ?? city.foots(p.x, p.y)));
    if (post)
      stop(
        "post",
        `${post.skirt === undefined ? (post.fence ? "fence" : "post") : "tree"} r ${post.r.toFixed(2)} at ${post.x.toFixed(1)} ${post.y.toFixed(1)}`,
      );
    const roof = city.roof(x, y);
    if (roof > over(city.ground(x, y), city.deck(x, y), now, 0)) stop("house", `${roof.toFixed(1)} m high`);
    z = now;
  }
  return out;
};
