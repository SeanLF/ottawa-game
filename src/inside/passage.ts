import type { Put } from "./furnish.ts";
import table from "./passage.json" with { type: "json" };
import type { Plan, Plate, Point, Room, Segment, Story } from "./plan.ts";

const [OX, OY] = table.at,
  [AX, AY] = table.along,
  INSET = 0.1;
/** A place of the passage's own frame in the metres of the city. */
export const placed = ([s, t]: readonly number[]): Point => [OX + AX * s - AY * t, OY + AY * s + AX * t];
const boxed = ([s0, t0, s1, t1]: readonly number[]): Point[] =>
    [
      [s0, t0],
      [s1, t0],
      [s1, t1],
      [s0, t1],
    ].map(placed),
  line = (points: readonly (readonly number[])[]): Segment[] =>
    points.slice(1).map((p, k): Segment => [...placed(points[k]), ...placed(p)]);
/** The part of an outline to the right of a straight line from one place to another. */
const right = (ring: readonly Point[], a: Point, b: Point): Point[] => {
  const side = ([x, y]: Point): number => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return ring.flatMap((p, k) => {
    const q = ring[(k + 1) % ring.length],
      u = side(p),
      v = side(q),
      cut: Point = [p[0] + ((q[0] - p[0]) * u) / (u - v), p[1] + ((q[1] - p[1]) * u) / (u - v)];
    return [...(u <= 0 ? [p] : []), ...(u * v < 0 ? [cut] : [])];
  });
};
const areaOf = (ring: readonly Point[]): number =>
  Math.abs(
    ring.reduce((n, [x, y], k) => {
      const [u, v] = ring[(k + 1) % ring.length];
      return n + x * v - u * y;
    }, 0),
  ) / 2;
const middle = (ring: readonly Point[]): Point => [
  ring.reduce((n, p) => n + p[0], 0) / ring.length,
  ring.reduce((n, p) => n + p[1], 0) / ring.length,
];
const between = ([ax, ay, bx, by]: Segment, from: number, to: number): Segment => [
  ax + (bx - ax) * from,
  ay + (by - ay) * from,
  ax + (bx - ax) * to,
  ay + (by - ay) * to,
];

/** The shop next to the passage gives the ground for it, and opens: what is left of its front is a gate between two panes. */
const beside = (r: Room): Room => {
  const {
      line: [a, b],
      group,
      gate,
    } = table.beside,
    ring = right(r.floor[0].outer, placed(a), placed(b)),
    at = middle(ring),
    [ax, ay, bx, by] = r.front[0],
    l = Math.hypot(bx - ax, by - ay),
    on = ([x, y]: Point): boolean => Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / l < 0.05;
  const sides = ring.map((p, k): [Point, Point] => [p, ring[(k + 1) % ring.length]]),
    front = sides.filter(([p, q]) => on(p) && on(q)).map(([p, q]): Segment => [...p, ...q])[0],
    half = gate / 2 / Math.hypot(front[2] - front[0], front[3] - front[1]),
    inner = (p: Point): Point => {
      const d = Math.hypot(at[0] - p[0], at[1] - p[1]);
      return [p[0] + ((at[0] - p[0]) / d) * INSET, p[1] + ((at[1] - p[1]) / d) * INSET];
    };
  return {
    ...r,
    group,
    late: true,
    shut: false,
    area: areaOf(ring),
    at,
    floor: [{ outer: ring, holes: [] }],
    front: [front],
    solid: sides.filter(([p, q]) => !(on(p) && on(q))).map(([p, q]): Segment => [...inner(p), ...inner(q)]),
    glass: [between(front, 0, 0.5 - half), between(front, 0.5 + half, 1)],
    door: between(front, 0.5 - half, 0.5 + half),
  };
};
/** The hall behind the glass at the far end: nobody but the guard gets in. */
const guard = (floor: number): Room => {
  const { guard: g } = table,
    ring = g.ring.map(placed),
    [front] = line(g.front),
    [x, y] = placed(g.at),
    turn = Math.atan2((front[1] + front[3]) / 2 - y, (front[0] + front[2]) / 2 - x);
  const puts = g.puts.map((p): Put => {
    const [px, py] = placed(p.at);
    return {
      id: p.id,
      x: px,
      y: py,
      z: floor,
      turn,
      r: Math.min(0.75, Math.max(p.wide, p.deep) / 2),
      w: p.wide,
      d: p.deep,
    };
  });
  return {
    name: g.name,
    kind: g.kind,
    group: g.group,
    area: areaOf(ring),
    at: [x, y],
    floor: [{ outer: ring, holes: [] }],
    solid: line(g.ring).slice(0, 3),
    glass: [front],
    front: [front],
    door: null,
    shut: false,
    puts,
    line: 0,
  };
};

