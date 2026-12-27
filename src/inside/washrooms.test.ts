import assert from "node:assert/strict";
import { test } from "node:test";
import { dreamed } from "./dreamed.ts";
import { drawing } from "./drawing.ts";
import { guests } from "./guests.ts";
import { shapeOf } from "./made.ts";
import { on, type Plan, type Point, type Room, rules, type Segment, type Story } from "./plan.ts";
import { washed } from "./washrooms.ts";
import table from "./washrooms.json" with { type: "json" };

/** The six rooms of the Rideau Centre: the outline, its front, and the door that was painted on it. */
const SIX: [name: string, outer: Point[], front: Segment, door: Segment][] = [
  [
    "level 0 west",
    [
      [325.74, 519.94],
      [330.48, 512.4],
      [318.43, 504.92],
      [314.05, 513.16],
    ],
    [318.43, 504.92, 330.48, 512.4],
    [324.03, 508.4, 324.88, 508.92],
  ],
  [
    "level 0 north",
    [
      [484.25, 572.94],
      [501.36, 584.35],
      [510.36, 569.95],
      [493.42, 559.29],
    ],
    [501.36, 584.35, 484.25, 572.94],
    [493.22, 578.92, 492.39, 578.37],
  ],
  [
    "level 1 west",
    [
      [351.81, 494.49],
      [359.75, 491.19],
      [355.8, 481.72],
      [354.42, 483.72],
      [349.57, 484.9],
    ],
    [355.8, 481.72, 359.75, 491.19],
    [357.58, 485.99, 357.97, 486.92],
  ],
  [
    "level 1 food court",
    [
      [493.77, 403.46],
      [502.89, 387.86],
      [492.6, 381.88],
      [483.47, 397.48],
    ],
    [493.77, 403.46, 483.47, 397.48],
    [489.05, 400.72, 488.19, 400.22],
  ],
  [
    "level 1 north",
    [
      [510.36, 569.95],
      [493.42, 559.29],
      [484.28, 572.94],
      [501.62, 583.89],
    ],
    [501.62, 583.89, 484.28, 572.94],
    [493.37, 578.68, 492.53, 578.15],
  ],
  [
    "level 2",
    [
      [376.34, 473.01],
      [370.14, 468.65],
      [364.29, 478.44],
      [369.86, 483.36],
    ],
    [376.34, 473.01, 369.86, 483.36],
    [373.37, 477.76, 372.83, 478.61],
  ],
];
const shut = (outer: Point[], front: Segment, door: Segment): Room => ({
  name: "",
  kind: "toilets",
  group: "toilets",
  area: 100,
  at: outer[0],
  floor: [{ outer, holes: [] }],
  solid: [],
  glass: [],
  front: [front],
  door,
  shut: true,
});
const planOf = (r: Room): Plan => {
  const [x, y] = r.at,
    plate: Point[] = [
      [x - 60, y - 60],
      [x + 60, y - 60],
      [x + 60, y + 60],
      [x - 60, y + 60],
    ];
  const s: Story = {
    level: 1,
    floor: 0,
    ceiling: 3.5,
    plates: [{ outer: plate, holes: [r.floor[0].outer] }],
    over: [],
    holes: [],
    walls: [],
    rails: [],
    rooms: [r],
    ways: [],
  };
  return {
    name: "Mall",
    half: 1.1,
    outline: [plate],
    doors: [],
    ramps: [],
    stories: [s],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  };
};
const near = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const BODY = 0.42,
  STEP = 0.1;
/** Everywhere he gets to from before the entrance, with his body's width from every wall and thing that holds him. */
const walked = (plan: Plan): Set<string> => {
  const { edges, ground } = rules(plan),
    walls: Segment[] = [],
    [s] = plan.stories,
    [r] = s.rooms,
    hard = (r.puts ?? []).filter((p) => !p.hangs),
    [ax, ay, bx, by] = r.door as Segment,
    l = Math.hypot(bx - ax, by - ay),
    out = on(r.floor, (ax + bx) / 2 - (by - ay) / l, (ay + by) / 2 + (bx - ax) / l) ? 1 : -1;
  for (let k = 0; k < edges.length; k += 8) walls.push([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]]);
  const free = (i: number, j: number): boolean => {
    const x = i * STEP,
      y = j * STEP;
    return (
      Math.hypot(x - ax, y - ay) < 30 &&
      ground(x, y, 0) !== null &&
      walls.every((w) => near(w, x, y) > BODY) &&
      hard.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + 0.25)
    );
  };
  const first = [
      Math.round(((ax + bx) / 2 + (out * (by - ay)) / l) / STEP),
      Math.round(((ay + by) / 2 - (out * (bx - ax)) / l) / STEP),
    ],
    seen = new Set([first.join()]),
    todo = [first];
  assert.ok(free(first[0], first[1]));
  for (const [i, j] of todo)
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const key = `${i + a},${j + b}`;
      if (!seen.has(key) && free(i + a, j + b)) {
        seen.add(key);
        todo.push([i + a, j + b]);
      }
    }
  return seen;
};
const gets = (seen: Set<string>, x: number, y: number, within: number): boolean => {
  const n = Math.ceil(within / STEP),
    i = Math.round(x / STEP),
    j = Math.round(y / STEP);
  for (let a = -n; a <= n; a += 1)
    for (let b = -n; b <= n; b += 1)
      if (Math.hypot(a, b) * STEP <= within && seen.has(`${i + a},${j + b}`)) return true;
  return false;
};

