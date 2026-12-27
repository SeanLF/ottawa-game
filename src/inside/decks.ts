import { blockIn, type Blueprint, type Box, edgesIn, edgesOf, gaps, heightOf, sidesOf } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import type { Mason } from "./mason.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

type Shape = Omit<Blueprint, "looks">;
type Rail = Shape["decks"][number]["rail"];
const GREY = (v: number): Tint => [v, v, v],
  FLAT: Point[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  FROST: Tint = [0.62, 0.72, 0.73],
  BLACK: Tint = [0.03, 0.03, 0.032],
  HAND = 1.04,
  UNDER = 0.12;
const mix = (a: number, b: number, u: number): number => a + (b - a) * u,
  along = (a: Spot, b: Spot, u: number): Spot => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
/** A thin upright bar of two crossed strips: from any side it looks like one. */
const stick = (m: Mason, [x, y, z]: Spot, high: number, thick: number, tint: Tint): void => {
  for (const [u, v] of [
    [thick, 0],
    [0, thick],
  ])
    m.quad(
      [
        [x - u, y - v, z],
        [x + u, y + v, z],
        [x + u, y + v, z + high],
        [x - u, y - v, z + high],
      ],
      FLAT,
      tint,
    );
};
/** The rail beside a floor or a flight, from one end of its foot to the other. */
const railUp = (kit: Kit, a: Spot, b: Spot, kind: Rail): void => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    up = ([x, y, z]: Spot, h: number): Spot => [x, y, z + h];
  if (long < 0.08) return;
  if (kind === "glass") {
    const n = Math.max(1, Math.round(long / 1.5));
    for (let k = 0; k < n; k += 1) {
      const p = along(a, b, (k + 0.012) / n),
        q = along(a, b, (k + 0.988) / n);
      kit.frost.quad([up(p, 0.02), up(q, 0.02), up(q, HAND - 0.04), up(p, HAND - 0.04)], FLAT, FROST);
    }
    kit.paint.beam(up(a, HAND), up(b, HAND), 0.05, BLACK);
    return;
  }
  const n = Math.max(1, Math.round(long / 1.7)),
    bars = Math.max(1, Math.round(long / n / 0.16));
  for (const [h, thick] of [
    [0.1, 0.035],
    [0.86, 0.035],
  ])
    kit.metal.beam(up(a, h), up(b, h), thick, GREY(0.55));
  kit.wood.beam(up(a, HAND), up(b, HAND), 0.085, GREY(0.7));
  for (let k = 0; k <= n; k += 1) {
    const p = along(a, b, k / n);
    kit.metal.block([p[0], p[1]], 0, [-0.028, 0.028], [-0.028, 0.028], [p[2], p[2] + HAND], GREY(0.6));
  }
  for (let k = 0; k < n; k += 1)
    for (let j = 1; j < bars; j += 1)
      stick(kit.metal, up(along(a, b, (k + j / bars) / n), 0.1), 0.76, 0.01, GREY(0.55));
};

