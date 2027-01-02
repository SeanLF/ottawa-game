import assert from "node:assert/strict";
import { test } from "node:test";
import type { Put } from "./furnish.ts";
import { guests, riders } from "./guests.ts";
import type { Plan, Room, Segment, Story } from "./plan.ts";

const front: Segment[] = [
    [0, 0, 5, 0],
    [7, 0, 12, 0],
  ],
  solid: Segment[] = [
    [0, 0.1, 0, 15],
    [0, 15, 12, 15],
    [12, 15, 12, 0.1],
  ];
const room: Room = {
  name: "Cafe",
  kind: "cafe",
  group: "food",
  area: 180,
  at: [6, 7],
  floor: [
    {
      outer: [
        [0, 0],
        [12, 0],
        [12, 15],
        [0, 15],
      ],
      holes: [],
    },
  ],
  solid,
  glass: front,
  front: [[0, 0, 12, 0]],
  door: [5, 0, 7, 0],
  shut: false,
};
const story: Story = {
  level: 0,
  floor: 10,
  ceiling: 14,
  plates: [
    {
      outer: [
        [-20, -12],
        [30, -12],
        [30, 0],
        [-20, 0],
      ],
      holes: [],
    },
  ],
  over: [],
  holes: [],
  walls: [[-20, -12, 30, -12]],
  rails: [],
  rooms: [room],
  ways: [],
};
const plan: Plan = {
  name: "Mall",
  half: 1.1,
  outline: [],
  doors: [],
  ramps: [{ levels: [0, 1], low: [20, -6], high: [28, -6] }],
  stories: [story],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
};
const put = (id: string, x: number, y: number, turn: number, w: number, d: number): Put => ({
  id,
  x,
  y,
  z: 10,
  turn,
  r: Math.min(0.75, Math.max(w, d) / 2),
  w,
  d,
});
const puts = [
  put("till", 6, 9, -Math.PI / 2, 1.74, 0.69),
  put("food_table", 3, 5, 0.3, 1.7, 1.7),
  put("bench", -8, -6, 0, 1.8, 0.5),
  put("bench", -14, -6, 0, 1.8, 0.5),
  put("shelf_goods", 1, 14.7, -Math.PI / 2, 1.2, 0.4),
];
const away = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};

test("nobody stands in a wall, in the furniture, in each other or at the foot of the stairs", () => {
  for (let seed = 1; seed < 60; seed += 1)
    for (const [k, g] of guests(story, puts, plan, seed).entries()) {
      assert.equal(g.z, 10);
      if (g.act === "sit") continue;
      for (const w of [...solid, ...front, ...story.walls])
        assert.ok(away(w, g.x, g.y) > 0.3, `seed ${seed}: in a wall at ${g.x},${g.y}`);
      for (const p of puts)
        assert.ok(Math.hypot(p.x - g.x, p.y - g.y) > Math.min(p.w, p.d) / 2 + 0.27, `seed ${seed}: in the ${p.id}`);
      assert.ok(away([20, -6, 28, -6], g.x, g.y) > 1.9);
      guests(story, puts, plan, seed)
        .slice(0, k)
        .forEach((o) => assert.ok(Math.hypot(o.x - g.x, o.y - g.y) > 0.5));
    }
});
test("people in line face the till, the one behind it faces them, and those at a window look at the shop", () => {
  let line = 0,
    windows = 0;
  for (let seed = 1; seed < 60; seed += 1)
    for (const g of guests(story, puts, plan, seed)) {
      if (Math.abs(g.x - 6) < 0.3 && g.y < 8.4 && g.y > 0.5 && g.act !== "sit") {
        line += 1;
        assert.ok(Math.sin(g.face) > 0.9);
      }
      if (Math.abs(g.x - 6) < 0.3 && g.y > 9.5) assert.ok(Math.sin(g.face) < -0.9);
      if (g.y < 0 && g.y > -1.2) {
        windows += 1;
        assert.ok(Math.sin(g.face) > 0.5);
      }
    }
  assert.ok(line > 40 && windows > 40, `${line} in line, ${windows} at windows`);
});
test("people sit on seats and ride the stairs", () => {
  const seated = Array.from({ length: 30 }, (_, k) => guests(story, puts, plan, k + 1))
    .flat()
    .filter((g) => g.act === "sit");
  assert.ok(seated.length > 60);
  for (const g of seated) assert.ok(puts.some((p) => Math.hypot(p.x - g.x, p.y - g.y) < 0.75));
  assert.ok(riders(plan).length > 3);
});
