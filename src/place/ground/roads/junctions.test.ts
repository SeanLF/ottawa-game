import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  allowed,
  apart,
  type Boxes,
  boxes,
  exit,
  type May,
  type Mover,
  mark,
  nextGate,
  overlaps,
  type Road,
  seek,
  settle,
  spotOn,
  type Turn,
} from "./junctions.ts";
import { beside, trimmed } from "./road-network.ts";

const road = (a: number, b: number, at: number[], more: Partial<Road> = {}): Road => ({
  ends: [a, b],
  lanes: [1, 1],
  wide: 3.4,
  rank: 2,
  up: false,
  at,
  long: Math.hypot(at[at.length - 2] - at[0], at[at.length - 1] - at[1]),
  ...more,
});
const line = (at: number[]) => {
  const far = [0];
  for (let k = 2; k < at.length; k += 2)
    far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]));
  return { at, far };
};
const car = (at: number[], s = 5): Mover => ({
  path: line(at),
  s,
  v: 8,
  front: 2.4,
  rear: -2.4,
  wide: 1.8,
  wait: 0,
  gates: [],
  seen: s,
  z: 0,
  by: null,
});
const PLUS = [
    road(0, 4, [-60, 0, 0, 0]),
    road(4, 1, [0, 0, 60, 0]),
    road(2, 4, [0, -60, 0, 0]),
    road(4, 3, [0, 0, 0, 60]),
  ],
  TRIM = [0, 0, 0, 0, 9];
const free: May = { green: () => true, room: () => true, clear: () => true };
const body = (m: Mover) =>
  Array.from({ length: 4 }, (_, k) => spotOn(m.path, m.s + m.rear + 0.6 + ((m.front - m.rear - 1.2) * k) / 3));
const touch = (a: Mover, b: Mover) =>
  body(a).some(([x, y]) => body(b).some(([u, v]) => Math.hypot(x - u, y - v) < (a.wide + b.wide) / 2));
const drive = (
  cars: Mover[],
  names: string[],
  roads: Road[],
  trim: number[],
  may: May,
  seconds: number,
  lights: [number, number, number, number][] = [],
) => {
  const area = boxes(roads, trim, lights),
    back = new Map<string, number>();
  let most = 0,
    hits = 0;
  cars.forEach((m, k) => mark(m, area, { from: names[k], to: `out ${names[k]}`, rank: 2, turn: 1e9 }, back));
  for (let t = 0; t < seconds; t += 0.1) {
    settle(cars, t, may, back);
    for (const m of cars) {
      const g = nextGate(m),
        room = g ? g.a - m.s - m.front : 99;
      m.v = room > 0.3 ? Math.min(8, room) : 0;
      m.wait = m.v ? 0 : m.wait + 0.1;
      m.s = Math.min(m.s + m.v * 0.1, m.path.far[m.path.far.length - 1]);
    }
    most = Math.max(most, cars.filter((m) => m.s + m.front > 55 && m.s + m.rear < 65).length);
    cars.forEach((a, k) =>
      cars.slice(k + 1).forEach((b) => {
        if (touch(a, b)) hits += 1;
      }),
    );
  }
  return { most, hits, through: cars.filter((m) => m.s > 72).length };
};
const EAST = [-60, -1.7, 60, -1.7],
  WEST = [60, 1.7, -60, 1.7],
  NORTH = [1.7, -60, 1.7, 60],
  SOUTH = [-1.7, 60, -1.7, -60];