for (const [name, outer, front, door] of SIX) {
  const before = planOf(shut(outer, front, door)),
    plan = washed(before),
    [s] = plan.stories,
    [r] = s.rooms,
    puts = r.puts ?? [],
    many = (id: string): number => puts.filter((p) => p.id.startsWith(id)).length,
    ahead = (p: (typeof puts)[number], far: number): Point => [
      p.x + Math.cos(p.turn) * far,
      p.y + Math.sin(p.turn) * far,
    ];
  test(`${name}: behind the sign lie two sides with stalls and sinks, a wide stall on each, and a family room`, () => {
    assert.equal(r.shut, false);
    assert.deepEqual([many("wash_wide_a"), many("wash_wide_b"), many("wash_change"), many("wash_bars")], [1, 1, 1, 1]);
    assert.ok(
      many("wash_stall") >= 4 && many("wash_basin") >= 3,
      `${many("wash_stall")} stalls, ${many("wash_basin")} sinks`,
    );
    assert.deepEqual(
      (s.labels ?? []).map((l) => l.name).sort(),
      [table.names.accessible, table.names.accessible, table.names.family, table.names.men, table.names.women].sort(),
    );
    for (const p of puts) assert.ok(on(r.floor, ...ahead(p, 0.1)) && on(r.floor, ...ahead(p, p.d)), `${p.id} outside`);
    for (const [ax, ay, bx, by] of r.solid)
      for (const u of [0.02, 0.5, 0.98])
        assert.ok(on(r.floor, ax + (bx - ax) * u, ay + (by - ay) * u), "a wall outside the room");
  });
  test(`${name}: he walks in without a door to every sink, both wide stalls and the family room, and into no closed stall`, () => {
    const seen = walked(plan);
    for (const p of puts.filter((q) => q.id === "wash_basin" || q.id === "wash_urinal"))
      assert.ok(gets(seen, ...ahead(p, p.d + BODY), 0.3), `no way to ${p.id}`);
    for (const p of puts.filter((q) => q.id === "wash_bowl"))
      assert.ok(gets(seen, ...ahead(p, 0.75), 0.6), "no way to a toilet he should reach");
    for (const p of puts.filter((q) => q.id === "wash_stall"))
      assert.ok(!gets(seen, ...ahead(p, 0.75), 0.4), "he stands in a closed stall");
  });
  test(`${name}: nobody stands or sits in there, also in the winter garden, and it keeps its name`, () => {
    const garden = dreamed(plan);
    for (const own of [plan, garden])
      assert.deepEqual(
        guests(own.stories[0], puts, own).filter((g) => on(r.floor, g.x, g.y)),
        [],
      );
    assert.deepEqual(garden.stories[0].rooms, s.rooms);
    assert.deepEqual(
      drawing(plan, (x, y) => [x, y])
        .features.filter((f) => f.properties.part === "name")
        .map((f) => f.properties.name),
      ["Washrooms"],
    );
  });
}
test("a washroom that is too small for this stays shut", () => {
  const small = planOf(
    shut(
      [
        [0, 0],
        [6, 0],
        [6, 4],
        [0, 4],
      ],
      [0, 0, 6, 0],
      [2.5, 0, 3.5, 0],
    ),
  );
  assert.equal(washed(small).stories[0].rooms[0], small.stories[0].rooms[0]);
});
test("every piece of a washroom is as large as its row says", () => {
  for (const id of [
    "wash_bowl",
    "wash_basin",
    "wash_wide_a",
    "wash_wide_b",
    "wash_stall",
    "wash_urinal",
    "wash_dry",
    "wash_bars",
    "wash_change",
    "wash_leaf",
  ]) {
    const g = shapeOf(id);
    g.computeBoundingBox();
    const b = g.boundingBox;
    assert.ok(b && b.min.y >= 0 && b.max.y < 2.4 && b.max.x - b.min.x < 1.9 && b.max.z - b.min.z < 1.7, id);
  }
});
