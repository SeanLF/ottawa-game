import sizes from "./doors.json" with { type: "json" };
import { type Door, type Plan, type Point, riseOf, type Segment } from "./plan.ts";

export interface Lane {
  door: Door;
  high: number;
  walled: boolean;
  hold: (x: number, y: number) => Point;
  floor: (x: number, y: number) => number;
}
export const outOf = (d: Door, x: number, y: number): number => (x - d.at[0]) * d.out[0] + (y - d.at[1]) * d.out[1];
export const sideOf = (d: Door, x: number, y: number): number => (x - d.at[0]) * d.out[1] - (y - d.at[1]) * d.out[0];
export const inFront = (d: Door, x: number, y: number): boolean => {
  const out = outOf(d, x, y),
    side = Math.abs(sideOf(d, x, y));
  return (
    out >= 0 && out <= FRONT && (side <= d.half + WIDE || (out <= stopOf(d) && side <= d.half + sizes.body + 1e-3))
  );
};
export const facing = (d: Door, x: number, y: number): boolean => {
  const out = outOf(d, x, y);
  return out >= 0 && out <= FRONT && Math.abs(sideOf(d, x, y)) <= openOf(d) - sizes.body;
};
export const spotOf = (d: Door, side: number, out: number): Point => [
  d.at[0] + d.out[1] * side + d.out[0] * out,
  d.at[1] - d.out[0] * side + d.out[1] * out,
];
export const frontOf = (d: Door): number => d.thick ?? sizes.front;
export const openOf = (d: Door): number => d.open ?? sizes.open;
const stopOf = (d: Door): number => frontOf(d) + (d.open === undefined ? GUIDES * Math.max(0, d.half - sizes.open) : 0);
const under = (bends: readonly (readonly [number, number])[], far: number): number => {
  let [x, z] = [0, 0];
  for (const [a, b] of bends) {
    if (far < a) return z + ((b - z) * (far - x)) / (a - x);
    [x, z] = [a, b];
  }
  return z;
};
const FRONT = 5,
  BEFORE = 0.7,
  WIDE = 0.4,
  LEVEL = 0.2,
  STAIRS = 1,
  SHOULDER = 0.2,
  STEPPED = 1.5,
  FUNNEL = 1.5,
  GUIDES = 0.47,
  KEEP = 0.34;