test("two cars whose ways cross never touch, and both get over it", () => {
  assert.deepEqual(drive([car(EAST), car(NORTH)], ["east", "north"], PLUS, TRIM, free, 40), {
    most: 1,
    hits: 0,
    through: 2,
  });
});
test("two cars that pass each other in their own lanes share the crossing", () => {
  assert.deepEqual(drive([car(EAST), car(WEST)], ["east", "west"], PLUS, TRIM, free, 30), {
    most: 2,
    hits: 0,
    through: 2,
  });
});
test("four cars that arrive together from four sides all get through", () => {
  const { through, hits } = drive(
    [car(EAST), car(NORTH), car(WEST), car(SOUTH)],
    ["east", "north", "west", "south"],
    PLUS,
    TRIM,
    free,
    60,
  );
  assert.deepEqual([through, hits], [4, 0]);
});
test("nobody enters a crossing whose exit is full, and the street across keeps moving", () => {
  const cars = [car(EAST), car(NORTH)],
    may = { ...free, room: (m: Mover) => m !== cars[0] };
  assert.equal(drive(cars, ["east", "north"], PLUS, TRIM, may, 40).through, 1);
  assert.ok(cars[0].s + cars[0].front < cars[0].gates[0].edge);
});
test("a red light holds a car, and a car that turns right may go after it has stopped", () => {
  const right = [-60, -1.7, -6, -1.7, -3, -3, -1.7, -6, -1.7, -70],
    red = { ...free, green: () => false };
  assert.equal(drive([car(EAST)], ["east"], PLUS, TRIM, red, 40, [[0, 0, 9, 0]]).through, 0);
  assert.equal(drive([car(right)], ["east"], PLUS, TRIM, red, 40, [[0, 0, 9, 0]]).through, 1);
});
test("at green a car that turns left lets the oncoming car go first, also when it has waited longer, and then gets over", () => {
  const LEFT = [60, 1.7, -1.7, 1.7, -1.7, -60],
    after = (seconds: number) => {
      const cars = [car(LEFT, 30), car([-120, -1.7, 60, -1.7], 20)];
      let on = false;
      const seen = drive(
        cars,
        ["left", "east"],
        PLUS,
        TRIM,
        {
          ...free,
          green: () => {
            on ||= cars[0].wait > 10;
            return on;
          },
        },
        seconds,
        [[0, 0, 9, 0]],
      );
      return { ...seen, went: cars.map((m) => !m.gates.length || m.gates[0].held) };
    };
  const first = (k: number) =>
    Array.from({ length: 80 }, (_, n) => 10 + n / 4).find((t) => after(t).went[k]) ?? Infinity;
  assert.ok(first(1) < first(0) && first(0) < 30, `${first(1)} ${first(0)}`);
  const { through, hits } = after(60);
  assert.deepEqual([through, hits], [2, 0]);
});
test("a left turn yields, but not longer than one round of the lights", () => {
  const order = (wait: number): boolean[] => {
    const left = { ...car([-60, -1.7, 1.7, -1.7, 1.7, 60], 42), wait },
      oncoming = car([60, 1.7, -60, 1.7], 42),
      back = new Map<string, number>(),
      area = boxes(PLUS, TRIM, [[0, 0, 12, 0]]);
    for (const [m, name] of [
      [oncoming, "west"],
      [left, "east"],
    ] as const)
      mark(m, area, { from: name, to: `out ${name}`, rank: 2, turn: 1e9 }, back);
    settle([left], 100, { ...free, green: () => false }, back);
    settle([oncoming, left], 100 + wait, free, back);
    return [left.gates[0].held, oncoming.gates[0].held];
  };
  assert.deepEqual(
    [order(10), order(45)],
    [
      [false, true],
      [true, false],
    ],
  );
});
test("a left turn that gets its turn as the light changes keeps it", () => {
  const left = { ...car([-60, -1.7, 1.7, -1.7, 1.7, 60], 43), v: 0, wait: 30 },
    back = new Map<string, number>(),
    red: May = { ...free, green: () => false };
  mark(left, boxes(PLUS, TRIM, [[0, 0, 12, 0]]), { from: "east", to: "north", rank: 2, turn: 1e9 }, back);
  left.gates[0].open = 90;
  settle([left], 100, red, back);
  assert.equal(left.gates[0].held, true);
  Object.assign(left, { v: 1.5, wait: 0 });
  settle([left], 101, red, back);
  assert.equal(left.gates[0].held, true);
});
test("a cyclist beside a car does not hold it up, a cyclist across its way does", () => {
  const bike = (at: number[]): Mover => ({ ...car(at), wide: 0.6, front: 0.9, rear: -0.9 });
  assert.equal(drive([car(EAST), bike([-60, -3, 60, -3])], ["east", "bike"], PLUS, TRIM, free, 30).most, 2);
  const across = drive([car(EAST), bike(NORTH)], ["east", "bike"], PLUS, TRIM, free, 40);
  assert.deepEqual([across.hits, across.through], [0, 2]);
});
test("a cyclist whose path runs into the car's lane waits for the car, although both go the same way", () => {
  const squeezed = [-60, -4.2, -12, -4.2, 0, -2.2, 12, -2.2, 60, -4.2],
    both = [car(EAST), { ...car(squeezed), wide: 0.6, front: 0.9, rear: -0.9 }];
  assert.deepEqual(
    [drive(both, ["east", "bike"], PLUS, TRIM, free, 40).hits, both.filter((m) => m.s > 72).length],
    [0, 2],
  );
});
test("two cars in narrow lanes side by side go together, and neither moves the other's stop line back", () => {
  const near = car([-60, -2, 60, -2]),
    beside = car([-60, -4.1, 0, -4.1, 60, -22]),
    both = [near, beside],
    { most, hits } = drive(both, ["east", "beside"], PLUS, TRIM, free, 40);
  assert.deepEqual([most, hits], [2, 0]);
  const back = new Map<string, number>(),
    area = boxes(PLUS, TRIM, []),
    pair = [car([-60, -2, 60, -2], 40), car([-60, -4.1, 0, -4.1, 60, -22], 40)];
  pair.forEach((m, k) => {
    mark(m, area, { from: `lane ${k}`, to: "out", rank: 2, turn: 1e9 }, back);
  });
  settle(pair, 1, free, back);
  assert.deepEqual([[...back.values()], pair.map((m) => m.gates[0].held)], [[], [true, true]]);
});
test("a car that stands in front of the one with the permit may leave first, one that only waits beside may not", () => {
  const second = (stuck: Mover): boolean[] => {
    const holder = car(EAST, 41),
      back = new Map<string, number>(),
      area = boxes(PLUS, TRIM, []);
    for (const [m, name] of [
      [holder, "east"],
      [stuck, "other"],
    ] as const)
      mark(m, area, { from: name, to: `out ${name}`, rank: 2, turn: 1e9 }, back);
    settle([holder, stuck], 1, free, back);
    const early = stuck.gates[0].held;
    holder.by = stuck;
    settle([holder, stuck], 2, free, back);
    return [early, stuck.gates[0].held];
  };
  assert.deepEqual(
    [second(car(EAST, 47)), second(car(NORTH, 47))],
    [
      [false, true],
      [false, false],
    ],
  );
});
test("where two lanes become one there is a crossing, so cars go in turn", () => {
  const roads = [road(0, 1, [0, 0, 60, 0], { lanes: [2, 0] }), road(1, 2, [60, 0, 120, 0], { lanes: [1, 0] })];
  assert.ok(boxes(roads, [0, 0, 0], []).at(60, 0));
  assert.equal(boxes([roads[0], { ...roads[1], lanes: [2, 0] }], [0, 0, 0], []).at(60, 0), null);
});
test("where lanes only merge, cars close up behind a full street; a crossing they keep clear", () => {
  const full: May = { ...free, room: () => false },
    roads = [road(0, 1, [0, 0, 60, 0], { lanes: [2, 0] }), road(1, 2, [60, 0, 120, 0], { lanes: [1, 0] })];
  const asks = (m: Mover, area: Boxes) => {
    mark(m, area, { from: "in", to: "out", rank: 2, turn: 1e9 }, new Map());
    settle([m], 1, full, new Map());
    return m.gates[0].held;
  };
  assert.equal(asks(car([0, 0, 120, 0], 40), boxes(roads, [0, 0, 0], [])), true);
  assert.equal(asks(car(EAST, 47), boxes(PLUS, TRIM, [])), false);
});
test("a cycle path across a street gets a crossing, one that runs beside it does not", () => {
  const cars = road(0, 1, [-40, 0, 40, 0]),
    path = (at: number[]) => road(2, 3, at, { rank: -1, wide: 1.4 });
  assert.ok(overlaps([cars, path([0, -40, 0, 40])], [0, 0, 0, 0]).length > 0);
  assert.equal(overlaps([cars, path([-40, -4.6, 40, -4.6])], [0, 0, 0, 0]).length, 0);
});
test("lanes that lie on each other belong to a crossing, a bridge over a street does not", () => {
  const low = road(0, 1, [-40, 0, 40, 0]),
    over = road(2, 3, [0, -40, 0, 40]);
  assert.ok(overlaps([low, over], [0, 0, 0, 0]).length > 0);
  assert.equal(overlaps([low, { ...over, up: true }], [0, 0, 0, 0]).length, 0);
  assert.ok(apart(5, 10));
  assert.ok(!apart(1.5, 30));
});
test("no two lanes leave a light into the same lane, and every lane has somewhere to go", () => {
  const turns = ["left", "on", "right"] as const;
  for (let few = 1; few < 6; few += 1)
    for (let many = 1; many < 5; many += 1)
      for (const has of [
        ["on"],
        ["left", "on"],
        ["on", "right"],
        ["left", "on", "right"],
        ["left", "right"],
        ["left"],
      ] as Turn[][]) {
        const sets = allowed(
          few,
          has.map((turn) => ({ turn, many })),
        );
        sets.forEach((s, lane) => {
          assert.ok(s.length && s.every((t) => has.includes(t)), `lane ${lane} of ${few}`);
        });
        for (const turn of turns) {
          const from = sets.flatMap((s, lane) => (s.includes(turn) ? [lane] : []));
          if (from.length > many) {
            assert.ok(turn !== "on" || has.length === 1 || few === 1);
            continue;
          }
          const to = from.map((lane) => exit(lane, sets, turn, many, (q) => -q));
          assert.ok(
            to.every((k, n) => k >= 0 && k < many && (!n || k > to[n - 1])),
            `${turn} of ${few} into ${many}: ${to}`,
          );
        }
      }
});
test("three lanes into two: the spare lane turns, the other two go straight side by side", () => {
  const right = allowed(3, [
      { turn: "on", many: 2 },
      { turn: "right", many: 1 },
    ]),
    left = allowed(3, [
      { turn: "on", many: 2 },
      { turn: "left", many: 1 },
    ]);
  assert.deepEqual(right, [["on"], ["on"], ["right"]]);
  assert.deepEqual(
    [0, 1].map((lane) => exit(lane, right, "on", 2, () => 0)),
    [0, 1],
  );
  assert.deepEqual(left, [["left"], ["on"], ["on"]]);
  assert.deepEqual(
    [1, 2].map((lane) => exit(lane, left, "on", 2, () => 0)),
    [0, 1],
  );
});
test("a car that turns into two lanes takes the emptier one", () => {
  const sets = allowed(2, [
    { turn: "left", many: 2 },
    { turn: "right", many: 2 },
  ]);
  for (const [lane, turn] of [
    [0, "left"],
    [1, "right"],
  ] as const)
    for (const empty of [0, 1])
      assert.equal(
        exit(lane, sets, turn, 2, (q) => (q === empty ? 0 : 9)),
        empty,
      );
});
test("painted arrows win over the guess, and an arrow without a street is ignored", () => {
  assert.deepEqual(
    allowed(
      3,
      [
        { turn: "on", many: 2 },
        { turn: "left", many: 1 },
        { turn: "right", many: 1 },
      ],
      [1, 2, 6],
    ),
    [["left"], ["on"], ["on", "right"]],
  );
  assert.deepEqual(allowed(2, [{ turn: "on", many: 2 }], [1, 2]), [["on"], ["on"]]);
});

