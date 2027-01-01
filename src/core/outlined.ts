import { type Hull, roundsOf } from "./outline.ts";
import type { Post, Topped } from "./room.ts";
import { type Line, nearestPoint } from "./solid.ts";
import settings from "./outline.json" with { type: "json" };

type Point = readonly [number, number];
export interface Outlined {
  x: number;
  y: number;
  turn: number;
  base: number;
  wide: number;
  deep: number;
  tall: number;
  reach: number;
  hulls: () => readonly Hull[] | null;
  live: () => boolean;
}
interface Core {
  x: number;
  y: number;
  r: number;
}
interface Ring {
  at: Float64Array;
  x: number;
  y: number;
  far: number;
  half: number;
  bottom: number;
  top: number;
  low: boolean;
  cores: readonly Core[];
}
const { body: BODY, grid: GRID, core: CORE, clear: CLEAR, sits: SITS, pinch: PINCH } = settings,
  TOUCH = 1e-6,
  NONE: readonly Ring[] = [],
  rings = new WeakMap<Outlined, readonly Ring[]>();

const met = { x: 0, y: 0, edge: 0, far: 0, inside: false };
const meets = ({ at }: Pick<Ring, "at">, x: number, y: number): typeof met => {
  let best = Infinity,
    within = at.length > 4;
  for (let k = 0; k < at.length; k += 2) {
    const n = k + 2 === at.length ? 0 : k + 2,
      dx = at[n] - at[k],
      dy = at[n + 1] - at[k + 1],
      ox = x - at[k],
      oy = y - at[k + 1],
      t = Math.max(0, Math.min(1, (ox * dx + oy * dy) / (dx * dx + dy * dy || 1))),
      far = (ox - dx * t) ** 2 + (oy - dy * t) ** 2;
    if (dx * oy - dy * ox < 0) within = false;
    if (far >= best) continue;
    best = far;
    met.x = at[k] + dx * t;
    met.y = at[k + 1] + dy * t;
    met.edge = k;
  }
  met.far = Math.sqrt(best);
  met.inside = within;
  return met;
};
const coresOf = (at: Float64Array): Pick<Ring, "half" | "cores"> => {
  const rounds = roundsOf(Array.from({ length: at.length / 2 }, (_, k): Point => [at[k * 2], at[k * 2 + 1]]));
  return {
    half: Math.min(CORE, rounds[0][2]),
    cores: rounds.flatMap(([x, y, r]) => {
      const { far, inside } = meets({ at }, x, y);
      return inside ? [{ x, y, r: Math.min(r, far) }] : [];
    }),
  };
};
const ringOf = ({ x, y, turn, base, wide, deep, tall }: Outlined, { ring, bottom, top }: Hull): Ring => {
  const at = new Float64Array(ring.length * 2),
    c = Math.cos(turn),
    s = Math.sin(turn);
  let west = Infinity,
    east = -Infinity,
    south = Infinity,
    north = -Infinity;
  ring.forEach(([out, side], k) => {
    const px = x + c * out * deep - s * side * wide,
      py = y + s * out * deep + c * side * wide;
    at[k * 2] = px;
    at[k * 2 + 1] = py;
    west = Math.min(west, px);
    east = Math.max(east, px);
    south = Math.min(south, py);
    north = Math.max(north, py);
  });
  return {
    at,
    x: (west + east) / 2,
    y: (south + north) / 2,
    far: Math.hypot(east - west, north - south) / 2,
    ...coresOf(at),
    bottom: base + bottom * tall,
    top: base + top * tall,
    low: top * tall < SITS,
  };
};
const ringsOf = (one: Outlined): readonly Ring[] => {
  const had = rings.get(one),
    hulls = had ? null : one.hulls();
  if (!hulls) return had ?? NONE;
  const made = hulls.map((hull) => ringOf(one, hull));
  rings.set(one, made);
  return made;
};
const beside = (ring: Ring, x: number, y: number, room: number): boolean =>
  Math.abs(ring.x - x) < ring.far + room && Math.abs(ring.y - y) < ring.far + room;
const free = (near: readonly Ring[], x: number, y: number): boolean =>
  near.every((ring) => {
    if (!beside(ring, x, y, BODY)) return true;
    const { far, inside } = meets(ring, x, y);
    return !inside && far >= BODY;
  });