const round = (s: number): number => Math.sqrt(Math.max(0, 1 - s * s));
/** Small vaults between a wall and an edge in the air: they grow out of slim shafts on the wall and are flat at the edge. */
const vaultsUnder = (
  kit: Kit,
  box: Box,
  room: Segment[],
  top: number,
  { bay, rise }: { bay: number; rise: number },
): void => {
  const [x0, y0, x1, y1] = box,
    held = edgesOf(box).map((e) => room.some((w) => touches(e, w))),
    [front, right, back, left] = held,
    STEPS = 5;
  const shaft = ([x, y]: Point): void => {
    kit.trim.turned(
      [x, y],
      top - rise - 0.95,
      [
        [0.02, 0],
        [0.13, 0.16],
        [0.09, 0.2],
        [0.09, 0.72],
        [0.15, 0.8],
        [0.17, 0.95],
      ],
      GREY(1.04),
      6,
    );
  };
  /** One field: `u` runs along the wall, `v` from it to the edge, both as shares of the field. */
  const field = (
    at: (u: number, v: number) => Point,
    up: (u: number, v: number) => number,
    ribs: readonly (readonly Point[])[],
  ): void => {
    const n = STEPS * 2,
      z = (u: number, v: number): number => top - rise + rise * up(u, v);
    kit.vault.sheet(
      Array.from({ length: STEPS + 1 }, (_, j) =>
        Array.from({ length: n + 1 }, (__, k): Spot => [...at(k / n, j / STEPS), z(k / n, j / STEPS)]),
      ),
      GREY(0.97),
      (j, k) => [k / n, j / STEPS],
    );
    for (const line of ribs)
      for (let k = 1; k < line.length; k += 1) {
        const [p, q] = [line[k - 1], line[k]],
          a = at(...p),
          b = at(...q),
          far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = (-(b[1] - a[1]) / far) * 0.06,
          ny = ((b[0] - a[0]) / far) * 0.06;
        kit.trim.quad(
          [
            [a[0] - nx, a[1] - ny, z(...p) - 0.035],
            [a[0] + nx, a[1] + ny, z(...p) - 0.035],
            [b[0] + nx, b[1] + ny, z(...q) - 0.035],
            [b[0] - nx, b[1] - ny, z(...q) - 0.035],
          ],
          FLAT,
          GREY(1.12),
        );
      }
  };
  const line = (from: Point, to: Point): Point[] =>
    Array.from(
      { length: STEPS + 1 },
      (_, k): Point => [mix(from[0], to[0], k / STEPS), mix(from[1], to[1], k / STEPS)],
    );
  const strip = (
    at: (u: number, v: number) => Point,
    long: number,
    deep: number,
    ends: readonly [boolean, boolean],
  ): void => {
    const from = ends[0] ? deep : 0,
      to = long - (ends[1] ? deep : 0),
      n = Math.max(1, Math.round((to - from) / bay)),
      each = (to - from) / n;
    for (let k = 0; k < n; k += 1)
      field(
        (u, v) => at((from + each * (k + u)) / long, v),
        (u, v) => Math.max(round(2 * u - 1), round(v - 1)),
        [line([0, 0], [0, 1]), line([0, 0], [0.5, 1]), line([1, 0], [0.5, 1])],
      );
    for (let k = 0; k <= n; k += 1) shaft(at((from + each * k) / long, 0));
    for (const [e, on] of [
      [0, ends[0]],
      [1, ends[1]],
    ] as const)
      if (on) {
        field(
          (u, v) => at((e ? long - deep * u : deep * u) / long, v),
          (u, v) => Math.min(round(u - 1), round(v - 1)),
          [line([0, 0], [1, 1])],
        );
      }
  };
  if (front && !back) strip((u, v) => [mix(x0, x1, u), mix(y0, y1, v)], x1 - x0, y1 - y0, [left, right]);
  else if (back && !front) strip((u, v) => [mix(x0, x1, u), mix(y1, y0, v)], x1 - x0, y1 - y0, [left, right]);
  else if (left && !right) strip((u, v) => [mix(x0, x1, v), mix(y0, y1, u)], y1 - y0, x1 - x0, [false, false]);
  else if (right && !left) strip((u, v) => [mix(x1, x0, v), mix(y0, y1, u)], y1 - y0, x1 - x0, [false, false]);
};
/** Whether an edge lies on a wall. */
const touches = (e: Segment, wall: Segment): boolean => {
  const long = Math.hypot(e[2] - e[0], e[3] - e[1]);
  return gaps(e, [
    [Math.min(wall[0], wall[2]), Math.min(wall[1], wall[3]), Math.max(wall[0], wall[2]), Math.max(wall[1], wall[3])],
  ]).some(([a, b]) => b - a > long * 0.9);
};
/** The floors that hang in the tall rooms, with their edges, their rails and what one sees of them from below. */
export const decksUp = (kit: Kit, h: Shape): void => {
  for (const d of h.decks) {
    const z = heightOf(h, d.level),
      room = h.rooms.find((r) => r.id === d.room);
    if (!room) continue;
    const walls = sidesOf(room),
      edges = edgesIn(h, d),
      wide = d.rail === "iron",
      low = z - d.thick,
      floor = wide ? kit.marble : kit.stone;
    for (const b of d.boxes) {
      const [x0, y0, x1, y1] = b,
        ring: Point[] = [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ],
        flat = (up: number): [Spot, Spot, Spot, Spot] =>
          ring.map(([x, y]): Spot => [x, y, up]) as [Spot, Spot, Spot, Spot];
      floor.quad(flat(z), ring, GREY(1));
      if (d.vaults) vaultsUnder(kit, b, walls, low - 0.02, d.vaults);
      else kit.trim.quad(flat(low), FLAT, GREY(0.86));
      for (const [ax, ay, bx, by] of edgesOf(b).filter((e) => !walls.some((w) => touches(e, w))))
        kit.trim.quad(
          [
            [ax, ay, low - 0.04],
            [bx, by, low - 0.04],
            [bx, by, z],
            [ax, ay, z],
          ],
          FLAT,
          GREY(0.98),
        );
    }
    for (const [ax, ay, bx, by] of edges) {
      const long = Math.hypot(bx - ax, by - ay),
        ux = (bx - ax) / long,
        uy = (by - ay) / long,
        on = (s: number, into: number, up: number): Spot => [ax + ux * s - uy * into, ay + uy * s + ux * into, up];
      railUp(kit, on(0.03, 0.06, z), on(long - 0.03, 0.06, z), d.rail);
      if (!wide) continue;
      const back: Point[] = [
        [bx, by],
        [ax, ay],
      ];
      kit.trim.course(
        back.reverse(),
        [
          [0, z - 0.42],
          [0.05, z - 0.4],
          [0.05, z - 0.14],
          [0.14, z - 0.06],
          [0.14, z + 0.02],
          [0, z + 0.04],
        ],
        GREY(1.05),
      );
      for (let s = long / Math.round(long / 2.1) / 2; s < long; s += long / Math.round(long / 2.1)) {
        const p = (l: number, up: number): Spot => on(s + l, -0.075, z - 0.27 + up);
        kit.trim.quad([p(-0.12, 0.13), p(-0.11, -0.05), p(0, -0.17), p(0, 0.13)], FLAT, GREY(0.88));
        kit.trim.quad([p(0, 0.13), p(0, -0.17), p(0.11, -0.05), p(0.12, 0.13)], FLAT, GREY(0.92));
      }
    }
  }
};
/** Flights that stand free in a room. One of stone is solid down to the floor that it starts from, one with glass beside it is only as thick as its steps. */
export const flightsUp = (kit: Kit, h: Shape): void => {
  for (const s of h.stairs) {
    if (!s.rail) continue;
    const [low, top] = s.levels.map((l) => heightOf(h, l)),
      rise = (top - low) / s.steps,
      across = s.up === "front" || s.up === "back",
      [x0, y0, x1, y1] = s.box,
      sign = s.up === "back" || s.up === "right" ? 1 : -1,
      start = across ? (sign > 0 ? y0 : y1) : sign > 0 ? x0 : x1,
      run = ((across ? y1 - y0 : x1 - x0) / s.steps) * sign,
      wide = across ? x1 - x0 : y1 - y0,
      m = s.rail === "iron" ? kit.marble : kit.stone,
      solid = blockIn(h, s);
    const spot = (w: number, k: number, up: number): Spot =>
        across ? [x0 + wide * w, start + run * k, up] : [start + run * k, y0 + wide * w, up],
      n = s.steps;
    for (let k = 0; k < n; k += 1) {
      const z = low + rise * (k + 1),
        sides = solid ? low : z - rise - UNDER;
      m.quad(
        [spot(0, k, z), spot(1, k, z), spot(1, k + 1, z), spot(0, k + 1, z)],
        [
          [0, k * run],
          [wide, k * run],
          [wide, (k + 1) * run],
          [0, (k + 1) * run],
        ],
        GREY(1.02),
      );
      m.quad(
        [spot(0, k, z - rise), spot(1, k, z - rise), spot(1, k, z), spot(0, k, z)],
        [
          [0, 0],
          [wide, 0],
          [wide, rise],
          [0, rise],
        ],
        GREY(0.74),
      );
      for (const w of [0, 1])
        kit.trim.quad([spot(w, k, sides), spot(w, k + 1, sides), spot(w, k + 1, z), spot(w, k, z)], FLAT, GREY(0.9));
      if (solid || s.rail === "iron") continue;
      kit.trim.quad(
        [spot(0, k, sides), spot(1, k, sides), spot(1, k + 1, sides), spot(0, k + 1, sides)],
        FLAT,
        GREY(0.7),
      );
      kit.trim.quad(
        [spot(0, k + 1, sides), spot(1, k + 1, sides), spot(1, k + 1, sides + rise), spot(0, k + 1, sides + rise)],
        FLAT,
        GREY(0.6),
      );
    }
    if (solid) kit.trim.quad([spot(0, n, low), spot(1, n, low), spot(1, n, top), spot(0, n, top)], FLAT, GREY(0.86));
    if (s.rail === "iron" && !solid)
      kit.trim.quad(
        [
          spot(0, 0, low - UNDER),
          spot(1, 0, low - UNDER),
          spot(1, n, top - rise - UNDER),
          spot(0, n, top - rise - UNDER),
        ],
        FLAT,
        GREY(0.9),
      );
    for (const w of [0.04 / wide, 1 - 0.04 / wide]) railUp(kit, spot(w, 0, low + rise * 0.7), spot(w, n, top), s.rail);
  }
};