interface OldBox {
  x: number;
  y: number;
  r: number;
  knot: number;
  light: number;
}
const OLD_STORE = 14,
  OLD_JOIN = 4,
  OLD_TAPER = 14,
  OLD_SPOT = 2.5,
  OLD_GRID = 32,
  oldUsable = (w: Road, trim: number[]): number => w.long - trim[w.ends[0]] - trim[w.ends[1]];
const oldNarrows = (roads: Road[], trim: number[]): Set<number> => {
  const arms = new Map<number, [road: Road, end: 0 | 1][]>(),
    out = new Set<number>(),
    put = (n: number, w: Road, end: 0 | 1) => {
      const had = arms.get(n);
      if (had) had.push([w, end]);
      else arms.set(n, [[w, end]]);
    };
  for (const w of roads)
    if (w.rank >= 0) {
      put(w.ends[0], w, 0);
      put(w.ends[1], w, 1);
    }
  for (const [n, list] of arms)
    if (!trim[n] && list.length === 2)
      for (const [[a, x], [b, y]] of [list, [list[1], list[0]]])
        if (a.lanes[x ? 0 : 1] > b.lanes[y ? 1 : 0] && b.lanes[y ? 1 : 0] > 0) out.add(n);
  return out;
};
const oldBoxes = (
  roads: Road[],
  trim: number[],
  lights: [x: number, y: number, r: number, axis: number][],
  shared: [x: number, y: number][] = drain(oldSeek(roads, trim)),
): {
  at: (x: number, y: number) => OldBox | null;
  top: Map<number, number>;
  tight: Set<number>;
  merges: Set<number>;
} => {
  const boss = trim.map((_, k) => k),
    root = (k: number): number => {
      let q = k;
      while (boss[q] !== q) q = boss[q];
      return q;
    },
    spots = new Map<number, [number, number]>(),
    lit = new Map<number, number>(),
    all: OldBox[] = [],
    grid = new Map<string, OldBox[]>(),
    top = new Map<number, number>();
  for (const { ends, at, rank } of roads)
    if (rank >= 0) {
      spots.set(ends[0], [at[0], at[1]]);
      spots.set(ends[1], [at[at.length - 2], at[at.length - 1]]);
    }
  lights.forEach(([x, y, r], k) => {
    let first = -1;
    for (const [n, [px, py]] of spots)
      if (trim[n] > 0 && Math.hypot(px - x, py - y) < r) {
        lit.set(n, k);
        if (first < 0) first = n;
        else boss[root(n)] = root(first);
      }
    if (first >= 0) all.push({ x, y, r, knot: first, light: k });
  });
  const link = () => {
    for (const w of roads)
      if (w.rank >= 0 && trim[w.ends[0]] > 0 && trim[w.ends[1]] > 0 && oldUsable(w, trim) < OLD_STORE + OLD_JOIN)
        boss[root(w.ends[0])] = root(w.ends[1]);
  };
  link();
  for (const [n, [x, y]] of spots) if (trim[n] > 0) all.push({ x, y, r: trim[n], knot: n, light: lit.get(n) ?? -1 });
  const taper = new Set<OldBox>(
    [...oldNarrows(roads, trim)].map((n): OldBox => {
      const [x, y] = spots.get(n) ?? [0, 0];
      return { x, y, r: OLD_TAPER, knot: n, light: -1 };
    }),
  );
  all.push(...taper);
  for (const [x, y] of shared) {
    boss.push(boss.length);
    all.push({ x, y, r: OLD_SPOT, knot: boss.length - 1, light: -1 });
  }
  const near = new Map<string, OldBox[]>();
  for (const b of all)
    for (let i = Math.floor((b.x - b.r) / OLD_GRID); i <= Math.floor((b.x + b.r) / OLD_GRID); i += 1)
      for (let j = Math.floor((b.y - b.r) / OLD_GRID); j <= Math.floor((b.y + b.r) / OLD_GRID); j += 1) {
        const c = `${i},${j}`,
          had = near.get(c);
        if (had) had.push(b);
        else near.set(c, [b]);
      }
  for (const list of near.values())
    for (const a of list)
      if (a.r === OLD_SPOT)
        for (const b of list)
          if (root(a.knot) !== root(b.knot) && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r)
            boss[root(a.knot)] = root(b.knot);
  for (const b of all) {
    b.knot = root(b.knot);
    for (let i = Math.floor((b.x - b.r) / OLD_GRID); i <= Math.floor((b.x + b.r) / OLD_GRID); i += 1)
      for (let j = Math.floor((b.y - b.r) / OLD_GRID); j <= Math.floor((b.y + b.r) / OLD_GRID); j += 1) {
        const c = `${i},${j}`,
          had = grid.get(c);
        if (had) had.push(b);
        else grid.set(c, [b]);
      }
  }
  for (const { ends, rank } of roads) for (const e of ends) top.set(root(e), Math.max(top.get(root(e)) ?? 0, rank));
  const tight = new Set(
    roads.flatMap((w, k) =>
      w.rank >= 0 && root(w.ends[0]) === root(w.ends[1]) && oldUsable(w, trim) < OLD_STORE + OLD_JOIN ? [k] : [],
    ),
  );
  const busy = new Set(all.flatMap((b) => (taper.has(b) ? [] : [b.knot]))),
    merges = new Set([...taper].map((b) => b.knot).filter((n) => !busy.has(n)));
  return {
    top,
    tight,
    merges,
    at: (x, y) => {
      let best: OldBox | null = null;
      for (const b of grid.get(`${Math.floor(x / OLD_GRID)},${Math.floor(y / OLD_GRID)}`) ?? [])
        if (Math.hypot(b.x - x, b.y - y) < b.r && (!best || b.light > best.light)) best = b;
      return best;
    },
  };
};
const sameBoxes = (
  roads: Road[],
  trim: number[],
  lights: [number, number, number, number][],
  shared: [number, number][],
  queries: [number, number][],
  label: string,
): void => {
  const before = oldBoxes(roads, trim, lights, shared),
    after = boxes(roads, trim, lights, shared);
  assert.deepEqual([...after.top], [...before.top], `${label} top`);
  assert.deepEqual([...after.tight], [...before.tight], `${label} tight`);
  assert.deepEqual([...after.merges], [...before.merges], `${label} merges`);
  for (const [x, y] of queries) assert.deepEqual(after.at(x, y), before.at(x, y), `${label} at ${x},${y}`);
};
const around = (
  roads: Road[],
  lights: [number, number, number, number][],
  shared: [number, number][],
): [number, number][] => {
  const out: [number, number][] = [];
  for (const w of roads) {
    out.push([w.at[0], w.at[1]], [w.at[w.at.length - 2], w.at[w.at.length - 1]]);
    for (let k = 2; k < w.at.length; k += 2) out.push([(w.at[k - 2] + w.at[k]) / 2, (w.at[k - 1] + w.at[k + 1]) / 2]);
  }
  out.push(...shared, ...lights.map(([x, y]): [number, number] => [x, y]));
  return out;
};
const drain = <T>(work: Generator<void, T>): T => {
  while (true) {
    const step = work.next();
    if (step.done) return step.value;
  }
};
const BODY = 2.3,
  ACROSS = 0.7;