const wayOut = (near: readonly Ring[], x: number, y: number): Point => {
  const ways = near.flatMap(({ at }) =>
    Array.from({ length: at.length / 2 }, (_, q): readonly [Point, number] => {
      const k = q * 2,
        n = (k + 2) % at.length,
        from: Point = [at[k], at[k + 1]],
        to: Point = [at[n], at[n + 1]],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        [px, py] = nearestPoint(from, to, x, y),
        spot: Point = [
          px + ((to[1] - from[1]) / long) * (BODY + CLEAR),
          py - ((to[0] - from[0]) / long) * (BODY + CLEAR),
        ];
      return [spot, Math.hypot(spot[0] - x, spot[1] - y)];
    }),
  );
  ways.sort((a, b) => a[1] - b[1]);
  return (ways.find(([spot]) => free(near, ...spot)) ?? ways[0])[0];
};
const sideOf = ({ at, half }: Ring, k: number): Line => {
  const n = (k + 2) % at.length,
    dx = at[n] - at[k],
    dy = at[n + 1] - at[k + 1],
    long = Math.hypot(dx, dy) || 1,
    ux = dx / long,
    uy = dy / long,
    short = Math.min(half, long / 2),
    ix = -uy * half,
    iy = ux * half;
  return {
    from: [at[k] + ux * short + ix, at[k + 1] + uy * short + iy],
    to: [at[n] - ux * short + ix, at[n + 1] - uy * short + iy],
  };
};
const pinched = (near: readonly Ring[], x: number, y: number): boolean =>
  near.filter((ring) => beside(ring, x, y, PINCH) && meets(ring, x, y).far < PINCH).length > 1;
const besides = (ring: Ring, { x: px, y: py, edge, far }: typeof met, x: number, y: number): Topped<Post> => {
  const back = far > TOUCH ? ring.half / far : 0;
  return {
    x: px - (x - px) * back,
    y: py - (y - py) * back,
    r: back ? ring.half : 0,
    low: ring.low,
    span: ring,
    line: sideOf(ring, edge),
    slides: true,
  };
};
const postsOf = (near: readonly Ring[], x: number, y: number, room: number): Topped<Post>[] => {
  const held: Topped<Post>[] = [],
    out: Topped<Post>[] = [],
    within: Topped<Post>[] = [],
    tight = pinched(near, x, y);
  let way: Point | null = null;
  for (const ring of near) {
    const now = { ...meets(ring, x, y) };
    for (const core of ring.cores)
      if (Math.hypot(core.x - x, core.y - y) < room + core.r) within.push({ ...core, low: ring.low, span: ring });
    if (now.inside || (tight && now.far < PINCH)) {
      way ??= wayOut(near, x, y);
      const long = Math.hypot(way[0] - x, way[1] - y) || 1,
        nx = (way[0] - x) / long,
        ny = (way[1] - y) / long;
      held.push({
        low: ring.low,
        span: ring,
        line: sideOf(ring, now.edge),
        slides: true,
        x: x - nx * CORE,
        y: y - ny * CORE,
        r: long + CORE - BODY,
      });
    } else if (now.far < room) out.push(besides(ring, now, x, y));
  }
  return [...held, ...out, ...within];
};
export const nearestIn = (one: Outlined, x: number, y: number): { x: number; y: number; r: number; far: number } => {
  let best = { x: one.x, y: one.y, r: 0, far: Infinity };
  for (const ring of ringsOf(one)) {
    const { x: px, y: py, far, inside } = meets(ring, x, y);
    if (inside) return { x, y, r: 0, far: 0 };
    if (far < best.far) best = { x: px, y: py, r: 0, far };
  }
  return best;
};
export const outlined = () => {
  const cells = new Map<number, Set<Outlined>>(),
    slot = (v: number): number => Math.floor(v / GRID);
  const over = (x: number, y: number, room: number): [key: number, cell: Set<Outlined>][] => {
    const out: [number, Set<Outlined>][] = [];
    for (let i = slot(x - room); i <= slot(x + room); i += 1)
      for (let j = slot(y - room); j <= slot(y + room); j += 1) {
        const key = (i + 32768) * 65536 + j + 32768,
          had = cells.get(key);
        if (had) out.push([key, had]);
      }
    return out;
  };
  const around = (x: number, y: number, room: number): Set<Outlined> => {
    const found = new Set<Outlined>();
    for (const [, cell] of over(x, y, room))
      for (const one of cell)
        if (Math.max(Math.abs(one.x - x), Math.abs(one.y - y)) < one.reach + room && one.live()) found.add(one);
    return found;
  };
  return {
    add: (one: Outlined): void => {
      for (let i = slot(one.x - one.reach); i <= slot(one.x + one.reach); i += 1)
        for (let j = slot(one.y - one.reach); j <= slot(one.y + one.reach); j += 1) {
          const key = (i + 32768) * 65536 + j + 32768,
            had = cells.get(key);
          if (had) had.add(one);
          else cells.set(key, new Set([one]));
        }
    },
    drop: (one: Outlined): void => {
      for (const [key, cell] of over(one.x, one.y, one.reach)) if (cell.delete(one) && !cell.size) cells.delete(key);
    },
    asks: (x: number, y: number, room: number): void => {
      for (const one of around(x, y, room)) ringsOf(one);
    },
    posts: (x: number, y: number, room: number): Topped<Post>[] => {
      const near: Ring[] = [];
      for (const one of around(x, y, room))
        for (const ring of ringsOf(one)) if (beside(ring, x, y, room)) near.push(ring);
      return near.length ? postsOf(near, x, y, room) : [];
    },
  };
};