/** The plan with the way from the food court past A&W: escalators up to the level of the Mackenzie King Bridge, and down to a passage under it that ends before the National Defence Headquarters. It does nothing to a plan without that shop. */
export const passed = (plan: Plan): Plan => {
  const { beside: shop, behind, cut } = table,
    [bx, by] = behind.near;
  if (!plan.stories.some((s) => s.level === shop.level && s.rooms.some((r) => r.name === shop.room && r.shut)))
    return plan;
  const rooms = (s: Story): Room[] => [
    ...s.rooms.map((r) => {
      if (s.level === shop.level && r.name === shop.room) return beside(r);
      if (
        s.level !== behind.level ||
        r.group !== "back" ||
        !r.floor[0].outer.some(([x, y]) => Math.hypot(x - bx, y - by) < 0.5)
      )
        return r;
      return {
        ...r,
        solid: [],
        floor: [{ outer: right(r.floor[0].outer, placed(behind.line[0]), placed(behind.line[1])), holes: [] }],
      };
    }),
    ...(s.level === table.guard.level ? [guard(s.floor)] : []),
  ];
  const stories = plan.stories.map((s): Story => {
    const own = table.floors.filter((f) => f.level === s.level),
      plates = own.map((f): Plate => ({ outer: f.ring.map(placed), holes: f.holes.map(boxed) })),
      over = own.map((f): Plate => ({ outer: f.ring.map(placed), holes: f.above.map(boxed) })),
      top = s.level === cut.level ? [boxed(cut.hole)] : [],
      cuts = [...own.flatMap((f) => f.holes), ...(s.level === cut.level ? [cut.hole] : [])];
    return {
      ...s,
      rooms: rooms(s),
      over: [...s.over, ...over],
      plates: [
        ...s.plates.map((p, k) => (top.length && k === 0 ? { ...p, holes: [...p.holes, ...top] } : p)),
        ...plates,
      ],
      holes: [...s.holes, ...cuts.map((c): Plate => ({ outer: boxed(c), holes: [] }))],
      rails: [
        ...s.rails,
        ...cuts.flatMap(([s0, t0, s1, t1]) =>
          line([
            [s0, t0],
            [s1, t0],
            [s1, t1],
            [s0, t1],
          ]),
        ),
      ],
      walls: [...s.walls, ...table.walls.filter((w) => w.level === s.level).flatMap((w) => line(w.line))],
      ways: [
        ...s.ways,
        ...table.ways.filter((w) => w.level === s.level).map((w) => [1, ...w.ends, w.busy, ...w.line.flatMap(placed)]),
      ],
      labels: [
        ...(s.labels ?? []),
        ...table.labels
          .filter((l) => l.level === s.level)
          .map(({ seg, sees, low, high, name, size }) => {
            const [a] = line(seg),
              [x, y] = placed(sees),
              mx = (a[0] + a[2]) / 2,
              my = (a[1] + a[3]) / 2,
              l = Math.hypot(a[2] - a[0], a[3] - a[1]),
              nx = (a[3] - a[1]) / l,
              ny = -(a[2] - a[0]) / l,
              e = (x - mx) * nx + (y - my) * ny > 0 ? 1 : -1;
            return { seg: a, out: [nx * e, ny * e] as Point, low, high, name, size };
          }),
      ],
    };
  });
  return {
    ...plan,
    stories,
    outline: [...plan.outline, table.outside.map(placed)],
    ramps: [
      ...plan.ramps,
      ...table.escalators.map(({ levels: [a, b], low, high }) => ({
        levels: [a, b] as [number, number],
        low: placed(low),
        high: placed(high),
      })),
    ],
  };
};