const apart = (walls: readonly Segment[], x: number, y: number): Point => {
  for (const [ax, ay, bx, by] of walls) {
    const dx = bx - ax,
      dy = by - ay,
      u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
      px = x - ax - dx * u,
      py = y - ay - dy * u,
      far = Math.hypot(px, py);
    if (far < KEEP && far > 1e-6) {
      x += (px / far) * (KEEP - far);
      y += (py / far) * (KEEP - far);
    }
  }
  return [x, y];
};
const over = (floors: NonNullable<NonNullable<Door["porch"]>["floors"]>, x: number, y: number): number | null => {
  const f = floors.find(({ box: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  return f ? riseOf(f, x, y) : null;
};

export const lanes = (plan: Plan) => {
  const floorOf = (level: number): number => plan.stories.find((s) => s.level === level)?.floor ?? 0,
    spot: Point = [0, 0];
  const all: Lane[] = plan.doors.map((door) => {
    const inner = floorOf(door.level),
      rise = inner - door.street,
      walled = Math.abs(rise) >= LEVEL,
      most = openOf(door) - sizes.body,
      { porch } = door,
      room = (out: number): number =>
        porch && out > frontOf(door) ? Math.min(porch.half, most + (out - frontOf(door)) * FUNNEL) : most;
    return {
      door,
      walled,
      high: door.high ?? sizes.high + (rise > STAIRS ? rise : 0),
      hold: (x, y) => {
        const out = outOf(door, x, y),
          side = sideOf(door, x, y);
        if (porch?.walls && out > frontOf(door)) {
          const [a, b] = apart(porch.walls, -side, frontOf(door) - out),
            [p, q] = spotOf(door, -a, frontOf(door) - b);
          spot[0] = p;
          spot[1] = q;
          return spot;
        }
        const held = walled || out > -SHOULDER ? Math.max(-room(out), Math.min(room(out), side)) : side;
        spot[0] = x + door.out[1] * (held - side);
        spot[1] = y - door.out[0] * (held - side);
        return spot;
      },
      floor: (x, y) => {
        const out = outOf(door, x, y);
        if (porch?.floors && out > frontOf(door))
          return (
            door.street + (over(porch.floors, -sideOf(door, x, y), frontOf(door) - out) ?? porch.foot - door.street)
          );
        return porch && out > frontOf(door)
          ? door.street + under([...(porch.bends ?? []), [porch.deep, porch.foot - door.street]], out - frontOf(door))
          : door.street + rise * Math.max(0, Math.min(1, -out / door.run));
      },
    };
  });
  const lane = (x: number, y: number, z: number): Lane | null => {
    for (const l of all) {
      const { door } = l,
        { porch } = door,
        far = 9 + (porch?.deep ?? 0);
      if (Math.abs(x - door.at[0]) > far || Math.abs(y - door.at[1]) > far) continue;
      const out = outOf(door, x, y);
      if (
        out > frontOf(door) + (porch?.deep ?? sizes.reach) ||
        out < -door.run ||
        Math.abs(sideOf(door, x, y)) > (porch && out > frontOf(door) ? porch.half : openOf(door)) ||
        Math.abs(l.floor(x, y) - z) > STEPPED
      )
        continue;
      return l;
    }
    return null;
  };
  const within = (x: number, y: number, z: number): number | null | undefined => {
    const l = lane(x, y, z);
    return l ? (outOf(l.door, x, y) < frontOf(l.door) ? l.door.level : null) : undefined;
  };
  const porch = (x: number, y: number): Lane | null =>
    all.find(
      ({ door }) =>
        Math.abs(sideOf(door, x, y)) < (door.porch?.half ?? door.half) &&
        outOf(door, x, y) > -frontOf(door) - 0.35 &&
        outOf(door, x, y) < frontOf(door) + 0.35 + (door.porch?.deep ?? 0),
    ) ?? null;
  const through = (
    from: readonly [number, number, number],
    way: readonly [number, number, number],
  ): { lane: Lane; t: number } | null => {
    for (const l of all) {
      const { door } = l,
        pace = way[0] * door.out[0] + way[1] * door.out[1],
        t = (frontOf(door) - outOf(door, from[0], from[1])) / pace;
      if (!(t > 0) || Math.abs(sideOf(door, from[0] + way[0] * t, from[1] + way[1] * t)) > door.half) continue;
      const z = from[2] + way[2] * t;
      if (z > door.street && z < door.street + l.high) return { lane: l, t };
    }
    return null;
  };
  const inner: Segment[] = all.flatMap(({ door, walled }) =>
    [-1, 1].flatMap((s): Segment[] => {
      const open = openOf(door),
        wall: Segment[] = door.half > open ? [[...spotOf(door, s * open, 0), ...spotOf(door, s * door.half, 0)]] : [];
      return walled ? [...wall, [...spotOf(door, s * open, 0), ...spotOf(door, s * open, -door.run)]] : wall;
    }),
  );
  const outer = new Float32Array(
    all
      .filter(({ door }) => !door.porch)
      .flatMap(({ door, high }) =>
        [-1, 1].flatMap((s) =>
          [
            [...spotOf(door, s * openOf(door), frontOf(door)), ...spotOf(door, s * door.half, stopOf(door))],
            [...spotOf(door, s * door.half, stopOf(door)), ...spotOf(door, s * door.half, 0)],
          ].flatMap((seg) => [...seg, 0.3, high, door.street, 0]),
        ),
      ),
  );
  return { all, lane, within, porch, through, inner, outer };
};
export type Lanes = ReturnType<typeof lanes>;
export const beneath = (
  w: Segment,
  top: number,
  stairs: readonly Door[],
  thick = 0.2,
): { seg: Segment; top: number }[] => {
  let pieces = [{ seg: w, top }];
  for (const d of stairs)
    pieces = pieces.flatMap((p) => {
      const [ax, ay, bx, by] = p.seg,
        at = (u: number): Point => [ax + (bx - ax) * u, ay + (by - ay) * u],
        clip = (a: number, b: number, low: number, high: number): Point => {
          const step = b - a;
          if (Math.abs(step) < 1e-9) return a >= low && a <= high ? [0, 1] : [1, 0];
          const s = (low - a) / step,
            t = (high - a) / step;
          return [Math.min(s, t), Math.max(s, t)];
        };
      const [s0, s1] = clip(sideOf(d, ax, ay), sideOf(d, bx, by), -sizes.open, sizes.open),
        [o0, o1] = clip(outOf(d, ax, ay), outOf(d, bx, by), -d.run, frontOf(d)),
        from = Math.max(0, s0, o0),
        to = Math.min(1, s1, o1);
      if (to - from < 1e-6 || d.street - thick >= p.top) return [p];
      return [
        { seg: [...at(0), ...at(from)] as Segment, top: p.top },
        { seg: [...at(from), ...at(to)] as Segment, top: d.street - thick },
        { seg: [...at(to), ...at(1)] as Segment, top: p.top },
      ].filter((q) => Math.hypot(q.seg[2] - q.seg[0], q.seg[3] - q.seg[1]) > 0.01);
    });
  return pieces;
};

const blocked = (ax: number, ay: number, bx: number, by: number, walls: readonly Segment[]): boolean => {
  const dx = bx - ax,
    dy = by - ay;
  for (const [cx, cy, ex, ey] of walls) {
    const fx = ex - cx,
      fy = ey - cy,
      cross = dx * fy - dy * fx;
    if (Math.abs(cross) < 1e-9) continue;
    const qx = cx - ax,
      qy = cy - ay,
      t = (qx * fy - qy * fx) / cross,
      u = (qx * dy - qy * dx) / cross;
    if (t > 0 && t < 0.999 && u >= 0 && u <= 1) return true;
  }
  return false;
};
export const sights = (plan: Plan) => {
  const solid = new Map(
    plan.stories.map((s) => [
      s.level,
      [...s.walls, ...s.rooms.flatMap((r) => (r.shut ? [...r.solid, ...r.front] : r.solid))],
    ]),
  );
  return ({ door }: Lane, x: number, y: number): boolean =>
    [-0.8, 0, 0.8].some((k) => {
      const [bx, by] = spotOf(door, k * door.half, 0);
      return !blocked(x, y, bx, by, solid.get(door.level) ?? []);
    });
};
export const opensWith =
  (drawn: (level: number) => boolean) =>
  (l: Lane): boolean =>
    drawn(l.door.level);
export const barred = (l: Lane): Lane => ({
  ...l,
  hold: (x, y) => {
    const [a, b] = l.hold(x, y);
    return outOf(l.door, a, b) - frontOf(l.door) >= BEFORE
      ? [a, b]
      : spotOf(l.door, sideOf(l.door, a, b), frontOf(l.door) + BEFORE);
  },
});