const oldLanes = ({ ends, lanes: [f, b], wide, at }: Road, mark: number[]): number[][] =>
  Array.from({ length: f + b }, (_, k) =>
    trimmed(beside(at, (k + 0.5 - (f + b) / 2) * wide), mark[ends[0]], mark[ends[1]]),
  );
function* oldSeek(roads: Road[], trim: number[]): Generator<void, [x: number, y: number][]> {
  const cells = new Map<number, [x: number, y: number, way: number, dx: number, dy: number][]>(),
    out: [number, number][] = [],
    at = (x: number, y: number) => (Math.floor(x / BODY) + 8192) * 16384 + Math.floor(y / BODY) + 8192;
  const joined = (a: Road, b: Road) => a.ends.some((n) => !trim[n] && b.ends.includes(n));
  for (const [k, w] of roads.entries()) {
    if (k % 40 === 39) yield;
    for (const line of oldLanes(w, trim))
      for (let q = 2; q < line.length; q += 2) {
        const ux = line[q] - line[q - 2],
          uy = line[q + 1] - line[q - 1],
          n = Math.max(1, Math.ceil(Math.hypot(ux, uy) / 2));
        for (let p = 0; p < n; p += 1) {
          const l = Math.hypot(ux, uy) || 1,
            x = line[q - 2] + (ux * p) / n,
            y = line[q - 1] + (uy * p) / n,
            c = at(x, y),
            had = cells.get(c),
            one: [number, number, number, number, number] = [x, y, k, ux / l, uy / l];
          if (had) had.push(one);
          else cells.set(c, [one]);
        }
      }
  }
  let done = 0;
  for (const list of cells.values())
    for (let p = 0; p < list.length; p += 1) {
      const own = list[p],
        x = own[0],
        y = own[1],
        k = own[2],
        dx = own[3],
        dy = own[4],
        rk = roads[k];
      if ((done += 1) % 2000 === 0) yield;
      let hit = false;
      for (let i = -1; i < 2 && !hit; i += 1)
        for (let j = -1; j < 2 && !hit; j += 1) {
          const near = cells.get(at(x + i * BODY, y + j * BODY));
          if (!near) continue;
          for (let q = 0; q < near.length && !hit; q += 1) {
            const c = near[q],
              u = c[0],
              v = c[1],
              o = c[2],
              ex = c[3],
              ey = c[4],
              ro = roads[o];
            if (
              o !== k &&
              ro.up === rk.up &&
              Math.hypot(u - x, v - y) < BODY &&
              (Math.min(ro.rank, rk.rank) >= 0 || (ro.rank !== rk.rank && Math.abs(dx * ex + dy * ey) < ACROSS)) &&
              !joined(ro, rk)
            )
              hit = true;
          }
        }
      if (hit) out.push([x, y]);
    }
  return out;
}
test("seek and boxes find the same crossings in the same order as before on random and real junctions", () => {
  let seed = 20260305;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < 2000; n += 1) {
    const count = 2 + Math.floor(next() * 5),
      names = Array.from({ length: count + 1 }, (_, k) => [next(), k]).sort((a, b) => a[0] - b[0]),
      roads: Road[] = [];
    for (let k = 0; k < count; k += 1) {
      const x = -60 + next() * 120,
        y = -60 + next() * 120,
        angle = next() * Math.PI,
        len = 10 + next() * 60,
        dx = Math.cos(angle) * len,
        dy = Math.sin(angle) * len,
        at = [x - dx / 2, y - dy / 2];
      if (next() < 0.4) at.push(x + (next() - 0.5) * 20, y + (next() - 0.5) * 20);
      at.push(x + dx / 2, y + dy / 2);
      roads.push(
        road(names[k][1], names[k + 1][1], at, {
          lanes: [1 + Math.floor(next() * 2), next() < 0.5 ? 1 : 0],
          wide: 2 + next() * 4,
          rank: Math.floor(next() * 4) - 1,
          up: next() < 0.2,
        }),
      );
    }
    const trim = Array.from({ length: count + 1 }, () => (next() < 0.3 ? 0 : next() * 8)),
      lights = Array.from({ length: Math.floor(next() * 3) }, (): [number, number, number, number] => [
        -60 + next() * 120,
        -60 + next() * 120,
        5 + next() * 30,
        0,
      ]),
      shared = drain(seek(roads, trim));
    assert.deepEqual(shared, drain(oldSeek(roads, trim)), `junction ${n}`);
    const queries = around(roads, lights, shared);
    for (let q = 0; q < 8; q += 1) queries.push([-80 + next() * 160, -80 + next() * 160]);
    sameBoxes(roads, trim, lights, shared, queries, `junction ${n}`);
  }
  const file = "builder/cache/city/drives.json";
  if (!existsSync(file)) return;
  const net = JSON.parse(readFileSync(file, "utf8")) as {
    ways: [number, number, number, number, number, number, number, number, number, ...number[]][];
    trim: number[];
    lights: [number, number, number, number][];
  };
  const roads: Road[] = net.ways.map(([a, b, f, back, wide, , rank, up, , ...at]) => {
    const far = [0];
    for (let k = 2; k < at.length; k += 2)
      far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]));
    return {
      ends: [a, b],
      lanes: [f, back],
      wide,
      rank,
      up: up === 1,
      at,
      long: far[far.length - 1],
    };
  });
  const shared = drain(seek(roads, net.trim));
  assert.deepEqual(shared, drain(oldSeek(roads, net.trim)));
  sameBoxes(roads, net.trim, net.lights, shared, around(roads, net.lights, shared), "real roads");
});