const HEAD = 0.52;
/** The outline of a wide window with a flat arch: how high its head stands over the spring at a share of its half width. */
const headAt = (u: number): number => 0.72 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) + 0.28 * (1 - Math.abs(u));
export const lightOutline = ({
  at,
  half,
  low,
  top,
}: {
  at: number;
  half: number;
  low: number;
  top: number;
}): Point[] => {
  const rise = half * HEAD,
    n = 16;
  return [
    [at - half, low],
    [at + half, low],
    ...Array.from({ length: n + 1 }, (_, k): Point => {
      const u = 1 - (2 * k) / n;
      return [at + u * half, top - rise + rise * headAt(u)];
    }),
  ];
};
/** The windows between two rooms: their deep frames and their bars of stone, with arches that cross in the head. */
export const lightsUp = (kit: Kit, h: Shape): void => {
  for (const {
    box: [x0, y0, x1, y1],
    from,
    to,
    panes,
  } of h.lights) {
    const across = x1 - x0 > y1 - y0,
      half = (across ? x1 - x0 : y1 - y0) / 2,
      thick = across ? y1 - y0 : x1 - x0,
      hole = { at: half, half, low: from, top: to },
      rim = lightOutline(hole),
      at = (s: number, d: number, up: number): Spot => (across ? [x0 + s, y0 + d, up] : [x0 + d, y0 + s, up]),
      spring = to - half * HEAD,
      over = (s: number): number => spring + half * HEAD * headAt((s - half) / half);
    rim.forEach((p, k) => {
      const q = rim[(k + 1) % rim.length];
      kit.stone.quad(
        [at(p[0], 0, p[1]), at(q[0], 0, q[1]), at(q[0], thick, q[1]), at(p[0], thick, p[1])],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        GREY(0.92),
      );
    });
    const mid = thick / 2,
      bar = (p: Point, q: Point, w: number): void => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          nx = ((-(q[1] - p[1]) / l) * w) / 2,
          ny = (((q[0] - p[0]) / l) * w) / 2,
          d = w * 0.7,
          c = [
            [p, 1],
            [q, 1],
            [q, -1],
            [p, -1],
          ] as const;
        for (const e of [-1, 1])
          kit.stone.quad(
            c.map(([r, s]) => at(r[0] + nx * s, mid + e * d, r[1] + ny * s)) as [Spot, Spot, Spot, Spot],
            FLAT,
            GREY(1.02),
          );
        for (const s of [-1, 1])
          kit.stone.quad(
            [
              at(p[0] + nx * s, mid - d, p[1] + ny * s),
              at(q[0] + nx * s, mid - d, q[1] + ny * s),
              at(q[0] + nx * s, mid + d, q[1] + ny * s),
              at(p[0] + nx * s, mid + d, p[1] + ny * s),
            ],
            FLAT,
            GREY(0.8),
          );
      };
    const each = (half * 2) / panes,
      foot = spring - each * 0.35;
    for (let k = 1; k < panes; k += 1) bar([each * k, from], [each * k, Math.min(over(each * k), foot + each)], 0.17);
    bar([0, mix(from, spring, 0.36)], [half * 2, mix(from, spring, 0.36)], 0.17);
    /** Every bar goes on in two curves, one to each side, until it meets the head. */
    for (let k = 0; k <= panes; k += 1)
      for (const e of [-1, 1]) {
        const r = each * 2,
          c = each * k + e * r;
        let last: Point = [each * k, foot];
        for (let j = 1; j <= 10; j += 1) {
          const a = ((Math.PI / 2) * j) / 10,
            p: Point = [c - e * r * Math.cos(a), foot + r * Math.sin(a) * 0.95];
          if (p[0] <= 0 || p[0] >= half * 2 || p[1] > over(p[0])) break;
          bar(last, p, 0.11);
          last = p;
        }
      }
    for (let k = 0; k < panes; k += 1)
      for (const q of [mix(from, spring, 0.36), foot])
        for (const e of [-1, 1]) {
          const m = each * (k + 0.5);
          let last: Point = [m + (e * each) / 2, q - each * 0.42];
          for (let j = 1; j <= 4; j += 1) {
            const a = ((Math.PI / 2) * j) / 4,
              p: Point = [m + ((e * each) / 2) * Math.cos(a), q - each * 0.42 + each * 0.4 * Math.sin(a)];
            bar(last, p, 0.08);
            last = p;
          }
        }
  }
};
